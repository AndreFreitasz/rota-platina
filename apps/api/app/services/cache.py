"""Cache em dois níveis para respostas da PSN: memória da instância e banco.

Na Vercel cada instância tem a própria memória e some depois de um tempo; o banco faz o cache valer
entre instâncias, poupando chamadas à PSN (que tem limite e usa a conta do dono do app).
Só guarda valores JSON (listas e dicionários simples).
"""

from __future__ import annotations

import json
import logging
import time
from collections.abc import Callable
from datetime import timedelta
from typing import Any

from sqlalchemy import delete

from app.db import CachePSN, FabricaDeSessao, agora

_log = logging.getLogger("rota.cache")
_memoria: dict[str, tuple[float, Any]] = {}
_LIMITE_MEMORIA = 2000


def _da_memoria(chave: str) -> Any | None:
    item = _memoria.get(chave)
    if item and item[0] > time.monotonic():
        return item[1]
    _memoria.pop(chave, None)
    return None


def _na_memoria(chave: str, valor: Any, segundos: int) -> None:
    _memoria[chave] = (time.monotonic() + segundos, valor)
    if len(_memoria) > _LIMITE_MEMORIA:
        _memoria.pop(next(iter(_memoria)))


def obter(chave: str, segundos: int, gerar: Callable[[], Any]) -> Any:
    """Devolve o valor guardado ou gera, guarda e devolve. Falhas do banco não impedem a resposta."""
    chave = chave[:200]
    valor = _da_memoria(chave)
    if valor is not None:
        return valor
    try:
        with FabricaDeSessao() as db:
            linha = db.get(CachePSN, chave)
            if linha is not None:
                expira = linha.expira_em if linha.expira_em.tzinfo else linha.expira_em.replace(tzinfo=agora().tzinfo)
                if expira > agora():
                    valor = json.loads(linha.valor)
                    _na_memoria(chave, valor, min(segundos, 300))
                    return valor
    except Exception as erro:  # cache é otimização: se o banco falhar, seguimos sem ele
        _log.warning("cache indisponível ao ler %s: %s", chave, type(erro).__name__)

    valor = gerar()
    _na_memoria(chave, valor, min(segundos, 300))
    try:
        with FabricaDeSessao() as db:
            linha = db.get(CachePSN, chave)
            conteudo = json.dumps(valor, ensure_ascii=False, default=str)
            if linha is None:
                db.add(CachePSN(chave=chave, valor=conteudo, expira_em=agora() + timedelta(seconds=segundos)))
            else:
                linha.valor = conteudo
                linha.expira_em = agora() + timedelta(seconds=segundos)
            db.commit()
    except Exception as erro:
        _log.warning("cache indisponível ao gravar %s: %s", chave, type(erro).__name__)
    return valor


def limpar_vencidos() -> None:
    with FabricaDeSessao() as db:
        db.execute(delete(CachePSN).where(CachePSN.expira_em < agora()))
        db.commit()


def esquecer_memoria() -> None:
    _memoria.clear()
