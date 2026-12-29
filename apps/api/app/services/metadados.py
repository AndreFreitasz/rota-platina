"""Metadados por jogo (imagens, gêneros e tema) guardados no banco, e o resumo de progresso do jogador."""

from __future__ import annotations

import json
import logging
import re
import time
from datetime import datetime, timedelta

from fastapi.concurrency import run_in_threadpool
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.db import JogoMeta, GuiaTrofeuSalvo, RoteiroSalvo, agora
from app.schemas import ContagemTrofeus, GuiaTrofeu, HorasJogo, Jogo, MetaJogo, Moldura, QuaseLa, Resumo, Roteiro
from app.services.psn import ProvedorPSN, PSNIndisponivel
from app.services.tema import baixar_imagem, cores_da_imagem, reduzir_imagem_url, tema_dos_generos

_log = logging.getLogger("rota.meta")


def _por_jogo(db: Session, jogo_id: str) -> JogoMeta | None:
    return db.scalars(select(JogoMeta).where(JogoMeta.jogo_id == jogo_id)).first()


def _por_titulo(db: Session, titulo_id: str) -> JogoMeta | None:
    return db.scalars(select(JogoMeta).where(JogoMeta.titulo_id == titulo_id)).first()


def _buscar(db: Session, jogo_id: str | None, titulo_id: str | None) -> JogoMeta | None:
    """O jogo_id (lista de troféus) manda. Pelo titulo_id só vale um registro sem jogo ou do mesmo jogo."""
    if jogo_id:
        meta = _por_jogo(db, jogo_id)
        if meta is not None:
            return meta
    if titulo_id:
        meta = _por_titulo(db, titulo_id)
        if meta is not None and (not jogo_id or meta.jogo_id in (None, jogo_id)):
            return meta
    return None


def para_schema(meta: JogoMeta) -> MetaJogo:
    dados = MetaJogo(
        jogo_id=meta.jogo_id,
        titulo_id=meta.titulo_id,
        nome=meta.nome,
        plataforma=meta.plataforma,
        capa=meta.capa_url,
        fundo=meta.fundo_url,
        logo=meta.logo_url,
        tema=meta.tema or "padrao",
        generos=[g for g in (meta.generos or "").split(",") if g],
    )
    if meta.cor_base:
        dados.cor_base = meta.cor_base
    if meta.cor_destaque:
        dados.cor_destaque = meta.cor_destaque
    return dados


async def garantir_meta(
    db: Session,
    psn: ProvedorPSN,
    *,
    nome: str,
    jogo_id: str | None = None,
    titulo_id: str | None = None,
    plataforma: str | None = None,
    capa: str | None = None,
    fundo: str | None = None,
    detalhar: bool = True,
    vinculo_da_psn: bool = False,
) -> JogoMeta:
    """Acha ou cria os metadados do jogo; se pedido, completa com detalhes da PS Store e as cores da capa.

    vinculo_da_psn: o par jogo_id/titulo_id veio da própria PSN (troféus do título), não da junção por nome.
    Só nesse caso um vínculo antigo do mesmo título com outro jogo é desfeito."""
    meta = _buscar(db, jogo_id, titulo_id)
    titulo_livre = titulo_id
    if titulo_id:
        dono = _por_titulo(db, titulo_id)
        if dono is not None and dono is not meta:
            if vinculo_da_psn and dono.jogo_id and dono.jogo_id != jogo_id:
                dono.titulo_id = None  # o vínculo antigo era da junção por nome e estava errado
                db.flush()
            else:
                titulo_livre = None  # o título já é de outro jogo: não liga os dois
    if meta is None:
        meta = JogoMeta(jogo_id=jogo_id, titulo_id=titulo_livre, nome=nome[:200], plataforma=plataforma)
        db.add(meta)
        try:
            db.commit()
        except IntegrityError:  # outra instância criou ao mesmo tempo
            db.rollback()
            meta = _buscar(db, jogo_id, titulo_id)
            if meta is None:
                raise
    alterou = False
    for campo, valor in (("jogo_id", jogo_id), ("titulo_id", titulo_livre), ("plataforma", plataforma)):
        if valor and not getattr(meta, campo):
            setattr(meta, campo, valor)
            alterou = True
    if capa and not meta.capa_url:
        meta.capa_url, alterou = capa, True
    if fundo and not meta.fundo_url:
        meta.fundo_url, alterou = fundo, True

    if detalhar and meta.detalhes_em is None and meta.titulo_id:
        try:
            detalhes = await psn.detalhes(meta.titulo_id)
        except PSNIndisponivel:
            detalhes = None
        if detalhes is not None:
            meta.capa_url = detalhes.get("capa") or meta.capa_url
            meta.fundo_url = detalhes.get("fundo") or meta.fundo_url
            meta.logo_url = detalhes.get("logo") or meta.logo_url
            generos = detalhes.get("generos") or []
            meta.generos = ",".join(generos)[:300]
            meta.tema = tema_dos_generos(generos)
            meta.detalhes_em = agora()
            alterou = True

    if detalhar and not meta.cor_base and meta.capa_url:
        conteudo = await run_in_threadpool(baixar_imagem, reduzir_imagem_url(meta.capa_url, 256) or meta.capa_url)
        if conteudo:
            try:
                cores = await run_in_threadpool(cores_da_imagem, conteudo)
                meta.cor_base, meta.cor_destaque = cores["base"], cores["destaque"]
                alterou = True
            except Exception as erro:  # imagem corrompida ou formato estranho: fica o tema padrão
                _log.warning("não extraiu cores de %s: %s", meta.titulo_id or meta.jogo_id, type(erro).__name__)

    if alterou:
        try:
            db.commit()
        except IntegrityError:
            db.rollback()
    return meta


