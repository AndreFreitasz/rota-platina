from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, Header, HTTPException, Query, Request, Response, status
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
    JogoDetalhe,
    JogoId,
    MetaJogo,
    OpcaoImagem,
    OpcoesPerfil,
    PedidoPerfil,
    Platina,
    Platinas,
    ResultadoBusca,
    Resumo,
    TituloId,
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
from app.services import contas, metadados
from app.services.tema import url_de_imagem_permitida
from app.services.especialista import Especialista, IAIndisponivel
from app.services.psn import (
    CotaPSNEsgotada,
    JogadorNaoEncontrado,
    JogoNaoEncontrado,
    PSNIndisponivel,
    ProvedorPSN,
    conta_atual,
    criar_provedor,
)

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
    redoc_url=None,
    openapi_url="/openapi.json" if settings.modo_demo_psn else None,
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
        return Especialista(
            "openai", settings.openai_api_key.get_secret_value(), settings.openai_modelo, settings.openai_raciocinio or None
        )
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


def _conferir_ia(usuario: UsuarioDB, db: Session) -> None:
    """Antes de consultar a PSN: a conta pode usar a IA e ainda tem cota hoje? (não gasta nada)"""
    liberados = settings.emails_com_ia
    if liberados and usuario.email not in liberados:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "O Especialista ainda não está liberado para a sua conta.")
    if contas.cota_de_ia_restante(db, usuario, settings.limite_ia_por_dia) <= 0:
        raise HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS,
            f"Você usou as {settings.limite_ia_por_dia} perguntas de hoje ao Especialista. Amanhã tem mais.",
        )


def _gastar_cota(usuario: UsuarioDB, db: Session) -> None:
    _conferir_ia(usuario, db)
    try:
        contas.gastar_cota_de_ia(db, usuario, settings.limite_ia_por_dia)
    except contas.CotaDeIAEsgotada:
        raise HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS,
            f"Você usou as {settings.limite_ia_por_dia} perguntas de hoje ao Especialista. Amanhã tem mais.",
        ) from None


async def psn_da_conta(usuario: UsuarioDB = Depends(usuario_atual)) -> str:
    # async de propósito: a conta marcada aqui vale para o resto do pedido (cota de consultas à PSN).
    conta_atual.set(usuario.id)
    if not usuario.psn_online_id:
        raise HTTPException(status.HTTP_409_CONFLICT, "Conecte sua ID da PSN para ver os guias.")
    return usuario.psn_online_id


def _usuario(u: UsuarioDB) -> Usuario:
    return Usuario(
        id=u.id,
        nome=u.nome,
        email=u.email,
        psn_online_id=u.psn_online_id,
        plano=u.plano,
        avatar_url=u.avatar_url,
        fundo_url=u.fundo_url,
        bio=u.bio,
    )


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


@app.exception_handler(CotaPSNEsgotada)
async def _cota_psn(_: Request, __: CotaPSNEsgotada):
    return JSONResponse(
        status_code=429,
        content={"detail": "Você fez muitas consultas novas à PSN na última hora. Tente de novo daqui a pouco."},
    )


@app.exception_handler(PSNIndisponivel)
async def _psn_fora(_: Request, __: PSNIndisponivel):
    return JSONResponse(status_code=503, content={"detail": "A PSN não respondeu. Tente de novo em instantes."})


