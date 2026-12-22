import io

from app.schemas import ContagemTrofeus, Jogo
from app.services.metadados import faixa_do_nivel, montar_resumo
from app.services.psn import _com_estatisticas, normalizar_nome
from app.services.tema import (
    cores_da_imagem,
    escolher_imagens,
    generos_dos_detalhes,
    plataforma_do_titulo,
    tema_dos_generos,
    titulo_do_produto,
    url_de_imagem_permitida,
)

DONO = "NPWR99999_00"


# ---------- Regras puras ----------


def test_so_aceita_imagens_da_playstation():
    assert url_de_imagem_permitida("https://image.api.playstation.com/vulcan/ap/rnd/capa.png")
    assert url_de_imagem_permitida("https://psnobj.prod.dl.playstation.net/trofeu.png")
    for ruim in [
        "http://image.api.playstation.com/capa.png",
        "https://evil.com/capa.png",
        "https://image.api.playstation.com.evil.com/x.png",
        "https://user:senha@image.api.playstation.com/x.png",
        "https://image.api.playstation.com:8443/x.png",
        "javascript:alert(1)",
        "",
        None,
    ]:
        assert not url_de_imagem_permitida(ruim), ruim


def test_tema_pelo_genero():
    assert tema_dos_generos(["ACTION", "ROLE_PLAYING_GAMES"]) == "fantasia"
    assert tema_dos_generos(["HORROR", "ACTION"]) == "terror"
    assert tema_dos_generos(["SPORTS"]) == "esporte"
    assert tema_dos_generos(["Action"]) == "acao"
    assert tema_dos_generos([]) == "padrao"


def test_escolhe_capa_fundo_e_logo_em_qualquer_profundidade():
    dados = [
        {
            "media": {
                "images": [
                    {"type": "SCREENSHOT", "url": "https://image.api.playstation.com/s.jpg"},
                    {"type": "GAMEHUB_COVER_ART", "url": "https://image.api.playstation.com/hub.jpg"},
                    {"type": "MASTER", "url": "https://image.api.playstation.com/master.png"},
                    {"type": "LOGO", "url": "https://image.api.playstation.com/logo.png"},
                    {"type": "MASTER", "url": "https://evil.com/master.png"},
                ]
            },
            "genres": ["ACTION"],
        }
    ]
    imagens = escolher_imagens(dados)
    assert imagens == {
        "capa": "https://image.api.playstation.com/master.png",
        "fundo": "https://image.api.playstation.com/hub.jpg",
        "logo": "https://image.api.playstation.com/logo.png",
    }
    assert generos_dos_detalhes(dados) == ["ACTION"]


def test_id_do_titulo_e_plataforma():
    assert titulo_do_produto("UP9000-PPSA01411_00-MARVELSPIDERMAN2") == "PPSA01411"
    assert titulo_do_produto("10002694") is None
    assert plataforma_do_titulo("CUSA12345") == "PS4"
    assert plataforma_do_titulo("PPSA12345") == "PS5"


def test_cores_da_capa_tem_base_escura_e_destaque_vivo():
    from PIL import Image

    imagem = Image.new("RGB", (100, 100), (20, 40, 120))
    for x in range(30):
        for y in range(30):
            imagem.putpixel((x, y), (250, 180, 20))
    arquivo = io.BytesIO()
    imagem.save(arquivo, format="PNG")
    cores = cores_da_imagem(arquivo.getvalue())
    base = int(cores["base"][1:3], 16) + int(cores["base"][3:5], 16) + int(cores["base"][5:7], 16)
    assert base < 3 * 80  # escura o bastante para texto claro
    assert cores["destaque"] != cores["base"]


