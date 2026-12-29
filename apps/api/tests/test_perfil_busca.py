"""Perfil (foto, fundo e bio), busca na loja, jogo pelo ID da loja e o teto de chamadas à PSN.

Tudo com o provedor de demonstração da PSN (contando chamadas) e sem IA de verdade.
"""

import time
import uuid
from types import SimpleNamespace

import pytest

from app import main
from app.schemas import ContagemTrofeus, Jogo
from app.services import cache
from app.services import metadados
from app.services.metadados import faixa_do_nivel, montar_resumo
from app.services.psn import ProvedorDemo

# A galeria da conta: o avatar da PSN e as artes dos jogos dela (servidas pelo provedor falso abaixo).
AVATAR = "https://image.api.playstation.com/vulcan/ap/rnd/avatar.png"
FUNDO = "https://image.api.playstation.com/vulcan/ap/rnd/fundo-cidade.jpg"
CAPA = "https://image.api.playstation.com/vulcan/ap/rnd/capa-lamina.png"
# Da PlayStation, mas fora da galeria desta conta.
FORA_DA_GALERIA = "https://psnobj.prod.dl.playstation.net/psnobj/NPWR99999_00/trofeu.png"


class PSNContada(ProvedorDemo):
    """Provedor de demonstração que conta as chamadas, para provar quando a PSN não é chamada."""

    def __init__(self):
        self.chamadas: list[tuple[str, tuple]] = []

    async def avatar(self, online_id):
        return AVATAR

    async def jogos(self, online_id):
        jogos = await super().jogos(online_id)
        jogos[0].capa, jogos[2].capa = CAPA, FUNDO
        return jogos

    async def buscar(self, termo):
        self.chamadas.append(("buscar", (termo,)))
        return await super().buscar(termo)

    async def trofeus_do_titulo(self, titulo_id, plataforma, nome=None):
        self.chamadas.append(("trofeus_do_titulo", (titulo_id, plataforma)))
        return await super().trofeus_do_titulo(titulo_id, plataforma)


@pytest.fixture
def psn():
    falsa = PSNContada()
    main.app.dependency_overrides[main.provedor] = lambda: falsa
    return falsa


def _eu(cliente, cabecalhos):
    return cliente.get("/eu", headers=cabecalhos).json()


# ---------- PUT /eu/perfil ----------


@pytest.mark.parametrize(
    "url",
    [
        "http://image.api.playstation.com/vulcan/ap/rnd/avatar.png",
        "https://exemplo.com/avatar.png",
        "javascript:alert(1)",
        "data:image/png;base64,iVBORw0KGgo=",
        "https://playstation.net.exemplo.com/a.png",
        "https://image.api.playstation.com.exemplo.com/a.png",
        "https://usuario@image.api.playstation.com/a.png",
        "https://image.api.playstation.com:8443/a.png",
        "//image.api.playstation.com/a.png",
        "image.api.playstation.com/a.png",
        "https://playstation.net/a.png",
        "   ",
    ],
)
@pytest.mark.parametrize("campo", ["avatar_url", "fundo_url"])
def test_perfil_recusa_imagem_que_nao_e_da_playstation(cliente, conta_com_psn, campo, url):
    cabecalhos, _, _ = conta_com_psn
    r = cliente.put("/eu/perfil", json={campo: url}, headers=cabecalhos)
    assert r.status_code == 422, r.text
    assert _eu(cliente, cabecalhos)[campo] is None


def test_perfil_recusa_com_mensagem_em_portugues(cliente, conta_com_psn):
    cabecalhos, _, _ = conta_com_psn
    r = cliente.put("/eu/perfil", json={"avatar_url": "https://exemplo.com/a.png"}, headers=cabecalhos)
    assert r.json()["detail"] == "Escolha uma imagem da galeria do Rota Platina."


def test_perfil_recusa_url_longa_demais(cliente, conta_com_psn):
    cabecalhos, _, _ = conta_com_psn
    longa = "https://image.api.playstation.com/vulcan/" + "a" * 500 + ".png"
    assert cliente.put("/eu/perfil", json={"fundo_url": longa}, headers=cabecalhos).status_code == 422


