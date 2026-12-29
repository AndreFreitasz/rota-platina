"""Acesso aos troféus e aos metadados de jogos da PSN.

A Sony não tem API oficial para terceiros. Aqui usamos a biblioteca PSNAWP, que fala com os
mesmos endpoints não oficiais que outros sites de troféus usam. Eles podem mudar sem aviso:
por isso tudo passa por um provedor trocável e com cache (memória + banco).

A PSNAWP limita a 1 requisição a cada 3 s por processo (orientação da própria PSN). Por isso o
cache é longo para o que muda pouco (imagens, detalhes, busca) e curto para o progresso do jogador.
"""

from __future__ import annotations

import logging
import re
import threading
import unicodedata
from contextvars import ContextVar
from datetime import UTC, datetime
from typing import Any, Protocol

from fastapi.concurrency import run_in_threadpool

from app.schemas import ContagemTrofeus, Jogo, Nivel, Trofeu
from app.services import cache
from app.services.tema import id_na_psn, escolher_imagens, generos_dos_detalhes, plataforma_do_titulo, titulo_do_produto

NIVEL_PSN: dict[str, Nivel] = {"bronze": "bronze", "silver": "prata", "gold": "ouro", "platinum": "platina"}

# Tetos de requisições HTTP à PSN, somando todas as instâncias. A orientação da PSN é ~300 a cada 15 min
# por conta, e a conta do NPSSO é uma só: o teto global protege essa conta, e a cota por conta do Rota
# impede que uma pessoa sozinha gaste o teto de todo mundo.
LIMITE_PSN_15MIN = 250
LIMITE_PSN_CONTA_HORA = 150
# O catálogo (busca, detalhes e troféus de jogos fora da biblioteca) tem uma fatia própria, para a
# biblioteca de ninguém ficar sem PSN por causa de buscas.
LIMITE_CATALOGO_15MIN = 100

# Contas usadas para achar a lista de troféus de um jogo da loja: a padrão da PSNAWP e a do servidor.
CONTAS_PARA_TITULOS = ("6515971742264256071", "me")
CACHE_TITULO_SEM_TROFEUS = 86_400

# A PSN devolve nomes e descrições no idioma pedido, quando o jogo tem tradução oficial; sem ela, no idioma
# original do jogo (quase sempre inglês). É o texto da própria PlayStation: nada aqui é traduzido por nós.
IDIOMA_PSN = {"Accept-Language": "pt-BR,pt;q=0.9,en-US;q=0.6,en;q=0.5", "Country": "BR"}

# Conta do Rota que fez o pedido atual (a API define na dependência psn_da_conta).
conta_atual: ContextVar[int | None] = ContextVar("conta_atual", default=None)

# Tempos de cache, em segundos.
CACHE_PROGRESSO = 600  # jogos e troféus do jogador
CACHE_ESTATISTICAS = 3600  # horas jogadas e capas da biblioteca
CACHE_PERFIL = 86_400  # avatar da PSN
CACHE_CATALOGO = 7 * 86_400  # busca, detalhes e troféus de um jogo (não mudam)


class JogadorNaoEncontrado(Exception):
    """ID online inexistente ou com troféus privados."""


class JogoNaoEncontrado(Exception):
    """Jogo sem lista de troféus disponível na PSN."""


class CotaPSNEsgotada(Exception):
    """A conta do Rota passou da cota de consultas novas à PSN na última hora."""


class PSNIndisponivel(Exception):
    """A PSN recusou ou não respondeu."""


class ProvedorPSN(Protocol):
    async def jogos(self, online_id: str) -> list[Jogo]: ...

    async def trofeus(self, online_id: str, jogo_id: str, plataforma: str) -> list[Trofeu]: ...

    async def estatisticas(self, online_id: str) -> list[dict[str, Any]]: ...

    async def avatar(self, online_id: str) -> str | None: ...

    async def nivel_psn(self, online_id: str) -> dict[str, Any] | None: ...

    async def buscar(self, termo: str) -> list[dict[str, Any]]: ...

    async def detalhes(self, titulo_id: str) -> dict[str, Any]: ...

    async def trofeus_do_titulo(self, titulo_id: str, plataforma: str, nome: str | None = None) -> dict[str, Any]: ...

    async def nomes_em_ingles(self, jogo_id: str, plataforma: str) -> dict[int, str]: ...