async def enriquecer_com_prazo(db: Session, psn: ProvedorPSN, jogos: list[Jogo], segundos: float = 18) -> bool:
    """Completa os metadados de vários jogos até o prazo. Devolve True se todos ficaram completos."""
    inicio = time.monotonic()
    completo = True
    for jogo in jogos:
        meta = _buscar(db, jogo.id, jogo.titulo_id)
        pronto = meta is not None and (meta.detalhes_em is not None or not meta.titulo_id) and (
            meta.cor_base or not meta.capa_url
        )
        if pronto:
            continue
        if time.monotonic() - inicio > segundos:
            completo = False
            continue
        await garantir_meta(
            db, psn, nome=jogo.nome, jogo_id=jogo.id, titulo_id=jogo.titulo_id, plataforma=jogo.plataforma, capa=jogo.capa
        )
    return completo


def aplicar_meta(db: Session, jogos: list[Jogo]) -> list[Jogo]:
    """Põe tema, cores e fundo já conhecidos nos jogos (sem chamar a PSN)."""
    ids = [j.id for j in jogos if j.id]
    if not ids:
        return jogos
    metas = {m.jogo_id: m for m in db.scalars(select(JogoMeta).where(JogoMeta.jogo_id.in_(ids)))}
    for jogo in jogos:
        meta = metas.get(jogo.id)
        if meta is None:
            continue
        jogo.capa = jogo.capa or meta.capa_url
        jogo.fundo = meta.fundo_url
        jogo.tema = meta.tema or "padrao"
        jogo.cor_base = meta.cor_base
        jogo.cor_destaque = meta.cor_destaque
        jogo.titulo_id = jogo.titulo_id or meta.titulo_id
    return jogos


# ---------- Roteiro guardado ----------


# Sobe quando o jeito de gerar o roteiro muda: os guardados com versão antiga são gerados de novo.
# 4: nomes oficiais em pt-BR, "o que saber antes", categorias e etapas mais completas.
# 3: troféus com "como conquistar", etapas com horas e onde, dicas, fontes e vídeos da pesquisa na web.
VERSAO_ROTEIRO = 4
VERSAO_GUIA_TROFEU = 2


def _limpo(texto: str | None, limite: int, paragrafos: bool = False) -> str | None:
    """Texto do roteiro sem citações nem endereços (links só passam pelo filtro de fontes), com tamanho máximo."""
    from app.services.links import limpar_texto

    return limpar_texto(texto, limite, paragrafos=paragrafos)


