"""Cache em dois níveis para respostas da PSN: memória da instância e banco.

Na Vercel cada instância tem a própria memória e some depois de um tempo; o banco faz o cache valer
entre instâncias, poupando chamadas à PSN (que tem limite e usa a conta do dono do app).
Só guarda valores JSON (listas e dicionários simples).
"""

from __future__ import annotations

import json
import logging
import random
import time
from collections.abc import Callable
from datetime import timedelta
from typing import Any

from sqlalchemy import delete

from app.db import CachePSN, ContadorPSN, FabricaDeSessao, agora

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
        _log.warning("cache indisponível ao ler %s: %s", chave.split(":")[0], type(erro).__name__)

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
        if random.random() < 0.01:
            limpar_vencidos()
    except Exception as erro:
        _log.warning("cache indisponível ao gravar %s: %s", chave.split(":")[0], type(erro).__name__)
    return valor


def limpar_vencidos() -> None:
    try:
        with FabricaDeSessao() as db:
            db.execute(delete(CachePSN).where(CachePSN.expira_em < agora()))
            db.execute(delete(ContadorPSN).where(ContadorPSN.expira_em < agora()))
            db.commit()
    except Exception as erro:
        _log.warning("limpeza do cache falhou: %s", type(erro).__name__)


def esquecer_memoria() -> None:
    _memoria.clear()



def contar_varios(tetos: list[tuple[str, int, int]]) -> list[bool] | None:
    """Soma um uso em cada teto (chave, janela em s, limite), de forma atômica e numa transação só.
    Devolve, para cada teto, se ainda está dentro do limite; None se o banco não respondeu."""
    try:
        with FabricaDeSessao() as db:
            if db.get_bind().dialect.name == "postgresql":
                from sqlalchemy.dialects.postgresql import insert
            else:
                from sqlalchemy.dialects.sqlite import insert
            dentro = []
            for chave_base, janela, limite in tetos:
                chave = f"{chave_base}:{int(time.time() // janela)}"[:120]
                comando = (
                    insert(ContadorPSN)
                    .values(chave=chave, n=1, expira_em=agora() + timedelta(seconds=janela * 2))
                    .on_conflict_do_update(index_elements=[ContadorPSN.chave], set_={"n": ContadorPSN.n + 1})
                    .returning(ContadorPSN.n)
                )
                dentro.append(db.execute(comando).scalar_one() <= limite)
            db.commit()
        if random.random() < 0.01:
            limpar_vencidos()
        return dentro
    except Exception as erro:
        _log.warning("contador indisponível: %s", type(erro).__name__)
        return None


def contar(chave_base: str, janela_segundos: int, limite: int) -> bool:
    """Um teto só. Sem banco, nega (quem chama decide se isso é aceitável)."""
    resultado = contar_varios([(chave_base, janela_segundos, limite)])
    return bool(resultado and resultado[0])


def reservar(chave: str, segundos: int) -> bool:
    """Trava entre instâncias: True para quem pegou; False se outro já pegou e ainda vale."""
    chave = chave[:200]
    try:
        with FabricaDeSessao() as db:
            if db.get_bind().dialect.name == "postgresql":
                from sqlalchemy.dialects.postgresql import insert
            else:
                from sqlalchemy.dialects.sqlite import insert
            agora_ = agora()
            comando = (
                insert(CachePSN)
                .values(chave=chave, valor="1", expira_em=agora_ + timedelta(seconds=segundos))
                .on_conflict_do_update(
                    index_elements=[CachePSN.chave],
                    set_={"valor": "1", "expira_em": agora_ + timedelta(seconds=segundos)},
                    where=CachePSN.expira_em < agora_,
                )
                .returning(CachePSN.chave)
            )
            pegou = db.execute(comando).scalar_one_or_none() is not None
            db.commit()
            return pegou
    except Exception as erro:
        _log.warning("trava indisponível: %s", type(erro).__name__)
        return True  # sem banco não há como travar; o teto diário continua valendo


def liberar(chave: str) -> None:
    try:
        with FabricaDeSessao() as db:
            db.execute(delete(CachePSN).where(CachePSN.chave == chave[:200]))
            db.commit()
    except Exception as erro:
        _log.warning("trava não liberada: %s", type(erro).__name__)


def ler(chave: str) -> Any | None:
    """Só lê (memória ou banco), sem gerar."""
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
                    return json.loads(linha.valor)
    except Exception:
        return None
    return None
