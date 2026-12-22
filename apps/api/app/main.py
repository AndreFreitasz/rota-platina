from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, Header, HTTPException, Request, Response, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.util import get_remote_address
from sqlalchemy.orm import Session

from app.config import Settings, get_settings
from app.db import SessaoDB, UsuarioDB, banco, criar_tabelas
from app.schemas import (
    Jogo,
    JogoId,
    PedidoCadastro,
    PedidoConectarPSN,
    PedidoEntrar,
    PedidoExcluirConta,
    PedidoProximoPasso,
    PedidoRoteiro,
    Plataforma,
    ProximoPasso,
    Roteiro,
    SessaoCriada,
    Trofeu,
    Usuario,
)
from app.services import contas
from app.services.especialista import Especialista, IAIndisponivel
from app.services.psn import JogadorNaoEncontrado, PSNIndisponivel, ProvedorPSN, criar_provedor

settings = get_settings()


def ip_do_cliente(request: Request) -> str:
    # Estes cabeçalhos só valem atrás do serviço que os escreve; fora dele, podem ser falsificados.
    if settings.confiar_ip_cloudflare:
        ip = request.headers.get("cf-connecting-ip")
        if ip:
            return ip
    if settings.confiar_ip_vercel:
        ip = request.headers.get("x-real-ip")
        if ip:
            return ip.strip()
    return get_remote_address(request)


@asynccontextmanager
async def ciclo_de_vida(_: FastAPI):
    criar_tabelas()
    yield


limiter = Limiter(key_func=ip_do_cliente, default_limits=[settings.limite_padrao])

app = FastAPI(
    title="Rota Platina API",
    version="0.2.0",
    docs_url="/docs" if settings.modo_demo_psn else None,
    lifespan=ciclo_de_vida,
)
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_methods=["GET", "POST", "PUT", "DELETE"],
    allow_headers=["Content-Type", "Authorization"],
)

_provedor = criar_provedor(
    settings.psn_npsso.get_secret_value() if settings.psn_npsso else None, settings.cache_segundos
)
def _criar_especialista() -> Especialista:
    if settings.provedor_ia == "openai":
        return Especialista("openai", settings.openai_api_key.get_secret_value(), settings.openai_modelo)
    if settings.provedor_ia == "anthropic":
        return Especialista("anthropic", settings.anthropic_api_key.get_secret_value(), settings.claude_model)
    return Especialista("demo", None, "")


_especialista = _criar_especialista()


def provedor() -> ProvedorPSN:
    return _provedor


def especialista() -> Especialista:
    return _especialista


# ---------- Sessão ----------

NAO_AUTENTICADO = HTTPException(
    status.HTTP_401_UNAUTHORIZED, "Entre na sua conta para continuar.", headers={"WWW-Authenticate": "Bearer"}
)


def sessao_atual(
    authorization: str | None = Header(default=None), db: Session = Depends(banco)
) -> tuple[UsuarioDB, SessaoDB]:
    if not authorization or not authorization.startswith("Bearer "):
        raise NAO_AUTENTICADO
    token = authorization.removeprefix("Bearer ").strip()
    if not token or len(token) > 100:
        raise NAO_AUTENTICADO
    achado = contas.usuario_do_token(db, token)
    if achado is None:
        raise NAO_AUTENTICADO
    return achado


def usuario_atual(sessao: tuple[UsuarioDB, SessaoDB] = Depends(sessao_atual)) -> UsuarioDB:
    return sessao[0]


def _gastar_cota(usuario: UsuarioDB, db: Session) -> None:
    liberados = settings.emails_com_ia
    if liberados and usuario.email not in liberados:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "O Especialista ainda não está liberado para a sua conta.")
    try:
        contas.gastar_cota_de_ia(db, usuario, settings.limite_ia_por_dia)
    except contas.CotaDeIAEsgotada:
        raise HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS,
            f"Você usou as {settings.limite_ia_por_dia} perguntas de hoje ao Especialista. Amanhã tem mais.",
        ) from None


