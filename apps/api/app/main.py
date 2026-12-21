from fastapi import Depends, FastAPI, HTTPException, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.util import get_remote_address

from app.config import Settings, get_settings
from app.schemas import (
    Jogo,
    JogoId,
    OnlineId,
    PedidoProximoPasso,
    PedidoRoteiro,
    Plataforma,
    ProximoPasso,
    Roteiro,
    Trofeu,
)
from app.services.especialista import Especialista
from app.services.psn import JogadorNaoEncontrado, PSNIndisponivel, ProvedorPSN, criar_provedor

settings = get_settings()


def ip_do_cliente(request: Request) -> str:
    # Atrás da Cloudflare, o IP real vem neste cabeçalho. Fora dela, ele pode ser falsificado.
    if settings.confiar_ip_cloudflare:
        ip = request.headers.get("cf-connecting-ip")
        if ip:
            return ip
    return get_remote_address(request)


limiter = Limiter(key_func=ip_do_cliente, default_limits=[settings.limite_padrao])

app = FastAPI(title="Rota Platina API", version="0.1.0", docs_url="/docs" if settings.modo_demo_psn else None)
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)

_provedor = criar_provedor(
    settings.psn_npsso.get_secret_value() if settings.psn_npsso else None, settings.cache_segundos
)
_especialista = Especialista(
    settings.anthropic_api_key.get_secret_value() if settings.anthropic_api_key else None,
    settings.claude_model,
)


def provedor() -> ProvedorPSN:
    return _provedor


def especialista() -> Especialista:
    return _especialista


@app.middleware("http")
async def cabecalhos_de_seguranca(request: Request, call_next):
    resposta: Response = await call_next(request)
    resposta.headers["X-Content-Type-Options"] = "nosniff"
    resposta.headers["Referrer-Policy"] = "no-referrer"
    resposta.headers["X-Frame-Options"] = "DENY"
    return resposta


@app.exception_handler(JogadorNaoEncontrado)
async def _nao_encontrado(_: Request, __: JogadorNaoEncontrado):
    return JSONResponse(status_code=404, content={"detail": "Jogador não encontrado ou com troféus privados."})


@app.exception_handler(PSNIndisponivel)
async def _psn_fora(_: Request, __: PSNIndisponivel):
    return JSONResponse(status_code=503, content={"detail": "A PSN não respondeu. Tente de novo em instantes."})


@app.get("/health")
@limiter.exempt
async def health(cfg: Settings = Depends(get_settings)) -> dict:
    return {"status": "ok", "demo_psn": cfg.modo_demo_psn, "demo_ia": cfg.modo_demo_ia}


@app.get("/jogadores/{online_id}/jogos", response_model=list[Jogo])
async def listar_jogos(request: Request, online_id: OnlineId, psn: ProvedorPSN = Depends(provedor)):
    return await psn.jogos(online_id)


@app.get("/jogadores/{online_id}/jogos/{jogo_id}/trofeus", response_model=list[Trofeu])
async def listar_trofeus(
    request: Request,
    online_id: OnlineId,
    jogo_id: JogoId,
    plataforma: Plataforma = "PS5",
    psn: ProvedorPSN = Depends(provedor),
):
    return await psn.trofeus(online_id, jogo_id, plataforma)


async def _jogo_e_trofeus(psn: ProvedorPSN, online_id: str, jogo_id: str, plataforma: str):
    jogos = await psn.jogos(online_id)
    jogo = next((j for j in jogos if j.id == jogo_id), None)
    if jogo is None:
        raise HTTPException(404, "Esse jogo não está na lista de troféus do jogador.")
    return jogo, await psn.trofeus(online_id, jogo_id, plataforma)


@app.post("/guia/proximo-passo", response_model=ProximoPasso)
@limiter.limit(settings.limite_ia)
async def proximo_passo(
    request: Request,
    pedido: PedidoProximoPasso,
    psn: ProvedorPSN = Depends(provedor),
    ia: Especialista = Depends(especialista),
):
    jogo, trofeus = await _jogo_e_trofeus(psn, pedido.online_id, pedido.jogo_id, pedido.plataforma)
    return await ia.proximo_passo(jogo, trofeus, pedido.capitulo, pedido.pergunta)


@app.post("/guia/roteiro", response_model=Roteiro)
@limiter.limit(settings.limite_roteiro)
async def roteiro(
    request: Request,
    pedido: PedidoRoteiro,
    psn: ProvedorPSN = Depends(provedor),
    ia: Especialista = Depends(especialista),
):
    jogo, trofeus = await _jogo_e_trofeus(psn, pedido.online_id, pedido.jogo_id, pedido.plataforma)
    return await ia.roteiro(jogo, trofeus)