def _contagem(conjunto) -> ContagemTrofeus:
    return ContagemTrofeus(
        bronze=conjunto.bronze, prata=conjunto.silver, ouro=conjunto.gold, platina=conjunto.platinum
    )


def normalizar_nome(nome: str) -> str:
    """Para casar o nome do jogo entre listas diferentes da PSN ('Marvel's Spider-Man 2™' = 'marvels spider man 2')."""
    texto = re.sub(r"[™®©'’`´]", "", nome)
    texto = unicodedata.normalize("NFKD", texto).encode("ascii", "ignore").decode().lower()
    texto = re.sub(r"\b(ps4|ps5|playstation ?[45]?)\b", " ", texto)
    texto = re.sub(r"[^a-z0-9]+", " ", texto)
    return " ".join(texto.split())


def _trofeu(t) -> dict[str, Any]:
    alvo = t.trophy_progress_target_value
    atual = getattr(t, "progress", None)
    return Trofeu(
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
    ).model_dump(mode="json")


_log = logging.getLogger("rota.psn")


class ProvedorPSNAWP:
    """Provedor real. O NPSSO dá acesso à conta PSN inteira: guarde só como segredo do servidor."""

    def __init__(self, npsso: str, cache_segundos: int = CACHE_PROGRESSO) -> None:
        self._npsso = npsso
        self._psn = None
        self._trava = threading.Lock()
        self._cache_progresso = cache_segundos

    def _falha(self, etapa: str, erro: Exception) -> PSNIndisponivel:
        # Registra o motivo para diagnóstico sem nunca gravar o NPSSO: só o tipo do erro, um trecho
        # da resposta da Sony (com o NPSSO apagado, se aparecer) e o formato do NPSSO configurado.
        trecho = str(erro).replace(self._npsso, "***")[:300]
        formato = f"{len(self._npsso)} caracteres, alfanumérico={self._npsso.isalnum()}"
        _log.warning("PSN falhou em %s: %s: %s | NPSSO: %s", etapa, type(erro).__name__, trecho, formato)
        return PSNIndisponivel(type(erro).__name__)

    def _contar_http(self) -> None:
        """Conta cada requisição HTTP real à PSN (páginas incluídas). Respostas do cache não passam aqui."""
        conta = conta_atual.get()
        tetos = [("psn:http", 900, LIMITE_PSN_15MIN)]
        if conta is not None:
            tetos.append((f"psn:conta:{conta}", 3600, LIMITE_PSN_CONTA_HORA))
        dentro = cache.contar_varios(tetos)
        if dentro is None:
            # Banco fora: segue. A própria PSNAWP já limita cada instância a 1 requisição a cada 3 s,
            # e negar aqui derrubava o app inteiro junto com o banco.
            return
        if not dentro[0]:
            _log.warning("PSN: teto global de %s requisições em 15 min atingido", LIMITE_PSN_15MIN)
            raise PSNIndisponivel("teto de chamadas")
        if len(dentro) > 1 and not dentro[1]:
            _log.warning("PSN: cota por conta atingida")
            raise CotaPSNEsgotada()

    def _contar_catalogo(self, etapa: str) -> None:
        if not cache.contar("psn:catalogo", 900, LIMITE_CATALOGO_15MIN):
            _log.warning("PSN: teto do catálogo atingido (%s)", etapa)
            raise PSNIndisponivel("teto do catálogo")

    def _contar_cada_requisicao(self, autenticador: Any) -> None:
        # Todas as consultas da PSNAWP passam por get/post do autenticador: contamos ali.
        for metodo in ("get", "post"):
            original = getattr(autenticador, metodo)

            def contado(*args: Any, _original: Any = original, **kwargs: Any) -> Any:
                self._contar_http()
                return _original(*args, **kwargs)

            setattr(autenticador, metodo, contado)

    def _cliente(self):
        # Conecta na primeira consulta, não ao subir: se a PSN falhar, o resto da API (login, conta) continua no ar.
        if self._psn is None:
            with self._trava:
                if self._psn is None:
                    try:
                        from psnawp_api import PSNAWP

                        psn = PSNAWP(self._npsso, headers=IDIOMA_PSN)
                        if hasattr(psn, "authenticator"):
                            self._contar_cada_requisicao(psn.authenticator)
                        self._psn = psn
                    except (CotaPSNEsgotada, PSNIndisponivel):
                        raise
                    except Exception as erro:
                        raise self._falha("conexão", erro) from erro
        return self._psn

    def _usuario(self, online_id: str):
        try:
            return self._cliente().user(online_id=online_id)
        except (CotaPSNEsgotada, PSNIndisponivel, JogadorNaoEncontrado, JogoNaoEncontrado):
            raise
        except Exception as erro:  # a biblioteca lança tipos diferentes por versão
            if "NotFound" in type(erro).__name__:
                raise JogadorNaoEncontrado(online_id) from erro
            raise self._falha("busca do jogador", erro) from erro

    # ---------- Progresso do jogador ----------

    async def jogos(self, online_id: str) -> list[Jogo]:
        def buscar() -> list[dict[str, Any]]:
            usuario = self._usuario(online_id)
            try:
                titulos = list(usuario.trophy_titles(limit=400))
            except (CotaPSNEsgotada, PSNIndisponivel, JogadorNaoEncontrado, JogoNaoEncontrado):
                raise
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
                    ).model_dump(mode="json")
                )
            return jogos

        dados = await run_in_threadpool(cache.obter, f"jogos2:{online_id.lower()}", self._cache_progresso, buscar)
        jogos = [Jogo.model_validate(j) for j in dados]
        return _com_estatisticas(jogos, await self.estatisticas(online_id))

    async def trofeus(self, online_id: str, jogo_id: str, plataforma: str) -> list[Trofeu]:
        from psnawp_api.models.trophies import PlatformType

        def buscar() -> list[dict[str, Any]]:
            usuario = self._usuario(online_id)
            try:
                lista = list(
                    usuario.trophies(jogo_id, PlatformType(plataforma), include_progress=True, trophy_group_id="all")
                )
            except (CotaPSNEsgotada, PSNIndisponivel, JogadorNaoEncontrado, JogoNaoEncontrado):
                raise
            except Exception as erro:
                raise self._falha("troféus", erro) from erro
            return [_trofeu(t) for t in lista]

        chave = f"trofeus2:{online_id.lower()}:{jogo_id}:{plataforma}"
        dados = await run_in_threadpool(cache.obter, chave, self._cache_progresso, buscar)
        return [Trofeu.model_validate(t) for t in dados]

    async def estatisticas(self, online_id: str) -> list[dict[str, Any]]:
        """Horas jogadas e capa de cada jogo da biblioteca (lista 'jogados' da PSN)."""

        def buscar() -> list[dict[str, Any]]:
            usuario = self._usuario(online_id)
            try:
                lista = list(usuario.title_stats(limit=400))
            except (CotaPSNEsgotada, PSNIndisponivel, JogadorNaoEncontrado, JogoNaoEncontrado):
                raise
            except Exception as erro:
                if "Forbidden" in type(erro).__name__:
                    return []  # o jogador pode esconder o histórico de jogos; seguimos sem horas
                raise self._falha("estatísticas", erro) from erro
            return [
                {
                    "titulo_id": e.title_id,
                    "nome": e.name or "",
                    "imagem": e.image_url,
                    "horas": round(e.play_duration.total_seconds() / 3600, 1) if e.play_duration else None,
                    "ultima_vez": e.last_played_date_time.isoformat() if e.last_played_date_time else None,
                }
                for e in lista
            ]

        try:
            return await run_in_threadpool(
                cache.obter, f"estatisticas:{online_id.lower()}", CACHE_ESTATISTICAS, buscar
            )
        except PSNIndisponivel:
            return []  # sem horas e capas extras, o resto continua funcionando

    async def nivel_psn(self, online_id: str) -> dict[str, Any] | None:
        """Nível de troféus da PSN (o do console), com a faixa e a contagem por tipo."""

        def buscar() -> dict[str, Any]:
            usuario = self._usuario(online_id)
            try:
                r = usuario.trophy_summary()
            except (CotaPSNEsgotada, PSNIndisponivel, JogadorNaoEncontrado, JogoNaoEncontrado):
                raise
            except Exception as erro:
                raise self._falha("nível", erro) from erro
            t = r.earned_trophies
            return {
                "nivel": int(r.trophy_level or 0),
                "progresso": int(r.progress or 0),
                "tier": int(r.tier or 1),
                "trofeus": {"bronze": t.bronze, "prata": t.silver, "ouro": t.gold, "platina": t.platinum},
            }

        return await run_in_threadpool(cache.obter, f"nivel:{online_id.lower()}", CACHE_ESTATISTICAS, buscar)

    async def avatar(self, online_id: str) -> str | None:
        def buscar() -> dict[str, Any]:
            usuario = self._usuario(online_id)
            try:
                perfil = usuario.profile()
            except (CotaPSNEsgotada, PSNIndisponivel, JogadorNaoEncontrado, JogoNaoEncontrado):
                raise
            except Exception as erro:
                raise self._falha("perfil", erro) from erro
            avatares = perfil.get("avatars") or []
            maior = sorted(avatares, key=lambda a: {"s": 0, "m": 1, "l": 2, "xl": 3}.get(str(a.get("size")), 0))
            return {"url": maior[-1].get("url") if maior else None}

        try:
            dados = await run_in_threadpool(cache.obter, f"avatar:{online_id.lower()}", CACHE_PERFIL, buscar)
            return dados.get("url")
        except PSNIndisponivel:
            return None

    # ---------- Catálogo (qualquer jogo) ----------

    async def nomes_em_ingles(self, jogo_id: str, plataforma: str) -> dict[int, str]:
        """Nome em inglês de cada troféu: só para a IA achar o troféu nos guias em inglês. Nunca vai para a tela."""

        def buscar() -> dict[str, str]:
            self._contar_catalogo("nomes em inglês")
            resposta = self._cliente().authenticator.get(
                url=f"https://m.np.playstation.com/api/trophy/v1/npCommunicationIds/{jogo_id}/trophyGroups/all/trophies",
                headers={"Accept-Language": "en-US,en;q=0.9"},
                params={"npServiceName": "trophy2" if plataforma in ("PS5", "PSPC") else "trophy", "limit": 500},
            )
            return {str(t["trophyId"]): t.get("trophyName") or "" for t in resposta.json().get("trophies") or []}

        try:
            dados = await run_in_threadpool(cache.obter, f"ingles:{jogo_id}:{plataforma}", CACHE_CATALOGO, buscar)
        except Exception as erro:  # é só uma ajuda à pesquisa: sem ela, a IA segue com os nomes em português
            _log.warning("PSN: sem nomes em inglês de %s: %s", jogo_id, type(erro).__name__)
            return {}
        return {int(i): n for i, n in dados.items() if n}

    async def buscar(self, termo: str) -> list[dict[str, Any]]:
        from psnawp_api.models.search import SearchDomain

        def buscar() -> list[dict[str, Any]]:
            self._contar_catalogo("busca")
            try:
                itens = list(self._cliente().search(termo, SearchDomain.FULL_GAMES, limit=24))
            except (CotaPSNEsgotada, PSNIndisponivel, JogadorNaoEncontrado, JogoNaoEncontrado):
                raise
            except Exception as erro:
                raise self._falha("busca de jogos", erro) from erro
            resultados = []
            for item in itens:
                resultado = item.get("result") or {}
                produto = resultado.get("defaultProduct") or resultado
                titulo_id = titulo_do_produto(produto.get("id")) or titulo_do_produto(resultado.get("id"))
                plataformas = [p for p in (resultado.get("platforms") or []) if p in ("PS5", "PS4")]
                if not titulo_id or not plataformas:
                    continue  # sem ID de título (ex.: pacote) ou fora do PS4/PS5: não dá para ver troféus
                imagens = escolher_imagens(resultado.get("media") or produto.get("media") or [])
                resultados.append(
                    {
                        "titulo_id": titulo_id,
                        "nome": resultado.get("name") or produto.get("name") or "",
                        "capa": imagens["capa"],
                        "fundo": imagens["fundo"],
                        "plataformas": plataformas,
                        "plataforma": plataforma_do_titulo(titulo_id, plataformas),
                    }
                )
            vistos: set[str] = set()
            return [r for r in resultados if not (r["titulo_id"] in vistos or vistos.add(r["titulo_id"]))]

        chave = normalizar_nome(termo) or " ".join(termo.lower().split())
        return await run_in_threadpool(cache.obter, f"busca:{chave}", CACHE_CATALOGO, buscar)

    async def detalhes(self, titulo_id: str) -> dict[str, Any]:
        """Nome, gêneros e imagens oficiais (capa, fundo, logo) de um jogo da PS Store."""
        from psnawp_api.models.game_title import GameTitle
        from psnawp_api.models.trophies import PlatformType

        def buscar() -> dict[str, Any]:
            self._contar_catalogo("detalhes")
            plataforma = PlatformType(plataforma_do_titulo(titulo_id))
            try:
                titulo = GameTitle.with_np_communication_id(
                    self._cliente().authenticator, id_na_psn(titulo_id), plataforma, np_communication_id=""
                )
                dados = titulo.get_details(country="BR", language="pt-BR")
            except (CotaPSNEsgotada, PSNIndisponivel, JogadorNaoEncontrado, JogoNaoEncontrado):
                raise
            except Exception as erro:
                if "NotFound" in type(erro).__name__:
                    return {"nome": None, "generos": [], "capa": None, "fundo": None, "logo": None}
                raise self._falha("detalhes do jogo", erro) from erro
            nome = next((d.get("name") for d in dados if isinstance(d, dict) and d.get("name")), None)
            return {"nome": nome, "generos": generos_dos_detalhes(dados), **escolher_imagens(dados)}

        return await run_in_threadpool(cache.obter, f"detalhes2:{titulo_id}", CACHE_CATALOGO, buscar)

    def _biblioteca_de_referencia(self) -> list[dict[str, Any]]:
        """Nome, ID de troféus e plataformas dos jogos da conta de referência (guardado por 7 dias)."""
        from psnawp_api.models.listing import PaginationArguments
        from psnawp_api.models.trophies.trophy_titles import TrophyTitleIterator

        def buscar() -> list[dict[str, Any]]:
            titulos = TrophyTitleIterator.from_endpoint(
                authenticator=self._cliente().authenticator,
                pagination_args=PaginationArguments(total_limit=8000, offset=0, page_size=800),
                account_id=CONTAS_PARA_TITULOS[0],
                title_ids=None,
            )
            return [
                {"id": t.np_communication_id, "nome": normalizar_nome(t.title_name or ""), "em": [p.value for p in t.title_platform]}
                for t in titulos
            ]

        return cache.obter("referencia2:jogos", CACHE_CATALOGO, buscar)

    def _trofeus_pelo_nome(self, nome: str | None, plataforma: str) -> dict[str, Any] | None:
        """Outra região tem outro ID de loja, mas o mesmo nome: procura o nome exato na conta de referência."""
        from psnawp_api.models.game_title import GameTitle
        from psnawp_api.models.trophies import PlatformType

        alvo = normalizar_nome(nome or "")
        if len(alvo) < 3:
            return None
        iguais = [j for j in self._biblioteca_de_referencia() if j["nome"] == alvo and {"PS4", "PS5"} & set(j["em"])]
        iguais.sort(key=lambda j: plataforma not in j["em"])
        if not iguais:
            return None
        em = plataforma if plataforma in iguais[0]["em"] else next(p for p in iguais[0]["em"] if p in ("PS4", "PS5"))
        titulo = GameTitle.with_np_communication_id(
            self._cliente().authenticator, "", PlatformType(em), np_communication_id=iguais[0]["id"]
        )
        lista = list(titulo.trophies(trophy_group_id="all"))
        return {"jogo_id": iguais[0]["id"], "trofeus": [_trofeu(t) for t in lista], "por_nome": True}

    async def trofeus_do_titulo(self, titulo_id: str, plataforma: str, nome: str | None = None) -> dict[str, Any]:
        """Lista de troféus de qualquer jogo (mesmo fora da biblioteca do jogador)."""
        from psnawp_api.models.trophies import PlatformType

        def buscar() -> dict[str, Any]:
            self._contar_catalogo("troféus do jogo")
            # A PSN só converte o ID da loja no ID dos troféus por meio de uma conta que jogou o jogo:
            # tenta a conta padrão da PSNAWP (muitos jogos) e depois a conta do servidor.
            for conta in CONTAS_PARA_TITULOS:
                try:
                    titulo = self._cliente().game_title(id_na_psn(titulo_id), PlatformType(plataforma), account_id=conta)
                    lista = list(titulo.trophies(trophy_group_id="all"))
                except (CotaPSNEsgotada, PSNIndisponivel):
                    raise
                except Exception as erro:
                    if "NotFound" in type(erro).__name__:
                        continue
                    raise self._falha("troféus do jogo", erro) from erro
                return {"jogo_id": titulo.np_communication_id, "trofeus": [_trofeu(t) for t in lista]}
            try:
                achado = self._trofeus_pelo_nome(nome, plataforma)
            except (CotaPSNEsgotada, PSNIndisponivel):
                raise
            except Exception as erro:
                raise self._falha("troféus pelo nome", erro) from erro
            if achado is None:
                _log.warning("PSN: sem lista de troféus para %s (%s)", titulo_id, plataforma)
                raise JogoNaoEncontrado(titulo_id)
            return achado

        # "Não encontrado" fica guardado por 1 dia (não por 7), para não perguntar de novo à PSN toda hora.
        negativo = f"titulo-sem2:{titulo_id}:{plataforma}"
        if await run_in_threadpool(cache.ler, negativo):
            raise JogoNaoEncontrado(titulo_id)
        try:
            return await run_in_threadpool(cache.obter, f"titulo3:{titulo_id}:{plataforma}", CACHE_CATALOGO, buscar)
        except JogoNaoEncontrado:
            await run_in_threadpool(cache.obter, negativo, CACHE_TITULO_SEM_TROFEUS, lambda: True)
            raise


