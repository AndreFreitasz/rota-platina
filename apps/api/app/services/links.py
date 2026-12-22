"""Links que a IA pode mostrar: só os que vieram da pesquisa na web de verdade (nada inventado).

Vídeos só do YouTube, com o ID validado; o app monta a miniatura a partir do ID.
"""

from __future__ import annotations

import re
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

from app.schemas import Fonte, Video

_ID_YOUTUBE = re.compile(r"^[A-Za-z0-9_-]{11}$")
_HOSTS_YOUTUBE = {"youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be"}
_PROIBIDOS = set("\\\t\r\n \"'<>`")


def _partes(url: str | None):
    if not url or len(url) > 800 or any(c in _PROIBIDOS for c in url):
        return None
    try:
        partes = urlsplit(url.strip())
        porta = partes.port
    except ValueError:
        return None
    if partes.scheme != "https" or not partes.hostname or partes.username or partes.password or porta not in (None, 443):
        return None
    return partes


def chave(url: str | None) -> str | None:
    """Forma comparável de um endereço: host minúsculo, sem fragmento, sem utm_* e sem barra no fim."""
    partes = _partes(url)
    if partes is None:
        return None
    consulta = urlencode([(k, v) for k, v in parse_qsl(partes.query) if not k.lower().startswith("utm_")])
    caminho = partes.path.rstrip("/") or "/"
    return urlunsplit(("https", partes.hostname.lower(), caminho, consulta, ""))


def youtube_id(url: str | None) -> str | None:
    partes = _partes(url)
    if partes is None or partes.hostname.lower() not in _HOSTS_YOUTUBE:
        return None
    if partes.hostname.lower() == "youtu.be":
        candidato = partes.path.strip("/").split("/")[0]
    elif partes.path == "/watch":
        candidato = dict(parse_qsl(partes.query)).get("v", "")
    else:
        pedacos = partes.path.strip("/").split("/")
        candidato = pedacos[1] if len(pedacos) > 1 and pedacos[0] in ("shorts", "embed", "live") else ""
    return candidato if _ID_YOUTUBE.fullmatch(candidato or "") else None


def dominio_permitido(host: str | None, dominios: list[str]) -> bool:
    host = (host or "").lower()
    return any(host == d or host.endswith("." + d) for d in dominios)


_CITACAO = re.compile(r"\s*\(\s*\[[^\]]*\]\([^)]*\)\s*\)")  # ([site.com](https://...))
_LINK_MD = re.compile(r"\[([^\]]+)\]\([^)]*\)")  # [texto](https://...) -> texto
_URL_SOLTA = re.compile(r"(?i)\bhttps?://\S+|\bwww\.\S+")
_NUMERACAO = re.compile(r"^\s*(?:passo\s*)?\d{1,2}\s*[.):-]\s*", re.IGNORECASE)


def limpar_texto(texto: str | None, limite: int, paragrafos: bool = False) -> str | None:
    """Texto da IA para a tela: sem citações e links no meio (eles vão em fontes), com tamanho máximo.
    Mantém **negrito**, que o app mostra como destaque."""
    if texto is None:
        return None
    texto = _URL_SOLTA.sub("", _LINK_MD.sub(r"\1", _CITACAO.sub("", texto)))
    if paragrafos:
        blocos = [" ".join(b.split()) for b in re.split(r"\n\s*\n", texto)]
        texto = "\n\n".join(b for b in blocos if b)
    else:
        texto = " ".join(texto.split())
    return texto[:limite]


def limpar_passo(texto: str, limite: int = 400) -> str:
    """Passo sem a numeração que a IA às vezes repete (a tela já numera)."""
    return _NUMERACAO.sub("", limpar_texto(texto, limite) or "")


def filtrar(
    fontes: list[Fonte],
    videos: list,
    vistas: set[str],
    dominios: list[str],
    max_fontes: int = 5,
    max_videos: int = 3,
):
    """Fica só com o que a pesquisa trouxe e que é de um domínio permitido. Sem lista de domínios, nada passa.
    `vistas` são os endereços das fontes das buscas (nunca páginas que o modelo escolheu abrir)."""
    if not dominios:
        return [], []
    vistas = {u for u in vistas if (c := chave(u)) and dominio_permitido(urlsplit(c).hostname, dominios)}
    chaves_vistas = {c for c in (chave(u) for u in vistas) if c}
    ids_vistos = {i for i in (youtube_id(u) for u in vistas) if i}
    saida_fontes: list[Fonte] = []
    saida_videos: list[Video] = []
    usados: set[str] = set()

    def video(titulo: str, url: str) -> None:
        vid = youtube_id(url)
        if vid and vid in ids_vistos and vid not in usados and len(saida_videos) < max_videos:
            usados.add(vid)
            saida_videos.append(Video(titulo=titulo.strip()[:140] or "Vídeo no YouTube", url=f"https://www.youtube.com/watch?v={vid}", youtube_id=vid))

    for v in videos:
        video(getattr(v, "titulo", "") or "", getattr(v, "url", "") or "")
    for f in fontes:
        if youtube_id(f.url):  # vídeo que veio como fonte vira vídeo
            video(f.titulo, f.url)
            continue
        c = chave(f.url)
        if c and c in chaves_vistas and c not in usados and len(saida_fontes) < max_fontes:
            usados.add(c)
            saida_fontes.append(Fonte(titulo=f.titulo.strip()[:140] or c, url=c))  # nunca o texto cru da IA
    return saida_fontes, saida_videos