def test_perfil_aceita_imagens_da_galeria_da_conta(cliente, conta_com_psn, psn):
    cabecalhos, _, _ = conta_com_psn
    r = cliente.put("/eu/perfil", json={"avatar_url": AVATAR, "fundo_url": FUNDO}, headers=cabecalhos)
    assert r.status_code == 200, r.text
    assert (r.json()["avatar_url"], r.json()["fundo_url"]) == (AVATAR, FUNDO)
    # A capa de um jogo da biblioteca também serve de foto.
    assert cliente.put("/eu/perfil", json={"avatar_url": CAPA}, headers=cabecalhos).status_code == 200


def test_perfil_recusa_imagem_da_playstation_fora_da_galeria(cliente, conta_com_psn, psn):
    cabecalhos, _, _ = conta_com_psn
    for campo in ("avatar_url", "fundo_url"):
        r = cliente.put("/eu/perfil", json={campo: FORA_DA_GALERIA}, headers=cabecalhos)
        assert r.status_code == 422, r.text
        assert _eu(cliente, cabecalhos)[campo] is None


def test_perfil_recusado_nao_salva_nada_pela_metade(cliente, conta_com_psn, psn):
    cabecalhos, _, _ = conta_com_psn
    r = cliente.put(
        "/eu/perfil", json={"avatar_url": AVATAR, "fundo_url": "https://exemplo.com/f.jpg", "bio": "Nova"}, headers=cabecalhos
    )
    assert r.status_code == 422
    eu = _eu(cliente, cabecalhos)
    assert (eu["avatar_url"], eu["fundo_url"], eu["bio"]) == (None, None, None)


def test_perfil_null_limpa_e_campo_omitido_nao_muda(cliente, conta_com_psn, psn):
    cabecalhos, _, _ = conta_com_psn
    cheio = {"avatar_url": AVATAR, "fundo_url": FUNDO, "bio": "Caçador de platinas"}
    assert cliente.put("/eu/perfil", json=cheio, headers=cabecalhos).status_code == 200

    # Pedido vazio: nada muda.
    assert cliente.put("/eu/perfil", json={}, headers=cabecalhos).json() | {} == _eu(cliente, cabecalhos)
    assert {k: _eu(cliente, cabecalhos)[k] for k in cheio} == cheio

    # null no fundo: só o fundo some.
    r = cliente.put("/eu/perfil", json={"fundo_url": None}, headers=cabecalhos).json()
    assert (r["avatar_url"], r["fundo_url"], r["bio"]) == (AVATAR, None, "Caçador de platinas")

    # null na bio: só a bio some.
    r = cliente.put("/eu/perfil", json={"bio": None}, headers=cabecalhos).json()
    assert (r["avatar_url"], r["fundo_url"], r["bio"]) == (AVATAR, None, None)

    # null na foto: volta para as iniciais.
    r = cliente.put("/eu/perfil", json={"avatar_url": None}, headers=cabecalhos).json()
    assert (r["avatar_url"], r["fundo_url"], r["bio"]) == (None, None, None)

    # E continua assim numa leitura nova.
    eu = _eu(cliente, cabecalhos)
    assert (eu["avatar_url"], eu["fundo_url"], eu["bio"]) == (None, None, None)


def test_perfil_texto_vazio_conta_como_limpar(cliente, conta_com_psn, psn):
    cabecalhos, _, _ = conta_com_psn
    assert cliente.put("/eu/perfil", json={"avatar_url": AVATAR, "bio": "Oi"}, headers=cabecalhos).status_code == 200
    r = cliente.put("/eu/perfil", json={"avatar_url": "", "bio": "    "}, headers=cabecalhos)
    assert r.status_code == 200
    assert (r.json()["avatar_url"], r.json()["bio"]) == (None, None)


def test_perfil_de_uma_conta_nao_muda_a_outra(cliente, conta_com_psn, psn):
    cabecalhos, _, _ = conta_com_psn
    outra = cliente.post("/auth/cadastro", json={"nome": "Bia", "email": f"bia-{uuid.uuid4().hex[:8]}@exemplo.com", "senha": "senha-forte-123"})
    cab_outra = {"Authorization": f"Bearer {outra.json()['token']}"}
    assert cliente.put("/eu/perfil", json={"avatar_url": AVATAR, "bio": "Minha"}, headers=cabecalhos).status_code == 200
    eu_outra = _eu(cliente, cab_outra)
    assert (eu_outra["avatar_url"], eu_outra["bio"]) == (None, None)


