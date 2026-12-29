"""Tema visual de cada jogo: imagens da PS Store, cores tiradas da capa e uma fonte pelo gênero.

As fontes são do catálogo do próprio app (livres, empacotadas no web). Nunca usamos fontes oficiais dos jogos.
"""

from __future__ import annotations

import colorsys
import io
import logging
import re
import time
from typing import Any
from urllib.parse import urlparse

import httpx

_log = logging.getLogger("rota.tema")

# Domínios de imagem da PlayStation aceitos para baixar, exibir e salvar no perfil.
_HOSTS_EXATOS = {"image.api.playstation.com"}
_SUFIXOS = (".playstation.net",)


_HOST_VALIDO = re.compile(r"^[a-z0-9.-]+$")
_PROIBIDOS = set("\\\t\r\n \"'<>`{}|^")


def url_de_imagem_permitida(url: str | None) -> bool:
    """https, só hosts da PlayStation, sem usuário, sem outra porta e sem caracteres que o navegador
    leia diferente do Python (ex.: barra invertida em https://evil.com\\.playstation.net)."""
    if not url or len(url) > 500 or any(c in _PROIBIDOS for c in url):
        return False
    try:
        partes = urlparse(url)
        porta = partes.port
    except ValueError:
        return False
    host = (partes.hostname or "").lower()
    if (
        partes.scheme != "https"
        or partes.username
        or partes.password
        or porta not in (None, 443)
        or "%" in partes.netloc
        or not _HOST_VALIDO.fullmatch(host)
    ):
        return False
    return host in _HOSTS_EXATOS or any(host.endswith(s) for s in _SUFIXOS)


# Gêneros da PS Store → tema do catálogo, na ordem de prioridade.
_TEMAS_POR_GENERO: list[tuple[tuple[str, ...], str]] = [
    (("HORROR", "SURVIVAL"), "terror"),
    (("ROLE_PLAYING", "RPG"), "fantasia"),
    (("FIGHTING", "SHOOTER", "ACTION"), "acao"),
    (("SPORTS", "RACING", "DRIVING"), "esporte"),
    (("PLATFORM", "FAMILY", "PARTY", "PUZZLE", "MUSIC", "RHYTHM"), "ludico"),
    (("ARCADE", "CASUAL"), "retro"),
    (("ADVENTURE", "SIMULATION", "STRATEGY"), "narrativa"),
]

TEMAS = {"padrao", "terror", "fantasia", "acao", "esporte", "ludico", "retro", "narrativa"}


def tema_dos_generos(generos: list[str]) -> str:
    normalizados = [g.upper().replace(" ", "_") for g in generos]
    for chaves, tema in _TEMAS_POR_GENERO:
        if any(any(chave in g for chave in chaves) for g in normalizados):
            return tema
    return "padrao"


# Papéis de mídia da PS Store, do melhor para o pior em cada uso.
_ORDEM_CAPA = ("MASTER", "GAMEHUB_COVER_ART", "PORTRAIT_BANNER", "FOUR_BY_THREE_BANNER")
_ORDEM_FUNDO = ("GAMEHUB_COVER_ART", "BACKGROUND", "SIXTEEN_BY_NINE_BANNER", "FOUR_BY_THREE_BANNER", "SCREENSHOT")


def _midias(dados: Any) -> list[tuple[str, str]]:
    """Acha, em qualquer profundidade, pares (papel, url) de imagens."""
    achadas: list[tuple[str, str]] = []

    def andar(no: Any) -> None:
        if isinstance(no, dict):
            url = no.get("url")
            papel = no.get("role") or no.get("type")
            if isinstance(url, str) and isinstance(papel, str) and url_de_imagem_permitida(url):
                if not url.lower().endswith((".mp4", ".webm", ".m3u8")):
                    achadas.append((papel.upper(), url))
            for valor in no.values():
                andar(valor)
        elif isinstance(no, list):
            for item in no:
                andar(item)

    andar(dados)
    return achadas


def escolher_imagens(dados: Any) -> dict[str, str | None]:
    midias = _midias(dados)

    def primeira(ordem: tuple[str, ...]) -> str | None:
        for papel in ordem:
            for p, url in midias:
                if p == papel:
                    return url
        return None

    return {
        "capa": primeira(_ORDEM_CAPA),
        "fundo": primeira(_ORDEM_FUNDO),
        "logo": primeira(("LOGO",)),
    }


def generos_dos_detalhes(dados: Any) -> list[str]:
    achados: list[str] = []

    def andar(no: Any) -> None:
        if isinstance(no, dict):
            for chave, valor in no.items():
                if chave in ("genres", "genre") and isinstance(valor, list):
                    achados.extend(str(v) for v in valor if isinstance(v, str))
                elif chave == "localizedGenres" and isinstance(valor, list):
                    achados.extend(str(v.get("value")) for v in valor if isinstance(v, dict) and v.get("value"))
                else:
                    andar(valor)
        elif isinstance(no, list):
            for item in no:
                andar(item)

    andar(dados)
    vistos: list[str] = []
    for g in achados:
        if g and g not in vistos:
            vistos.append(g)
    return vistos[:8]