def sanear_roteiro(roteiro: Roteiro) -> Roteiro:
    """Limpa o texto de um roteiro (vale também para os já salvos)."""
    r = roteiro.resumo
    r.tempo_estimado = _limpo(r.tempo_estimado, 40)
    r.dicas = [d for d in (_limpo(d, 160) for d in r.dicas[:5]) if d]
    roteiro.saber = [s for s in roteiro.saber[:6] if s.texto.strip()]
    for s in roteiro.saber:
        s.titulo = _limpo(s.titulo, 80) or "Bom saber"
        s.texto = _limpo(s.texto, 1400, paragrafos=True) or ""
    roteiro.etapas = roteiro.etapas[:8]
    for etapa in roteiro.etapas:
        etapa.titulo = _limpo(etapa.titulo, 80) or "Etapa"
        etapa.descricao = _limpo(etapa.descricao, 1400, paragrafos=True) or ""
        etapa.horas = _limpo(etapa.horas, 40)
        etapa.onde = _limpo(etapa.onde, 80)
        for t in etapa.trofeus:
            t.como = _limpo(t.como, 300) or ""
    return roteiro


def completar_roteiro(roteiro: Roteiro, trofeus: list) -> None:
    """Saneia o texto, tira troféus que a IA inventou ou repetiu e põe numa etapa final os que ela esqueceu.
    O roteiro é compartilhado: nada de link no texto e tudo com tamanho máximo (vide injeção vinda da web)."""
    from app.schemas import Etapa, TrofeuNaEtapa

    sanear_roteiro(roteiro)
    por_id = {t.id: t for t in trofeus}
    vistos: set[int] = set()
    for etapa in roteiro.etapas:
        etapa.trofeus = [t for t in etapa.trofeus if t.id in por_id and not (t.id in vistos or vistos.add(t.id))]
    roteiro.etapas = [e for e in roteiro.etapas if e.trofeus]
    faltando = [t for t in trofeus if t.id not in vistos]
    if faltando:
        roteiro.etapas.append(
            Etapa(
                numero=len(roteiro.etapas) + 1,
                titulo="Outros troféus",
                descricao="Troféus que o roteiro não encaixou nas etapas acima.",
                trofeus=[TrofeuNaEtapa(id=t.id, como=t.descricao or "", perdivel=bool(getattr(t, "perdivel", False))) for t in faltando],
            )
        )
    for i, etapa in enumerate(roteiro.etapas, start=1):
        etapa.numero = i


def sanear_guia_trofeu(g: GuiaTrofeu, ids: set[int]) -> GuiaTrofeu:
    """Mesma regra do roteiro: a página é compartilhada, então nada de link no texto e tudo com tamanho máximo."""
    from app.services.links import limpar_passo

    g.resumo = _limpo(g.resumo, 400) or ""
    g.quando, g.tempo = _limpo(g.quando, 160), _limpo(g.tempo, 60)
    g.texto = _limpo(g.texto, 5000, paragrafos=True) or ""
    g.passos = [p for p in (limpar_passo(p, 500) for p in g.passos[:12]) if p]
    g.listas = g.listas[:4]
    for lista in g.listas:
        lista.titulo = _limpo(lista.titulo, 100) or "Lista"
        lista.contagem = _limpo(lista.contagem, 40)
        lista.itens = lista.itens[:40]
        for item in lista.itens:
            item.nome = _limpo(item.nome, 120) or ""
            item.onde, item.nota = _limpo(item.onde, 240), _limpo(item.nota, 240)
        lista.itens = [i for i in lista.itens if i.nome]
    g.listas = [lista for lista in g.listas if lista.itens]
    g.dicas = [d for d in (_limpo(d, 300) for d in g.dicas[:5]) if d]
    g.avisos = [a for a in (_limpo(a, 300) for a in g.avisos[:4]) if a]
    g.relacionados = [i for i in dict.fromkeys(g.relacionados) if i in ids and i != g.id][:5]
    return g