def psn_da_conta(usuario: UsuarioDB = Depends(usuario_atual)) -> str:
    if not usuario.psn_online_id:
        raise HTTPException(status.HTTP_409_CONFLICT, "Conecte sua ID da PSN para ver os guias.")
    return usuario.psn_online_id


def _usuario(u: UsuarioDB) -> Usuario:
    return Usuario(id=u.id, nome=u.nome, email=u.email, psn_online_id=u.psn_online_id, plano=u.plano)


# ---------- Respostas comuns ----------


@app.middleware("http")
async def cabecalhos_de_seguranca(request: Request, call_next):
    resposta: Response = await call_next(request)
    resposta.headers["X-Content-Type-Options"] = "nosniff"
    resposta.headers["Referrer-Policy"] = "no-referrer"
    resposta.headers["X-Frame-Options"] = "DENY"
    resposta.headers["Cache-Control"] = "no-store"
    return resposta


@app.exception_handler(JogadorNaoEncontrado)
async def _nao_encontrado(_: Request, __: JogadorNaoEncontrado):
    return JSONResponse(
        status_code=404,
        content={"detail": "Não achamos essa ID, ou os troféus dela estão privados."},
    )


@app.exception_handler(PSNIndisponivel)
async def _psn_fora(_: Request, __: PSNIndisponivel):
    return JSONResponse(status_code=503, content={"detail": "A PSN não respondeu. Tente de novo em instantes."})


@app.exception_handler(IAIndisponivel)
async def _ia_fora(_: Request, __: IAIndisponivel):
    return JSONResponse(status_code=503, content={"detail": "O Especialista não respondeu agora. Tente de novo em instantes."})


@app.get("/health")
@limiter.exempt
async def health(cfg: Settings = Depends(get_settings)) -> dict:
    return {
        "status": "ok",
        "demo_psn": cfg.modo_demo_psn,
        "demo_ia": cfg.modo_demo_ia,
        "ia": cfg.provedor_ia,
        "cadastro_fechado": bool(cfg.cadastro_emails),
        "ia_restrita": bool(cfg.emails_com_ia),
    }


# ---------- Conta ----------


@app.post("/auth/cadastro", response_model=SessaoCriada, status_code=status.HTTP_201_CREATED)
@limiter.limit(settings.limite_cadastro)
def cadastro(request: Request, pedido: PedidoCadastro, db: Session = Depends(banco)):
    try:
        usuario = contas.cadastrar(db, pedido.nome, pedido.email, pedido.senha, settings.cadastro_emails)
    except contas.CadastroFechado:
        raise HTTPException(
            status.HTTP_403_FORBIDDEN, "O cadastro está fechado por enquanto. Só convidados podem criar conta."
        ) from None
    except contas.EmailEmUso:
        raise HTTPException(status.HTTP_409_CONFLICT, "Já existe uma conta com esse e-mail.") from None
    token, expira_em = contas.abrir_sessao(db, usuario, settings.sessao_dias)
    return SessaoCriada(token=token, expira_em=expira_em, usuario=_usuario(usuario))


@app.post("/auth/entrar", response_model=SessaoCriada)
@limiter.limit(settings.limite_entrar)
def entrar(request: Request, pedido: PedidoEntrar, db: Session = Depends(banco)):
    try:
        usuario = contas.autenticar(
            db, pedido.email, pedido.senha, settings.login_falhas_maximas, settings.login_bloqueio_minutos
        )
    except contas.ContaTravada:
        raise HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS,
            f"Muitas senhas erradas seguidas. Espere {settings.login_bloqueio_minutos} minutos e tente de novo.",
        ) from None
    except contas.CredenciaisInvalidas:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "E-mail ou senha incorretos.") from None
    token, expira_em = contas.abrir_sessao(db, usuario, settings.sessao_dias)
    return SessaoCriada(token=token, expira_em=expira_em, usuario=_usuario(usuario))