@app.exception_handler(JogoNaoEncontrado)
async def _jogo_sem_trofeus(_: Request, __: JogoNaoEncontrado):
    return JSONResponse(
        status_code=404, content={"detail": "A PSN ainda não tem a lista de troféus desse jogo."}
    )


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
@limiter.limit("5/hour")
async def conectar_psn(
    request: Request,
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
async def meus_jogos(
    online_id: str = Depends(psn_da_conta), psn: ProvedorPSN = Depends(provedor), db: Session = Depends(banco)
):
    return metadados.aplicar_meta(db, await psn.jogos(online_id))


@app.get("/eu/jogos/{jogo_id}/trofeus", response_model=list[Trofeu])
async def meus_trofeus(
    jogo_id: JogoId,
    plataforma: Plataforma | None = None,
    online_id: str = Depends(psn_da_conta),
    psn: ProvedorPSN = Depends(provedor),
):
    if plataforma is None:
        jogo = next((j for j in await psn.jogos(online_id) if j.id == jogo_id), None)
        plataforma = (jogo.plataforma if jogo else None) or "PS5"
    return await psn.trofeus(online_id, jogo_id, plataforma)


async def _jogo_e_trofeus(db: Session, psn: ProvedorPSN, online_id: str, jogo_id: str):
    """O jogo e os troféus: com o progresso do jogador se o jogo é dele, ou só a lista se veio da busca."""
    jogos = await psn.jogos(online_id)
    jogo = next((j for j in jogos if j.id == jogo_id), None)
    if jogo is not None:
        return jogo, await psn.trofeus(online_id, jogo_id, jogo.plataforma or "PS5")
    meta = metadados._buscar(db, jogo_id, None)
    if meta is None or not meta.titulo_id:
        raise HTTPException(404, "Abra esse jogo pela busca primeiro.")
    plataforma = meta.plataforma or "PS5"
    dados = await psn.trofeus_do_titulo(meta.titulo_id, plataforma)
    trofeus = [Trofeu.model_validate(t) for t in dados["trofeus"]]
    return _jogo_de_fora(jogo_id, meta.nome, plataforma, trofeus), trofeus


def _jogo_de_fora(jogo_id: str, nome: str, plataforma: str, trofeus: list[Trofeu]) -> Jogo:
    from app.schemas import ContagemTrofeus

    total = ContagemTrofeus()
    for t in trofeus:
        setattr(total, t.nivel, getattr(total, t.nivel) + 1)
    return Jogo(id=jogo_id, nome=nome, plataforma=plataforma if plataforma in ("PS5", "PS4") else None, conquistados=ContagemTrofeus(), total=total)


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
    _conferir_ia(usuario, db)
    jogo, trofeus = await _jogo_e_trofeus(db, psn, online_id, pedido.jogo_id)
    _gastar_cota(usuario, db)
    return await ia.proximo_passo(jogo, trofeus, pedido.capitulo, pedido.pergunta, pedido.feitos)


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
    # O roteiro é o mesmo para todos: gerado uma vez por jogo e guardado (rápido e sem gastar a IA de novo).
    salvo = metadados.roteiro_salvo(db, pedido.jogo_id)
    if salvo is not None:
        return salvo
    _conferir_ia(usuario, db)
    jogo, trofeus = await _jogo_e_trofeus(db, psn, online_id, pedido.jogo_id)
    _gastar_cota(usuario, db)
    novo = await ia.roteiro(jogo, trofeus)
    ids = {t.id for t in trofeus}
    for etapa in novo.etapas:  # a IA às vezes cita troféus que não existem: ficam de fora
        etapa.trofeus = [t for t in etapa.trofeus if t in ids]
    metadados.salvar_roteiro(db, pedido.jogo_id, novo)
    return novo


# ---------- Metadados, busca, perfil e progresso ----------


@app.get("/eu/jogos/{jogo_id}/meta", response_model=MetaJogo)
async def meta_do_meu_jogo(
    jogo_id: JogoId,
    online_id: str = Depends(psn_da_conta),
    psn: ProvedorPSN = Depends(provedor),
    db: Session = Depends(banco),
):
    jogo = next((j for j in await psn.jogos(online_id) if j.id == jogo_id), None)
    if jogo is None:
        meta = metadados._buscar(db, jogo_id, None)
        if meta is None:
            raise HTTPException(404, "Esse jogo não está na sua lista de troféus.")
        return metadados.para_schema(meta)
    meta = await metadados.garantir_meta(
        db, psn, nome=jogo.nome, jogo_id=jogo.id, titulo_id=jogo.titulo_id, plataforma=jogo.plataforma, capa=jogo.capa
    )
    return metadados.para_schema(meta)


@app.get("/eu/resumo", response_model=Resumo)
async def meu_resumo(online_id: str = Depends(psn_da_conta), psn: ProvedorPSN = Depends(provedor)):
    return metadados.montar_resumo(await psn.jogos(online_id))


@app.get("/eu/platinas", response_model=Platinas)
async def minhas_platinas(
    online_id: str = Depends(psn_da_conta), psn: ProvedorPSN = Depends(provedor), db: Session = Depends(banco)
):
    jogos = [j for j in await psn.jogos(online_id) if j.conquistados.platina > 0]
    jogos.sort(key=lambda j: j.atualizado_em.timestamp() if j.atualizado_em else 0, reverse=True)
    completo = await metadados.enriquecer_com_prazo(db, psn, jogos)
    platinas = []
    for j in jogos:
        meta = metadados._buscar(db, j.id, j.titulo_id)
        t = j.total
        platinas.append(
            Platina(
                jogo_id=j.id,
                nome=j.nome,
                data=j.atualizado_em,
                horas=j.horas,
                trofeus=t.bronze + t.prata + t.ouro + t.platina,
                meta=metadados.para_schema(meta) if meta else MetaJogo(nome=j.nome, capa=j.capa or j.icone, jogo_id=j.id),
            )
        )
    return Platinas(platinas=platinas, completo=completo)


@app.get("/jogos/buscar", response_model=list[ResultadoBusca])
@limiter.limit("20/minute")
async def buscar_jogos(
    request: Request,
    q: str = Query(min_length=2, max_length=60),
    online_id: str = Depends(psn_da_conta),
    psn: ProvedorPSN = Depends(provedor),
    db: Session = Depends(banco),
):
    termo = " ".join(q.split())
    if len(termo) < 2:
        raise HTTPException(422, "Digite pelo menos 2 letras.")
    resultados = await psn.buscar(termo)
    meus = {j.titulo_id for j in await psn.jogos(online_id) if j.titulo_id}
    saida = []
    for r in resultados:
        await metadados.garantir_meta(
            db, psn, nome=r["nome"], titulo_id=r["titulo_id"], plataforma=r["plataforma"], capa=r.get("capa"),
            fundo=r.get("fundo"), detalhar=False,
        )
        saida.append(ResultadoBusca(**{k: r.get(k) for k in ("titulo_id", "nome", "capa", "plataformas", "plataforma")}, na_biblioteca=r["titulo_id"] in meus))
    return saida


@app.get("/jogos/titulo/{titulo_id}", response_model=JogoDetalhe)
@limiter.limit("30/minute")
async def jogo_pelo_titulo(
    request: Request,
    titulo_id: TituloId,
    online_id: str = Depends(psn_da_conta),
    psn: ProvedorPSN = Depends(provedor),
    db: Session = Depends(banco),
):
    meta = metadados._por_titulo(db, titulo_id)
    meus = await psn.jogos(online_id)
    # Só títulos que já apareceram numa busca (ficam nos metadados) ou da biblioteca: um ID inventado
    # não vira consulta à PSN.
    if meta is None and all(j.titulo_id != titulo_id for j in meus):
        raise HTTPException(404, "Abra esse jogo pela busca primeiro.")
    plataforma = (meta.plataforma if meta else None) or ("PS4" if titulo_id.startswith("CUSA") else "PS5")
    meu = next((j for j in meus if j.titulo_id == titulo_id), None)
    if meu is not None:  # já está na biblioteca: os troféus vêm da conta do jogador, sem passar pela loja
        dados = {"jogo_id": meu.id, "trofeus": []}
    else:
        dados = await psn.trofeus_do_titulo(titulo_id, plataforma)
        meu = next((j for j in meus if j.id == dados["jogo_id"]), None)
    jogo_id = dados["jogo_id"]
    nome = (meu.nome if meu else None) or (meta.nome if meta else None) or titulo_id
    meta = await metadados.garantir_meta(
        db, psn, nome=nome, jogo_id=jogo_id, titulo_id=titulo_id, plataforma=plataforma, vinculo_da_psn=True
    )
    if meu is not None:
        trofeus = await psn.trofeus(online_id, meu.id, meu.plataforma or plataforma)
        jogo = metadados.aplicar_meta(db, [meu])[0]
    else:
        trofeus = [Trofeu.model_validate(t) for t in dados["trofeus"]]
        jogo = metadados.aplicar_meta(db, [_jogo_de_fora(jogo_id, meta.nome, plataforma, trofeus)])[0]
    return JogoDetalhe(jogo=jogo, meta=metadados.para_schema(meta), trofeus=trofeus, na_biblioteca=meu is not None)


@app.get("/eu/perfil/opcoes", response_model=OpcoesPerfil)
async def opcoes_do_perfil(
    online_id: str = Depends(psn_da_conta), psn: ProvedorPSN = Depends(provedor), db: Session = Depends(banco)
):
    jogos = await psn.jogos(online_id)
    avatares: list[OpcaoImagem] = []
    avatar_psn = await psn.avatar(online_id)
    if url_de_imagem_permitida(avatar_psn):
        avatares.append(OpcaoImagem(url=avatar_psn, rotulo="Avatar da PSN"))
    for j in jogos:
        if url_de_imagem_permitida(j.capa) and len(avatares) < 25:
            avatares.append(OpcaoImagem(url=j.capa, rotulo=j.nome))
    # Fundos: platinados primeiro, depois os mais recentes. Completa os metadados até o prazo.
    escolhidos = sorted(jogos, key=lambda j: (j.conquistados.platina > 0, j.atualizado_em.timestamp() if j.atualizado_em else 0), reverse=True)[:16]
    completo = await metadados.enriquecer_com_prazo(db, psn, escolhidos, segundos=15)
    fundos = []
    for j in escolhidos:
        meta = metadados._buscar(db, j.id, j.titulo_id)
        if meta and url_de_imagem_permitida(meta.fundo_url):
            fundos.append(OpcaoImagem(url=meta.fundo_url, rotulo=j.nome))
    return OpcoesPerfil(avatares=avatares, fundos=fundos, completo=completo)


async def _galeria(usuario: UsuarioDB, psn: ProvedorPSN, db: Session) -> set[str]:
    """Todas as imagens que a conta pode escolher: o avatar da PSN e as artes dos jogos dela."""
    if not usuario.psn_online_id:
        return set()
    conta_atual.set(usuario.id)
    jogos = await psn.jogos(usuario.psn_online_id)
    urls = {await psn.avatar(usuario.psn_online_id)} | {j.capa for j in jogos}
    for j in jogos:
        meta = metadados._buscar(db, j.id, j.titulo_id)
        if meta is not None:
            urls |= {meta.capa_url, meta.fundo_url}
    return {u for u in urls if url_de_imagem_permitida(u)}


@app.put("/eu/perfil", response_model=Usuario)
async def editar_perfil(
    pedido: PedidoPerfil,
    usuario: UsuarioDB = Depends(usuario_atual),
    db: Session = Depends(banco),
    psn: ProvedorPSN = Depends(provedor),
):
    # Só imagens da galeria da própria conta (avatar da PSN e artes dos seus jogos), nunca uma URL qualquer.
    imagens = {c: getattr(pedido, c) for c in ("avatar_url", "fundo_url") if c in pedido.model_fields_set}
    escolhidas = {v for v in imagens.values() if v}
    if escolhidas:
        if not all(url_de_imagem_permitida(v) for v in escolhidas) or not escolhidas <= await _galeria(usuario, psn, db):
            raise HTTPException(422, "Escolha uma imagem da galeria do Rota Platina.")
    for campo, valor in imagens.items():
        setattr(usuario, campo, valor or None)
    if "bio" in pedido.model_fields_set:
        usuario.bio = pedido.bio or None
    db.commit()
    return _usuario(usuario)