def guias_de_trofeus(db: Session, jogo_id: str) -> dict[int, GuiaTrofeu]:
    """Páginas já escritas e ainda válidas (30 dias; 1 dia se saiu sem pesquisa)."""
    guias: dict[int, GuiaTrofeu] = {}
    for linha in db.scalars(select(GuiaTrofeuSalvo).where(GuiaTrofeuSalvo.jogo_id == jogo_id)):
        try:
            dados = json.loads(linha.dados)
            if dados.get("versao") != VERSAO_GUIA_TROFEU:
                continue
            guia = GuiaTrofeu.model_validate(dados["guia"])
            validade = VALIDADE_ROTEIRO if guia.pesquisado else VALIDADE_ROTEIRO_SEM_PESQUISA
            if agora() - datetime.fromisoformat(dados["gerado_em"]) <= validade:
                guias[linha.trofeu_id] = guia
        except Exception:
            continue
    return guias


def salvar_guias_de_trofeus(db: Session, jogo_id: str, guias: list[GuiaTrofeu]) -> None:
    for guia in guias:
        dados = {"versao": VERSAO_GUIA_TROFEU, "gerado_em": agora().isoformat(), "guia": guia.model_dump(mode="json")}
        db.merge(GuiaTrofeuSalvo(jogo_id=jogo_id, trofeu_id=guia.id, dados=json.dumps(dados, ensure_ascii=False), criado_em=agora()))
    try:
        db.commit()
    except IntegrityError:
        db.rollback()


# Um roteiro pesquisado vale 30 dias; sem pesquisa (a OpenAI recusou a busca), 1 dia.
VALIDADE_ROTEIRO = timedelta(days=30)
VALIDADE_ROTEIRO_SEM_PESQUISA = timedelta(days=1)


def roteiro_salvo(db: Session, jogo_id: str) -> Roteiro | None:
    linha = db.get(RoteiroSalvo, jogo_id)
    if linha is None:
        return None
    try:
        dados = json.loads(linha.dados)
        if not isinstance(dados, dict) or dados.get("versao") != VERSAO_ROTEIRO:
            return None
        return sanear_roteiro(Roteiro.model_validate(dados["roteiro"]))
    except Exception:
        return None


def roteiro_vencido(db: Session, jogo_id: str) -> bool:
    """Passou da validade? Quem pode usar a IA ganha um roteiro novo; os outros seguem vendo o salvo."""
    linha = db.get(RoteiroSalvo, jogo_id)
    if linha is None:
        return True
    try:
        dados = json.loads(linha.dados)
        gerado = datetime.fromisoformat(dados["gerado_em"])
        validade = VALIDADE_ROTEIRO if dados.get("pesquisado") else VALIDADE_ROTEIRO_SEM_PESQUISA
    except Exception:
        return True
    return agora() - gerado > validade


def salvar_roteiro(db: Session, jogo_id: str, roteiro: Roteiro) -> None:
    linha = db.get(RoteiroSalvo, jogo_id)
    # Procedência junto: quando, se pesquisou e as fontes (para auditar e apagar se preciso).
    dados = json.dumps(
        {
            "versao": VERSAO_ROTEIRO,
            "gerado_em": agora().isoformat(),
            "pesquisado": roteiro.pesquisado,
            "fontes": [f.url for f in roteiro.fontes],
            "roteiro": roteiro.model_dump(mode="json"),
        },
        ensure_ascii=False,
    )
    if linha is None:
        db.add(RoteiroSalvo(jogo_id=jogo_id, dados=dados))
    else:
        linha.dados, linha.criado_em = dados, agora()
    try:
        db.commit()
    except IntegrityError:
        db.rollback()


# ---------- Resumo de progresso (nível da rota) ----------

XP_POR_NIVEL = {"bronze": 15, "prata": 30, "ouro": 90, "platina": 300}
MARCOS_PLATINA = [1, 10, 25, 50, 100, 250, 500]


def faixa_do_nivel(nivel: int) -> str:
    # Da pedra bruta ao diamante, como na marca.
    if nivel < 10:
        return "Pedra bruta"
    if nivel < 25:
        return "Lapidada"
    if nivel < 50:
        return "Facetada"
    return "Diamante"