def test_nome_casa_entre_listas_da_psn():
    assert normalizar_nome("Marvel's Spider-Man 2™") == normalizar_nome("Marvel’s Spider-Man 2 PS5")
    jogo = Jogo(id="NPWR1", nome="Hades", conquistados=ContagemTrofeus(), total=ContagemTrofeus())
    [com] = _com_estatisticas([jogo], [{"nome": "Hades", "titulo_id": "PPSA1", "imagem": "x", "horas": 30.5}])
    assert (com.titulo_id, com.capa, com.horas) == ("PPSA1", "x", 30.5)


def test_resumo_nivel_e_quase_la():
    jogos = [
        Jogo(id="A", nome="Platinado", progresso=100, conquistados=ContagemTrofeus(bronze=10, platina=1), total=ContagemTrofeus(bronze=10, platina=1)),
        Jogo(id="B", nome="Quase", progresso=90, conquistados=ContagemTrofeus(bronze=18), total=ContagemTrofeus(bronze=20, platina=1)),
        Jogo(id="C", nome="Começando", progresso=5, conquistados=ContagemTrofeus(bronze=1), total=ContagemTrofeus(bronze=30, platina=1)),
        Jogo(id="D", nome="Sem platina", progresso=50, conquistados=ContagemTrofeus(bronze=5), total=ContagemTrofeus(bronze=10)),
    ]
    resumo = montar_resumo(jogos)
    assert resumo.xp == 10 * 15 + 300 + 18 * 15 + 15 + 5 * 15
    assert resumo.xp_nivel <= resumo.xp < resumo.xp_proximo
    assert [q.jogo_id for q in resumo.quase_la] == ["B", "C"]
    assert resumo.quase_la[0].faltam == 2
    assert resumo.platinas == 1 and resumo.proxima_conquista["meta"] == 10
    assert faixa_do_nivel(1) == "Pedra bruta" and faixa_do_nivel(60) == "Diamante"


# ---------- Rotas ----------


def test_rotas_novas_exigem_login(cliente):
    for caminho in ["/eu/resumo", "/eu/platinas", "/jogos/buscar?q=lamina", "/jogos/titulo/PPSA99999", "/eu/perfil/opcoes"]:
        assert cliente.get(caminho).status_code == 401, caminho


def test_jogos_trazem_horas_e_id_do_titulo(cliente, conta_com_psn):
    cabecalhos, _, _ = conta_com_psn
    jogo = cliente.get("/eu/jogos", headers=cabecalhos).json()[0]
    assert jogo["titulo_id"] == "PPSA99999" and jogo["horas"] == 52


def test_meta_do_jogo_calcula_tema(cliente, conta_com_psn):
    cabecalhos, _, _ = conta_com_psn
    meta = cliente.get(f"/eu/jogos/{DONO}/meta", headers=cabecalhos).json()
    assert meta["tema"] == "fantasia"
    # Depois de calculado, o tema vem junto na lista de jogos.
    jogo = cliente.get("/eu/jogos", headers=cabecalhos).json()[0]
    assert jogo["tema"] == "fantasia"


def test_resumo(cliente, conta_com_psn):
    cabecalhos, _, _ = conta_com_psn
    resumo = cliente.get("/eu/resumo", headers=cabecalhos).json()
    assert resumo["platinas"] == 1
    assert resumo["quase_la"][0]["nome"] == "Lâmina do Norte"
    assert resumo["faixa"] in {"Pedra bruta", "Lapidada", "Facetada", "Diamante"}


def test_platinas_so_dos_jogos_platinados(cliente, conta_com_psn):
    cabecalhos, _, _ = conta_com_psn
    corpo = cliente.get("/eu/platinas", headers=cabecalhos).json()
    assert corpo["completo"] is True
    assert [p["nome"] for p in corpo["platinas"]] == ["Cidade Submersa"]
    assert corpo["platinas"][0]["meta"]["tema"] == "narrativa"
    assert corpo["platinas"][0]["horas"] == 41