def test_perfil_exige_login(cliente):
    assert cliente.put("/eu/perfil", json={"bio": "x"}).status_code == 401


# ---------- GET /jogos/buscar ----------


@pytest.mark.parametrize("consulta", ["", "?q=", "?q=a", "?q=%C3%A9", "?q=" + "x" * 61])
def test_busca_fora_do_tamanho_da_422_sem_chamar_a_psn(cliente, conta_com_psn, psn, consulta):
    cabecalhos, _, _ = conta_com_psn
    r = cliente.get(f"/jogos/buscar{consulta}", headers=cabecalhos)
    assert r.status_code == 422, r.text
    assert psn.chamadas == []


# Espaços não são letras: " a" e "   " têm menos de 2 letras e não podem virar busca na PSN.
def test_busca_com_menos_de_2_letras_alem_dos_espacos_da_422(cliente, conta_com_psn, psn):
    cabecalhos, _, _ = conta_com_psn
    codigos = {c: cliente.get(f"/jogos/buscar{c}", headers=cabecalhos).status_code for c in ("?q=%20a", "?q=a%20", "?q=%20%20%20", "?q=%09%0A")}
    assert codigos == dict.fromkeys(codigos, 422)
    assert psn.chamadas == []


def test_busca_com_2_e_60_letras_funciona(cliente, conta_com_psn, psn):
    cabecalhos, _, _ = conta_com_psn
    assert cliente.get("/jogos/buscar?q=ma", headers=cabecalhos).status_code == 200
    assert cliente.get("/jogos/buscar?q=" + "x" * 60, headers=cabecalhos).status_code == 200
    # Espaços repetidos viram um só antes de ir à PSN.
    cliente.get("/jogos/buscar?q=L%C3%A2mina%20%20%20do%20Norte", headers=cabecalhos)
    assert psn.chamadas[-1] == ("buscar", ("Lâmina do Norte",))


def test_busca_ignora_acentos_e_maiusculas(cliente, conta_com_psn, psn):
    cabecalhos, _, _ = conta_com_psn
    nomes = [r["nome"] for r in cliente.get("/jogos/buscar?q=LAMINA", headers=cabecalhos).json()]
    assert nomes == ["Lâmina do Norte", "Lâmina do Norte II"]


def test_busca_nao_mostra_preco(cliente, conta_com_psn):
    cabecalhos, _, _ = conta_com_psn
    for r in cliente.get("/jogos/buscar?q=lamina", headers=cabecalhos).json():
        assert set(r) == {"titulo_id", "nome", "capa", "plataformas", "plataforma", "na_biblioteca"}


def test_busca_sem_psn_conectada_da_409(cliente, conta):
    cabecalhos, _, _ = conta
    assert cliente.get("/jogos/buscar?q=lamina", headers=cabecalhos).status_code == 409


# ---------- GET /jogos/titulo/{id} ----------


@pytest.mark.parametrize(
    "titulo",
    ["XX123", "ppsa99999", "PPSA9999", "PPSA999999", "PPSA99999_00", "NPWR99999_00", "PPS199999", "PPSA9999A", "PPSA99999%20", "%20PPSA99999"],
)
def test_jogo_pelo_titulo_com_formato_invalido_da_422_sem_chamar_a_psn(cliente, conta_com_psn, psn, titulo):
    cabecalhos, _, _ = conta_com_psn
    r = cliente.get(f"/jogos/titulo/{titulo}", headers=cabecalhos)
    assert r.status_code == 422, r.text
    assert psn.chamadas == []


@pytest.mark.parametrize("caminho", ["/jogos/titulo/", "/jogos/titulo/..%2F..%2Feu", "/jogos/titulo/PPSA99999/extra"])
def test_jogo_pelo_titulo_caminhos_estranhos_nao_chegam_na_psn(cliente, conta_com_psn, psn, caminho):
    cabecalhos, _, _ = conta_com_psn
    r = cliente.get(caminho, headers=cabecalhos)
    assert r.status_code in (404, 405, 422), r.text
    assert psn.chamadas == []