def _hex(rgb: tuple[int, int, int]) -> str:
    return "#{:02x}{:02x}{:02x}".format(*rgb)


def cores_da_imagem(conteudo: bytes) -> dict[str, str]:
    """Cor de base (escura, para o fundo do card) e de destaque (viva, para brilhos e textos)."""
    from PIL import Image

    Image.MAX_IMAGE_PIXELS = 16_000_000  # acima disso o Pillow recusa (evita estourar a memória)
    with Image.open(io.BytesIO(conteudo)) as imagem:
        imagem.draft("RGB", (128, 128))
        imagem = imagem.convert("RGB")
        imagem.thumbnail((96, 96))
        paleta = imagem.quantize(colors=8, method=Image.Quantize.MEDIANCUT)
        cores_rgb = paleta.getpalette()[: 8 * 3]
        contagem = sorted(paleta.getcolors() or [], reverse=True)

    candidatas = []
    for quantidade, indice in contagem:
        r, g, b = cores_rgb[indice * 3 : indice * 3 + 3]
        h, l, s = colorsys.rgb_to_hls(r / 255, g / 255, b / 255)
        candidatas.append((quantidade, h, l, s))

    if not candidatas:
        return {"base": "#141824", "destaque": "#8ec2ff"}

    # Destaque: a mais saturada entre as cores com presença; clareada se for escura demais.
    destaque = max(candidatas, key=lambda c: c[3] * (0.4 + min(c[0], 600) / 600))
    h, l, s = destaque[1], destaque[2], destaque[3]
    l = min(max(l, 0.55), 0.72)
    s = max(s, 0.45)
    cor_destaque = tuple(round(v * 255) for v in colorsys.hls_to_rgb(h, l, s))

    # Base: a cor mais presente, escurecida para garantir contraste com texto claro.
    dominante = candidatas[0]
    cor_base = tuple(round(v * 255) for v in colorsys.hls_to_rgb(dominante[1], min(dominante[2], 0.16), min(dominante[3], 0.55)))
    return {"base": _hex(cor_base), "destaque": _hex(cor_destaque)}  # type: ignore[arg-type]


def baixar_imagem(url: str, limite_bytes: int = 4_000_000) -> bytes | None:
    """Baixa uma imagem só de domínios da PlayStation, com limite de tamanho e tempo."""
    if not url_de_imagem_permitida(url):
        return None
    fim = time.monotonic() + 10  # prazo do download inteiro, não só de cada etapa
    try:
        with httpx.Client(timeout=8, follow_redirects=False) as cliente:
            with cliente.stream("GET", url) as resposta:
                if resposta.status_code != 200:
                    return None
                if not resposta.headers.get("content-type", "").startswith("image/"):
                    return None
                partes = bytearray()
                for pedaco in resposta.iter_bytes():
                    partes.extend(pedaco)
                    if len(partes) > limite_bytes or time.monotonic() > fim:
                        return None
                return bytes(partes)
    except (httpx.HTTPError, httpx.InvalidURL, ValueError) as erro:
        _log.warning("não baixou a imagem para o tema: %s", type(erro).__name__)
        return None


def reduzir_imagem_url(url: str | None, largura: int) -> str | None:
    """Imagens de image.api.playstation.com aceitam ?w= para vir menores."""
    if not url:
        return None
    if urlparse(url).hostname == "image.api.playstation.com" and "?" not in url:
        return f"{url}?w={largura}"
    return url


_ID_TITULO = re.compile(r"([A-Z]{4}\d{5})")


def titulo_do_produto(id_produto: str | None) -> str | None:
    """Ex.: 'UP9000-PPSA01411_00-MARVELSPIDERMAN2' → 'PPSA01411'."""
    if not id_produto:
        return None
    achado = _ID_TITULO.search(id_produto)
    return achado.group(1) if achado else None


def id_na_psn(titulo_id: str) -> str:
    """O Rota usa o ID curto (PPSA04610); as consultas da PSN só aceitam o completo (PPSA04610_00)."""
    return titulo_id if "_" in titulo_id else f"{titulo_id}_00"


def plataforma_do_titulo(titulo_id: str | None, plataformas: list[str] | None = None) -> str:
    if titulo_id and titulo_id.startswith("PPSA"):
        return "PS5"
    if titulo_id and titulo_id.startswith("CUSA"):
        return "PS4"
    if plataformas and "PS5" in plataformas:
        return "PS5"
    if plataformas and "PS4" in plataformas:
        return "PS4"
    return "PS5"