@app.post("/auth/sair", status_code=status.HTTP_204_NO_CONTENT)
def sair(sessao: tuple[UsuarioDB, SessaoDB] = Depends(sessao_atual), db: Session = Depends(banco)):
    contas.encerrar_sessao(db, sessao[1])


@app.get("/eu", response_model=Usuario)
def eu(usuario: UsuarioDB = Depends(usuario_atual)):
    return _usuario(usuario)


@app.put("/eu/psn", response_model=Usuario)
async def conectar_psn(
    pedido: PedidoConectarPSN,
    usuario: UsuarioDB = Depends(usuario_atual),
    db: Session = Depends(banco),
    psn: ProvedorPSN = Depends(provedor),
):
    # Confere na PSN antes de salvar: a ID precisa existir e ter os troféus visíveis.
    await psn.jogos(pedido.online_id)
    usuario.psn_online_id = pedido.online_id
    db.commit()
    return _usuario(usuario)


@app.delete("/eu", status_code=status.HTTP_204_NO_CONTENT)
@limiter.limit(settings.limite_entrar)
def excluir_conta(
    request: Request,
    pedido: PedidoExcluirConta,
    usuario: UsuarioDB = Depends(usuario_atual),
    db: Session = Depends(banco),
):
    if not contas.confere_senha(usuario, pedido.senha):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Senha incorreta.")
    contas.excluir_conta(db, usuario)


# ---------- Troféus e guias (sempre da conta logada) ----------


@app.get("/eu/jogos", response_model=list[Jogo])
async def meus_jogos(online_id: str = Depends(psn_da_conta), psn: ProvedorPSN = Depends(provedor)):
    return await psn.jogos(online_id)


@app.get("/eu/jogos/{jogo_id}/trofeus", response_model=list[Trofeu])
async def meus_trofeus(
    jogo_id: JogoId,
    plataforma: Plataforma = "PS5",
    online_id: str = Depends(psn_da_conta),
    psn: ProvedorPSN = Depends(provedor),
):
    return await psn.trofeus(online_id, jogo_id, plataforma)


async def _jogo_e_trofeus(psn: ProvedorPSN, online_id: str, jogo_id: str, plataforma: str):
    jogos = await psn.jogos(online_id)
    jogo = next((j for j in jogos if j.id == jogo_id), None)
    if jogo is None:
        raise HTTPException(404, "Esse jogo não está na sua lista de troféus.")
    return jogo, await psn.trofeus(online_id, jogo_id, plataforma)


@app.post("/guia/proximo-passo", response_model=ProximoPasso)
@limiter.limit(settings.limite_ia)
async def proximo_passo(
    request: Request,
    pedido: PedidoProximoPasso,
    usuario: UsuarioDB = Depends(usuario_atual),
    db: Session = Depends(banco),
    online_id: str = Depends(psn_da_conta),
    psn: ProvedorPSN = Depends(provedor),
    ia: Especialista = Depends(especialista),
):
    jogo, trofeus = await _jogo_e_trofeus(psn, online_id, pedido.jogo_id, pedido.plataforma)
    _gastar_cota(usuario, db)
    return await ia.proximo_passo(jogo, trofeus, pedido.capitulo, pedido.pergunta)


@app.post("/guia/roteiro", response_model=Roteiro)
@limiter.limit(settings.limite_roteiro)
async def roteiro(
    request: Request,
    pedido: PedidoRoteiro,
    usuario: UsuarioDB = Depends(usuario_atual),
    db: Session = Depends(banco),
    online_id: str = Depends(psn_da_conta),
    psn: ProvedorPSN = Depends(provedor),
    ia: Especialista = Depends(especialista),
):
    jogo, trofeus = await _jogo_e_trofeus(psn, online_id, pedido.jogo_id, pedido.plataforma)
    _gastar_cota(usuario, db)
    return await ia.roteiro(jogo, trofeus)