def _com_estatisticas(jogos: list[Jogo], estatisticas: list[dict[str, Any]]) -> list[Jogo]:
    """Junta capa, ID do título e horas (lista de jogados) aos jogos com troféus, pelo nome."""
    # Só nome exato (normalizado) e com 3+ caracteres: um nome vazio ou parecido ligaria jogos diferentes
    # (ex.: "God of War" e "God of War Ragnarök"), e esse vínculo vira metadado e roteiro de todo mundo.
    por_nome: dict[str, list[dict[str, Any]]] = {}
    for e in estatisticas:
        chave = normalizar_nome(e.get("nome") or "")
        if len(chave) >= 3:
            por_nome.setdefault(chave, []).append(e)
    for jogo in jogos:
        candidatos = por_nome.get(normalizar_nome(jogo.nome), [])
        prefixo = "CUSA" if jogo.plataforma == "PS4" else "PPSA"
        estat = next((e for e in candidatos if (e.get("titulo_id") or "").startswith(prefixo)), None)
        if estat is None and len(candidatos) == 1:
            estat = candidatos[0]
        if estat:
            jogo.titulo_id = (estat.get("titulo_id") or "").split("_")[0] or None  # curto, como na busca
            jogo.capa = estat.get("imagem")
            jogo.horas = estat.get("horas")
    return jogos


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
                titulo_id="PPSA99999",
                horas=52,
            ),
            Jogo(
                id="NPWR99998_00",
                nome="Órbita 7",
                plataforma="PS5",
                progresso=10,
                conquistados=ContagemTrofeus(bronze=5),
                total=ContagemTrofeus(bronze=38, prata=8, ouro=4, platina=1),
                horas=12,
            ),
            Jogo(
                id="NPWR99997_00",
                nome="Cidade Submersa",
                plataforma="PS4",
                progresso=100,
                conquistados=ContagemTrofeus(bronze=30, prata=6, ouro=2, platina=1),
                total=ContagemTrofeus(bronze=30, prata=6, ouro=2, platina=1),
                atualizado_em=datetime(2026, 9, 2, tzinfo=UTC),
                titulo_id="CUSA99997",
                horas=41,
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

    async def estatisticas(self, online_id: str) -> list[dict[str, Any]]:
        return [
            {"titulo_id": "PPSA99999", "nome": "Lâmina do Norte", "imagem": "https://image.api.playstation.com/demo/lamina-capa.png", "horas": 52, "ultima_vez": None},
            {"titulo_id": "CUSA99997", "nome": "Cidade Submersa", "imagem": None, "horas": 41, "ultima_vez": None},
        ]

    async def avatar(self, online_id: str) -> str | None:
        return "https://image.api.playstation.com/demo/avatar.png"

    async def nivel_psn(self, online_id: str) -> dict[str, Any] | None:
        return {"nivel": 312, "progresso": 46, "tier": 4, "trofeus": {"bronze": 610, "prata": 160, "ouro": 42, "platina": 1}}

    async def nomes_em_ingles(self, jogo_id: str, plataforma: str) -> dict[int, str]:
        return {}

    async def buscar(self, termo: str) -> list[dict[str, Any]]:
        catalogo = [
            {"titulo_id": "PPSA99999", "nome": "Lâmina do Norte", "plataformas": ["PS5"]},
            {"titulo_id": "PPSA99990", "nome": "Lâmina do Norte II", "plataformas": ["PS5"]},
            {"titulo_id": "CUSA99997", "nome": "Cidade Submersa", "plataformas": ["PS4", "PS5"]},
            {"titulo_id": "PPSA99996", "nome": "Maré Alta", "plataformas": ["PS5"]},
        ]
        alvo = normalizar_nome(termo)
        return [
            {**c, "capa": None, "fundo": None, "plataforma": plataforma_do_titulo(c["titulo_id"], c["plataformas"])}
            for c in catalogo
            if alvo in normalizar_nome(c["nome"])
        ]

    async def detalhes(self, titulo_id: str) -> dict[str, Any]:
        nomes = {"PPSA99999": "Lâmina do Norte", "CUSA99997": "Cidade Submersa", "PPSA99990": "Lâmina do Norte II"}
        generos = {"PPSA99999": ["ACTION", "ROLE_PLAYING_GAMES"], "CUSA99997": ["ADVENTURE"]}
        return {"nome": nomes.get(titulo_id), "generos": generos.get(titulo_id, []), "capa": None, "fundo": None, "logo": None}

    async def trofeus_do_titulo(self, titulo_id: str, plataforma: str, nome: str | None = None) -> dict[str, Any]:
        if titulo_id not in ("PPSA99999", "PPSA99990", "CUSA99997", "PPSA99996"):
            raise JogoNaoEncontrado(titulo_id)
        ids = {"PPSA99999": self.JOGO_ID, "CUSA99997": "NPWR99997_00", "PPSA99990": "NPWR99990_00", "PPSA99996": "NPWR99996_00"}
        trofeus = await self.trofeus("", ids[titulo_id], plataforma)
        return {"jogo_id": ids[titulo_id], "trofeus": [{**t.model_dump(mode="json"), "conquistado": False} for t in trofeus]}


def criar_provedor(npsso: str | None, cache_segundos: int) -> ProvedorPSN:
    if npsso:
        return ProvedorPSNAWP(npsso, cache_segundos)
    return ProvedorDemo()
