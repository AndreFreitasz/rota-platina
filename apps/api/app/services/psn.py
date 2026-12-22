"""Acesso aos troféus da PSN.

A Sony não tem API oficial para terceiros. Aqui usamos a biblioteca PSNAWP, que fala com os
mesmos endpoints não oficiais que outros sites de troféus usam. Eles podem mudar sem aviso:
por isso tudo passa por um provedor trocável e com cache.
"""

from __future__ import annotations

import logging
import threading
import time
from collections.abc import Callable
from datetime import UTC, datetime
from typing import Protocol, TypeVar

from fastapi.concurrency import run_in_threadpool

from app.schemas import ContagemTrofeus, Jogo, Nivel, Trofeu

T = TypeVar("T")

NIVEL_PSN: dict[str, Nivel] = {"bronze": "bronze", "silver": "prata", "gold": "ouro", "platinum": "platina"}


class JogadorNaoEncontrado(Exception):
    """ID online inexistente ou com troféus privados."""


class PSNIndisponivel(Exception):
    """A PSN recusou ou não respondeu."""


class ProvedorPSN(Protocol):
    async def jogos(self, online_id: str) -> list[Jogo]: ...

    async def trofeus(self, online_id: str, jogo_id: str, plataforma: str) -> list[Trofeu]: ...


class CacheTTL:
    def __init__(self, segundos: int) -> None:
        self.segundos = segundos
        self._dados: dict[str, tuple[float, object]] = {}

    def obter(self, chave: str, gerar: Callable[[], T]) -> T:
        agora = time.monotonic()
        item = self._dados.get(chave)
        if item and agora - item[0] < self.segundos:
            return item[1]  # type: ignore[return-value]
        valor = gerar()
        self._dados[chave] = (agora, valor)
        if len(self._dados) > 2000:
            self._dados.pop(next(iter(self._dados)))
        return valor


def _contagem(conjunto) -> ContagemTrofeus:
    return ContagemTrofeus(
        bronze=conjunto.bronze, prata=conjunto.silver, ouro=conjunto.gold, platina=conjunto.platinum
    )


_log = logging.getLogger("rota.psn")


class ProvedorPSNAWP:
    """Provedor real. O NPSSO dá acesso à conta PSN inteira: guarde só como segredo do servidor."""

    def _falha(self, etapa: str, erro: Exception) -> PSNIndisponivel:
        # Registra o motivo para diagnóstico sem nunca gravar o NPSSO: só o tipo do erro, um trecho
        # da resposta da Sony (com o NPSSO apagado, se aparecer) e o formato do NPSSO configurado.
        trecho = str(erro).replace(self._npsso, "***")[:300]
        formato = f"{len(self._npsso)} caracteres, alfanumérico={self._npsso.isalnum()}"
        _log.warning("PSN falhou em %s: %s: %s | NPSSO: %s", etapa, type(erro).__name__, trecho, formato)
        return PSNIndisponivel(type(erro).__name__)

    def __init__(self, npsso: str, cache_segundos: int) -> None:
        self._npsso = npsso
        self._psn = None
        self._trava = threading.Lock()
        self._cache = CacheTTL(cache_segundos)

    def _cliente(self):
        # Conecta na primeira consulta, não ao subir: se a PSN falhar, o resto da API (login, conta) continua no ar.
        if self._psn is None:
            with self._trava:
                if self._psn is None:
                    try:
                        from psnawp_api import PSNAWP

                        self._psn = PSNAWP(self._npsso)
                    except Exception as erro:
                        raise self._falha("conexão", erro) from erro
        return self._psn

    def _usuario(self, online_id: str):
        try:
            return self._cliente().user(online_id=online_id)
        except Exception as erro:  # a biblioteca lança tipos diferentes por versão
            if "NotFound" in type(erro).__name__:
                raise JogadorNaoEncontrado(online_id) from erro
            raise self._falha("busca do jogador", erro) from erro

    async def jogos(self, online_id: str) -> list[Jogo]:
        def buscar() -> list[Jogo]:
            usuario = self._usuario(online_id)
            try:
                titulos = list(usuario.trophy_titles(limit=200))
            except Exception as erro:
                if "Forbidden" in type(erro).__name__ or "NotFound" in type(erro).__name__:
                    raise JogadorNaoEncontrado(online_id) from erro
                raise self._falha("lista de jogos", erro) from erro
            jogos = []
            for t in titulos:
                plataforma = next(iter(t.title_platform), None)
                jogos.append(
                    Jogo(
                        id=t.np_communication_id or "",
                        nome=t.title_name or "",
                        icone=t.title_icon_url,
                        plataforma=plataforma.value if plataforma and plataforma.value != "UNKNOWN" else None,
                        progresso=t.progress or 0,
                        conquistados=_contagem(t.earned_trophies),
                        total=_contagem(t.defined_trophies),
                        atualizado_em=t.last_updated_datetime,
                    )
                )
            return jogos

        return await run_in_threadpool(self._cache.obter, f"jogos:{online_id.lower()}", buscar)

    async def trofeus(self, online_id: str, jogo_id: str, plataforma: str) -> list[Trofeu]:
        from psnawp_api.models.trophies import PlatformType

        def buscar() -> list[Trofeu]:
            usuario = self._usuario(online_id)
            try:
                lista = list(
                    usuario.trophies(jogo_id, PlatformType(plataforma), include_progress=True, trophy_group_id="all")
                )
            except Exception as erro:
                raise self._falha("troféus", erro) from erro
            trofeus = []
            for t in lista:
                alvo = t.trophy_progress_target_value
                atual = getattr(t, "progress", None)
                trofeus.append(
                    Trofeu(
                        id=t.trophy_id or 0,
                        nome=t.trophy_name or "Troféu oculto",
                        descricao=t.trophy_detail or "",
                        nivel=NIVEL_PSN.get(t.trophy_type.value if t.trophy_type else "bronze", "bronze"),
                        conquistado=bool(getattr(t, "earned", False)),
                        conquistado_em=getattr(t, "earned_date_time", None),
                        raridade=getattr(t, "trophy_earn_rate", None),
                        progresso=f"{atual}/{alvo}" if alvo and atual is not None else None,
                        oculto=bool(t.trophy_hidden),
                        icone=t.trophy_icon_url,
                    )
                )
            return trofeus

        return await run_in_threadpool(
            self._cache.obter, f"trofeus:{online_id.lower()}:{jogo_id}:{plataforma}", buscar
        )