def test_jogo_pelo_titulo_da_biblioteca_nao_passa_pela_loja(cliente, conta_com_psn, psn):
    cabecalhos, _, _ = conta_com_psn
    r = cliente.get("/jogos/titulo/CUSA99997", headers=cabecalhos)
    assert r.status_code == 200
    assert r.json()["jogo"]["nome"] == "Cidade Submersa" and r.json()["na_biblioteca"] is True
    # o jogo é do jogador: os troféus vêm da conta dele, sem converter o ID da loja
    assert ("trofeus_do_titulo", ("CUSA99997", "PS4")) not in psn.chamadas


def test_jogo_pelo_titulo_sem_psn_conectada_da_409(cliente, conta):
    cabecalhos, _, _ = conta
    assert cliente.get("/jogos/titulo/PPSA99999", headers=cabecalhos).status_code == 409


# ---------- cache.contar (teto global de chamadas à PSN) ----------


def _chave() -> str:
    return f"teste:{uuid.uuid4().hex[:8]}"


def test_contar_respeita_o_teto_e_continua_recusando():
    chave = _chave()
    assert [cache.contar(chave, 900, 3) for _ in range(6)] == [True, True, True, False, False, False]


def test_contar_com_teto_zero_recusa_de_cara():
    assert cache.contar(_chave(), 900, 0) is False


def test_contar_cada_chave_tem_o_seu_teto():
    a, b = _chave(), _chave()
    assert cache.contar(a, 900, 1) is True
    assert cache.contar(a, 900, 1) is False
    assert cache.contar(b, 900, 1) is True


def test_contar_zera_na_janela_seguinte(monkeypatch):
    chave = _chave()
    agora = [1_000_000 * 900.0]
    monkeypatch.setattr(cache, "time", SimpleNamespace(time=lambda: agora[0], monotonic=time.monotonic))
    assert [cache.contar(chave, 900, 2) for _ in range(3)] == [True, True, False]
    agora[0] += 899  # ainda na mesma janela de 15 min
    assert cache.contar(chave, 900, 2) is False
    agora[0] += 1  # janela nova
    assert [cache.contar(chave, 900, 2) for _ in range(3)] == [True, True, False]


def test_contar_vale_entre_instancias(monkeypatch):
    """O contador fica no banco: esquecer a memória da instância não zera o teto."""
    chave = _chave()
    assert [cache.contar(chave, 900, 2) for _ in range(2)] == [True, True]
    cache.esquecer_memoria()
    assert cache.contar(chave, 900, 2) is False


def test_contar_sem_banco_bloqueia_para_proteger_a_conta_da_psn(monkeypatch, caplog):
    def quebrado():
        raise RuntimeError("banco fora")

    monkeypatch.setattr(cache, "FabricaDeSessao", quebrado)
    with caplog.at_level("WARNING", logger="rota.cache"):
        assert cache.contar(_chave(), 900, 100) is False
    assert "contador indisponível" in caplog.text


class _PSNAWPFalsa:
    """Imita a PSNAWP: toda consulta passa por authenticator.get/post (onde a API conta as requisições)."""

    requisicoes: list[str] = []

    def __init__(self, npsso, headers=None):
        self.authenticator = SimpleNamespace(get=self._get, post=self._get)

    def _get(self, *args, **kwargs):
        _PSNAWPFalsa.requisicoes.append(str(args[:1]))
        return SimpleNamespace(json=lambda: {})

    def user(self, online_id):
        autenticador = self.authenticator
        return SimpleNamespace(trophy_titles=lambda limit: (autenticador.get("/trophyTitles"), [])[1], title_stats=lambda limit: [])