# Molduras da foto do perfil: desbloqueiam com a rota (nível, troféus e platinas).
MOLDURAS = [
    ("pedra", "Pedra bruta", "Sempre disponível", lambda r: True),
    ("bronze", "Bronze", "100 troféus", lambda r: r.trofeus >= 100),
    ("prata", "Lapidada", "Nível 10", lambda r: r.nivel >= 10),
    ("ouro", "Facetada", "Nível 25", lambda r: r.nivel >= 25),
    ("platina", "Platina", "10 platinas", lambda r: r.platinas >= 10),
    ("diamante", "Diamante", "Nível 50", lambda r: r.nivel >= 50),
    ("lenda", "Lenda", "50 platinas", lambda r: r.platinas >= 50),
]
IDS_MOLDURAS = {m[0] for m in MOLDURAS}


def moldura_liberada(resumo: Resumo, moldura: str) -> bool:
    return any(m[0] == moldura and m[3](resumo) for m in MOLDURAS)


def montar_resumo(jogos: list[Jogo]) -> Resumo:
    xp = 0
    trofeus = 0
    for j in jogos:
        c = j.conquistados
        xp += (
            c.bronze * XP_POR_NIVEL["bronze"]
            + c.prata * XP_POR_NIVEL["prata"]
            + c.ouro * XP_POR_NIVEL["ouro"]
            + c.platina * XP_POR_NIVEL["platina"]
        )
        trofeus += c.bronze + c.prata + c.ouro + c.platina
    nivel = int((xp / 60) ** 0.5) + 1
    platinas = sum(j.conquistados.platina for j in jogos)

    candidatos = [j for j in jogos if j.total.platina > 0 and j.conquistados.platina == 0 and j.progresso > 0]

    def faltam(j: Jogo) -> int:
        t, c = j.total, j.conquistados
        return max((t.bronze + t.prata + t.ouro) - (c.bronze + c.prata + c.ouro), 0)

    # Menos troféus faltando primeiro (é o que motiva); no empate, o de maior porcentagem.
    candidatos.sort(key=lambda j: (faltam(j), -j.progresso))
    quase_la = [
        QuaseLa(jogo_id=j.id, nome=j.nome, capa=j.capa, progresso=j.progresso, faltam=faltam(j)) for j in candidatos[:3]
    ]

    proximo = next((m for m in MARCOS_PLATINA if m > platinas), None)
    horas = [j.horas for j in jogos if j.horas is not None]
    contagem = ContagemTrofeus(
        bronze=sum(j.conquistados.bronze for j in jogos),
        prata=sum(j.conquistados.prata for j in jogos),
        ouro=sum(j.conquistados.ouro for j in jogos),
        platina=platinas,
    )
    mais_jogados = sorted((j for j in jogos if (j.horas or 0) >= 1), key=lambda j: j.horas or 0, reverse=True)[:10]
    resumo = Resumo(
        xp=xp,
        nivel=nivel,
        faixa=faixa_do_nivel(nivel),
        xp_nivel=60 * (nivel - 1) ** 2,
        xp_proximo=60 * nivel**2,
        platinas=platinas,
        jogos=len(jogos),
        trofeus=trofeus,
        horas=round(sum(horas), 1) if horas else None,
        quase_la=quase_la,
        proxima_conquista={"titulo": f"{proximo} platinas" if proximo and proximo > 1 else "Primeira platina", "meta": proximo, "atual": platinas}
        if proximo
        else None,
        contagem=contagem,
        horas_por_jogo=[
            HorasJogo(
                jogo_id=j.id,
                nome=j.nome,
                horas=round(j.horas or 0, 1),
                capa=j.capa,
                platinado=j.conquistados.platina > 0,
                progresso=j.progresso,
            )
            for j in mais_jogados
        ],
        media_conclusao=round(sum(j.progresso for j in jogos) / len(jogos)) if jogos else 0,
        jogos_completos=sum(1 for j in jogos if j.progresso >= 100),
    )
    resumo.molduras = [Moldura(id=i, nome=n, requisito=req, desbloqueada=f(resumo)) for i, n, req, f in MOLDURAS]
    return resumo