def test_busca_valida_e_marca_o_que_ja_e_meu(cliente, conta_com_psn):
    cabecalhos, _, _ = conta_com_psn
    assert cliente.get("/jogos/buscar?q=a", headers=cabecalhos).status_code == 422
    assert cliente.get("/jogos/buscar?q=" + "x" * 61, headers=cabecalhos).status_code == 422
    resultados = cliente.get("/jogos/buscar?q=lamina", headers=cabecalhos).json()
    assert {r["titulo_id"]: r["na_biblioteca"] for r in resultados} == {"PPSA99999": True, "PPSA99990": False}


def test_jogo_fora_da_biblioteca_tem_trofeus_e_roteiro(cliente, conta_com_psn, monkeypatch):
    from app import main

    cabecalhos, _, _ = conta_com_psn
    assert cliente.get("/jogos/titulo/XX123", headers=cabecalhos).status_code == 422
    assert cliente.get("/jogos/titulo/PPSA00001", headers=cabecalhos).status_code == 404
    # Um ID que nunca apareceu numa busca nem na biblioteca não vira consulta à PSN.
    assert cliente.get("/jogos/titulo/PPSA99990", headers=cabecalhos).status_code == 404

    assert cliente.get("/jogos/buscar?q=lamina", headers=cabecalhos).status_code == 200
    detalhe = cliente.get("/jogos/titulo/PPSA99990", headers=cabecalhos).json()
    assert detalhe["na_biblioteca"] is False
    assert detalhe["jogo"]["id"] == "NPWR99990_00"
    assert detalhe["trofeus"] and not any(t["conquistado"] for t in detalhe["trofeus"])

    monkeypatch.setattr(main.settings, "limite_ia_por_dia", 1)
    primeiro = cliente.post("/guia/roteiro", json={"jogo_id": "NPWR99990_00"}, headers=cabecalhos)
    assert primeiro.status_code == 200
    # O segundo vem do banco: não gasta a cota (que já acabou).
    segundo = cliente.post("/guia/roteiro", json={"jogo_id": "NPWR99990_00"}, headers=cabecalhos)
    assert segundo.status_code == 200 and segundo.json() == primeiro.json()


def test_roteiro_de_jogo_desconhecido_pede_a_busca(cliente, conta_com_psn):
    cabecalhos, _, _ = conta_com_psn
    r = cliente.post("/guia/roteiro", json={"jogo_id": "NPWR12345_00"}, headers=cabecalhos)
    assert r.status_code == 404


def test_jogo_meu_pela_busca_vem_com_meu_progresso(cliente, conta_com_psn):
    cabecalhos, _, _ = conta_com_psn
    detalhe = cliente.get("/jogos/titulo/PPSA99999", headers=cabecalhos).json()
    assert detalhe["na_biblioteca"] is True
    assert any(t["conquistado"] for t in detalhe["trofeus"])


def test_editar_perfil_so_com_imagens_da_playstation(cliente, conta_com_psn):
    # Foto e fundo válidos (da galeria da conta), null e campo omitido: ver tests/test_perfil_busca.py.
    cabecalhos, _, _ = conta_com_psn
    ok = cliente.put("/eu/perfil", json={"bio": "  Caçador de platinas  "}, headers=cabecalhos)
    assert ok.status_code == 200
    assert ok.json()["bio"] == "Caçador de platinas"
    assert cliente.put("/eu/perfil", json={"avatar_url": "https://evil.com/a.png"}, headers=cabecalhos).status_code == 422
    # Da PlayStation, mas fora da galeria desta conta: também recusa.
    assert cliente.put("/eu/perfil", json={"fundo_url": "https://image.api.playstation.com/f.jpg"}, headers=cabecalhos).status_code == 422
    assert cliente.put("/eu/perfil", json={"bio": "x" * 161}, headers=cabecalhos).status_code == 422


def test_opcoes_do_perfil(cliente, conta_com_psn):
    cabecalhos, _, _ = conta_com_psn
    corpo = cliente.get("/eu/perfil/opcoes", headers=cabecalhos).json()
    assert set(corpo) == {"avatares", "fundos", "completo"}