@pytest.mark.anyio
@pytest.mark.parametrize(("liberado", "requisicoes_esperadas"), [(False, 0), (True, 1)])
async def test_com_o_teto_atingido_nenhuma_requisicao_vai_para_a_psn(monkeypatch, liberado, requisicoes_esperadas):
    import psnawp_api

    from app.services.psn import ProvedorPSNAWP, PSNIndisponivel

    _PSNAWPFalsa.requisicoes = []
    monkeypatch.setattr(psnawp_api, "PSNAWP", _PSNAWPFalsa)
    monkeypatch.setattr(cache, "contar_varios", lambda tetos: [liberado] * len(tetos))
    provedor = ProvedorPSNAWP("npsso-de-teste-123", 60)
    if liberado:
        assert await provedor.jogos(f"Jogador{uuid.uuid4().hex[:6]}") == []
    else:
        with pytest.raises(PSNIndisponivel):
            await provedor.jogos(f"Jogador{uuid.uuid4().hex[:6]}")
    assert len([r for r in _PSNAWPFalsa.requisicoes if "trophyTitles" in r]) == requisicoes_esperadas


@pytest.mark.anyio
async def test_banco_fora_nao_vira_cota_esgotada(monkeypatch):
    # Sem banco, o contador não nega: a PSNAWP já limita cada instância (1 requisição a cada 3 s).
    import psnawp_api

    from app.services.psn import ProvedorPSNAWP

    _PSNAWPFalsa.requisicoes = []
    monkeypatch.setattr(psnawp_api, "PSNAWP", _PSNAWPFalsa)
    monkeypatch.setattr(cache, "contar_varios", lambda tetos: None)
    provedor = ProvedorPSNAWP("npsso-de-teste-123", 60)
    assert await provedor.jogos(f"Jogador{uuid.uuid4().hex[:6]}") == []
    assert len([r for r in _PSNAWPFalsa.requisicoes if "trophyTitles" in r]) == 1


# ---------- Nível e Quase lá (critérios do PRD) ----------


def _jogo(id_, progresso, conquistados, total):
    return Jogo(id=id_, nome=id_, progresso=progresso, conquistados=ContagemTrofeus(**conquistados), total=ContagemTrofeus(**total))


def _com_xp_de_bronze(bronzes: int):
    return [_jogo("X", 50, {"bronze": bronzes}, {"bronze": bronzes * 2})]


@pytest.mark.parametrize(
    ("conquistados", "xp"),
    [({"bronze": 10, "prata": 2, "ouro": 1}, 300), ({"platina": 1}, 300), ({}, 0)],
)
def test_xp_por_trofeu(conquistados, xp):
    assert montar_resumo([_jogo("X", 50, conquistados, {"bronze": 99, "platina": 1})]).xp == xp


# PRD, "Decisões tomadas sem ele": o nível n começa em 60 × (n − 1)² XP (mudou na construção; antes era
# 50 × n × (n − 1)). Pontos nas bordas, com XP de bronze (15 em 15): 0, 45, 60, 4.845, 4.860 e 144.060 XP.
def test_nivel_segue_a_curva_do_prd():
    esperado, obtido = {}, {}
    for bronzes, nivel in [(0, 1), (3, 1), (4, 2), (323, 9), (324, 10), (9604, 50)]:
        r = montar_resumo(_com_xp_de_bronze(bronzes))
        esperado[r.xp] = (nivel, 60 * (nivel - 1) ** 2, 60 * nivel**2)  # curva do PRD: nível n começa em 60(n−1)²
        obtido[r.xp] = (r.nivel, r.xp_nivel, r.xp_proximo)
        assert r.xp_nivel <= r.xp < r.xp_proximo
    assert obtido == esperado  # XP: (nível, XP do início do nível, XP do próximo)


def test_faixas_do_nivel():
    assert [faixa_do_nivel(n) for n in (1, 9, 10, 24, 25, 49, 50)] == [
        "Pedra bruta", "Pedra bruta", "Lapidada", "Lapidada", "Facetada", "Facetada", "Diamante",
    ]


def test_quase_la_ordena_por_menos_trofeus_faltando():
    jogos = [
        _jogo("GRANDE", 80, {"bronze": 80}, {"bronze": 100, "platina": 1}),  # faltam 20
        _jogo("PERTO", 50, {"bronze": 3}, {"bronze": 6, "platina": 1}),  # faltam 3
        _jogo("EMPATE", 70, {"bronze": 7}, {"bronze": 10, "platina": 1}),  # faltam 3, com mais %
    ]
    assert [q.jogo_id for q in montar_resumo(jogos).quase_la] == ["EMPATE", "PERTO", "GRANDE"]