class ProvedorDemo:
    """Dados fictícios, iguais aos do protótipo. Usado quando não há NPSSO configurado."""

    JOGO_ID = "NPWR99999_00"

    async def jogos(self, online_id: str) -> list[Jogo]:
        return [
            Jogo(
                id=self.JOGO_ID,
                nome="Lâmina do Norte",
                plataforma="PS5",
                progresso=71,
                conquistados=ContagemTrofeus(bronze=21, prata=8, ouro=3, platina=0),
                total=ContagemTrofeus(bronze=28, prata=11, ouro=5, platina=1),
                atualizado_em=datetime(2026, 12, 20, tzinfo=UTC),
                guia_completo=True,
            ),
            Jogo(
                id="NPWR99998_00",
                nome="Órbita 7",
                plataforma="PS5",
                progresso=10,
                conquistados=ContagemTrofeus(bronze=5),
                total=ContagemTrofeus(bronze=38, prata=8, ouro=4, platina=1),
            ),
        ]

    async def trofeus(self, online_id: str, jogo_id: str, plataforma: str) -> list[Trofeu]:
        base: list[tuple[str, str, Nivel, bool]] = [
            ("Senhor do Norte", "Conquiste todos os troféus", "platina", False),
            ("Primeiro Passo", "Termine o prólogo", "bronze", True),
            ("Ponte Atravessada", "Chegue ao fim da Ponte de Gelo", "bronze", True),
            ("Mão Firme", "Derrote o Guardião sem usar poções", "ouro", False),
            ("Palavra do Ferreiro", "Faça a missão do ferreiro antes do portão", "prata", False),
            ("Sem Volta", "Escolha o destino de Halvar", "ouro", False),
            ("Colecionador do Gelo", "Encontre os 24 cristais", "prata", False),
        ]
        return [
            Trofeu(id=i, nome=n, descricao=d, nivel=nv, conquistado=c, progresso="22/24" if i == 6 else None)
            for i, (n, d, nv, c) in enumerate(base)
        ]


def criar_provedor(npsso: str | None, cache_segundos: int) -> ProvedorPSN:
    if npsso:
        return ProvedorPSNAWP(npsso, cache_segundos)
    return ProvedorDemo()