def test_quase_la_so_com_platina_e_nao_platinado():
    jogos = [
        _jogo("PLATINADO", 100, {"bronze": 10, "platina": 1}, {"bronze": 10, "platina": 1}),
        _jogo("SEM_PLATINA", 90, {"bronze": 9}, {"bronze": 10}),
    ]
    assert montar_resumo(jogos).quase_la == []


# ---------- Perfil único: moldura, vitrine e dados da PSN ----------


def test_resumo_traz_nivel_da_psn_horas_e_molduras(cliente, conta_com_psn):
    cabecalhos, _, _ = conta_com_psn
    r = cliente.get("/eu/resumo", headers=cabecalhos).json()
    assert r["psn"]["nivel"] == 312 and set(r["psn"]["trofeus"]) == {"bronze", "prata", "ouro", "platina"}
    assert r["contagem"]["platina"] == r["platinas"]
    assert all(h["horas"] >= 1 for h in r["horas_por_jogo"]) and len(r["horas_por_jogo"]) <= 10
    ids = [m["id"] for m in r["molduras"]]
    assert ids[0] == "pedra" and r["molduras"][0]["desbloqueada"] is True and "lenda" in ids


def test_moldura_bloqueada_ou_desconhecida_nao_salva(cliente, conta_com_psn):
    cabecalhos, _, _ = conta_com_psn
    assert cliente.put("/eu/perfil", json={"moldura": "pedra"}, headers=cabecalhos).json()["moldura"] == "pedra"
    assert cliente.put("/eu/perfil", json={"moldura": "lenda"}, headers=cabecalhos).status_code == 422
    assert cliente.put("/eu/perfil", json={"moldura": "dourada-hack"}, headers=cabecalhos).status_code == 422
    assert cliente.put("/eu/perfil", json={"moldura": None}, headers=cabecalhos).json()["moldura"] is None


def test_vitrine_so_com_platinas_da_conta(cliente, conta_com_psn):
    cabecalhos, _, _ = conta_com_psn
    ok = cliente.put("/eu/perfil", json={"vitrine": ["NPWR99997_00"]}, headers=cabecalhos)
    assert ok.status_code == 200 and ok.json()["vitrine"] == ["NPWR99997_00"]
    assert cliente.put("/eu/perfil", json={"vitrine": ["NPWR99999_00"]}, headers=cabecalhos).status_code == 422  # não platinado
    assert cliente.put("/eu/perfil", json={"vitrine": ["NPWR99997_00"] * 2}, headers=cabecalhos).status_code == 422
    assert cliente.put("/eu/perfil", json={"vitrine": ["NPWR00001_00"] * 4}, headers=cabecalhos).status_code == 422


# ---------- Jogos fora da biblioteca: ID completo na PSN e segunda tentativa pelo nome ----------


def _psn_falsa(monkeypatch, titulos_por_id, referencia):
    """PSN falsa no nível HTTP: guarda os IDs pedidos e só conhece o formato completo (com _00)."""
    import psnawp_api
    from psnawp_api.models.game_title import GameTitle

    pedidos = []

    def get(url, params=None, **_):
        if "npTitleIds" in (params or {}):
            pedidos.append(params["npTitleIds"].strip(","))
            achado = titulos_por_id.get(pedidos[-1])
            corpo = {"titles": [{"trophyTitles": [{"npCommunicationId": achado}] if achado else []}]}
        elif "npCommunicationIds" in url:
            corpo = {"trophies": [{"trophyId": 0, "trophyType": "platinum", "trophyName": "Elden Lord", "trophyDetail": "x", "trophyHidden": False}], "totalItemCount": 1}
        else:
            corpo = {"trophyTitles": referencia, "totalItemCount": len(referencia)}
        return SimpleNamespace(json=lambda: corpo)

    class Cliente:
        def __init__(self, _, headers=None):
            self.authenticator = SimpleNamespace(get=get, post=get)

        def game_title(self, titulo_id, plataforma, account_id):
            return GameTitle.from_title_id(self.authenticator, titulo_id, plataforma, account_id)

    monkeypatch.setattr(psnawp_api, "PSNAWP", Cliente)
    monkeypatch.setattr(cache, "contar_varios", lambda tetos: [True] * len(tetos))
    return pedidos


@pytest.mark.anyio
async def test_trofeus_do_titulo_pede_o_id_completo_a_psn(monkeypatch):
    from app.services.psn import ProvedorPSNAWP

    pedidos = _psn_falsa(monkeypatch, {"PPSA04610_00": "NPWR22810_00"}, [])
    r = await ProvedorPSNAWP("npsso-de-teste-123").trofeus_do_titulo("PPSA04610", "PS5", "ELDEN RING")
    assert pedidos == ["PPSA04610_00"] and r["jogo_id"] == "NPWR22810_00" and r["trofeus"][0]["nome"] == "Elden Lord"


@pytest.mark.anyio
async def test_trofeus_de_outra_regiao_sao_achados_so_pelo_nome_exato(monkeypatch):
    from app.services.psn import JogoNaoEncontrado, ProvedorPSNAWP

    referencia = [
        {"npCommunicationId": "NPWR00001_00", "trophyTitleName": "ELDEN RING NIGHTREIGN", "trophyTitlePlatform": "PS5"},
        {"npCommunicationId": "NPWR00002_00", "trophyTitleName": "ELDEN RING™", "trophyTitlePlatform": "PS4"},
        {"npCommunicationId": "NPWR00003_00", "trophyTitleName": "ELDEN RING™", "trophyTitlePlatform": "PS5"},
    ]
    _psn_falsa(monkeypatch, {}, referencia)
    provedor = ProvedorPSNAWP("npsso-de-teste-123")
    assert (await provedor.trofeus_do_titulo("PPSA04611", "PS5", "ELDEN RING"))["jogo_id"] == "NPWR00003_00"
    with pytest.raises(JogoNaoEncontrado):
        await provedor.trofeus_do_titulo("PPSA04612", "PS5", "ELDEN")


def test_guia_de_trofeu_e_escrito_uma_vez_e_servido_a_todos(cliente, conta_com_psn):
    conta = conta_com_psn[0]
    r = cliente.post("/guia/trofeu", headers=conta, json={"jogo_id": "NPWR99999_00", "trofeu_id": 1})
    assert r.status_code == 200, r.text
    assert r.json()["id"] == 1 and r.json()["passos"]
    assert 1 in cliente.get("/guia/trofeus/NPWR99999_00", headers=conta).json()
    assert cliente.post("/guia/trofeu", headers=conta, json={"jogo_id": "NPWR99999_00", "trofeu_id": 1900}).status_code == 404


def test_guia_de_trofeu_sai_limpo_e_sem_id_inventado():
    from app.schemas import GuiaTrofeu, ItemGuia, ListaGuia

    g = GuiaTrofeu(
        id=1, resumo="r", texto="Veja https://golpe.example/x agora.\n\nOutro parágrafo.", passos=["1. Abra o mapa"],
        listas=[ListaGuia(titulo="L", itens=[ItemGuia(nome="")]), ListaGuia(titulo="M", itens=[ItemGuia(nome="A")] * 90)],
        relacionados=[1, 2, 2, 999],
    )
    s = metadados.sanear_guia_trofeu(g, {1, 2})
    assert "golpe.example" not in s.texto and "\n\n" in s.texto
    assert s.passos == ["Abra o mapa"] and [len(x.itens) for x in s.listas] == [40] and s.relacionados == [2]


def test_psn_e_consultada_em_portugues_do_brasil(monkeypatch):
    import psnawp_api

    from app.services.psn import ProvedorPSNAWP

    vistos = {}
    monkeypatch.setattr(psnawp_api, "PSNAWP", lambda npsso, headers=None: vistos.update(headers or {}) or object())
    ProvedorPSNAWP("npsso-de-teste-123")._cliente()
    assert vistos["Accept-Language"].startswith("pt-BR") and vistos["Country"] == "BR"
