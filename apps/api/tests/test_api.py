from fastapi.testclient import TestClient

from app.main import app

cliente = TestClient(app)
JOGO = "NPWR99999_00"


def test_health_em_modo_demo():
    r = cliente.get("/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"


def test_lista_jogos_demo():
    r = cliente.get("/jogadores/AndreTeste/jogos")
    assert r.status_code == 200
    jogos = r.json()
    assert jogos[0]["nome"] == "Lâmina do Norte"
    assert jogos[0]["total"]["platina"] == 1


def test_id_online_invalido_e_recusado():
    assert cliente.get("/jogadores/a/jogos").status_code == 422
    assert cliente.get("/jogadores/<script>/jogos").status_code in (404, 422)


def test_trofeus_tem_a_platina_separada_por_nivel():
    r = cliente.get(f"/jogadores/AndreTeste/jogos/{JOGO}/trofeus")
    assert r.status_code == 200
    niveis = {t["nivel"] for t in r.json()}
    assert "platina" in niveis


def test_jogo_id_invalido_e_recusado():
    assert cliente.get("/jogadores/AndreTeste/jogos/../../etc/trofeus").status_code in (404, 422)


def test_proximo_passo_pergunta_o_capitulo_quando_falta():
    r = cliente.post("/guia/proximo-passo", json={"online_id": "AndreTeste", "jogo_id": JOGO})
    assert r.status_code == 200
    corpo = r.json()
    assert corpo["titulo"]
    assert corpo["pergunta"] == "Em que capítulo você está?"


def test_pergunta_longa_demais_e_recusada():
    r = cliente.post(
        "/guia/proximo-passo",
        json={"online_id": "AndreTeste", "jogo_id": JOGO, "pergunta": "x" * 501},
    )
    assert r.status_code == 422


def test_jogo_fora_da_lista_da_404():
    r = cliente.post("/guia/roteiro", json={"online_id": "AndreTeste", "jogo_id": "NPWR00001_00"})
    assert r.status_code == 404


def test_roteiro_tem_limite_de_chamadas():
    codigos = [
        cliente.post("/guia/roteiro", json={"online_id": "Limite01", "jogo_id": JOGO}).status_code
        for _ in range(7)
    ]
    assert 200 in codigos
    assert 429 in codigos


def test_cabecalhos_de_seguranca():
    r = cliente.get("/health")
    assert r.headers["x-content-type-options"] == "nosniff"
    assert r.headers["x-frame-options"] == "DENY"


def test_jogador_privado_vira_404_e_psn_fora_vira_503():
    from app.main import provedor
    from app.services.psn import JogadorNaoEncontrado, PSNIndisponivel

    class Privado:
        async def jogos(self, online_id):
            raise JogadorNaoEncontrado(online_id)

    class Fora:
        async def jogos(self, online_id):
            raise PSNIndisponivel("timeout")

    app.dependency_overrides[provedor] = lambda: Privado()
    assert cliente.get("/jogadores/Fechado01/jogos").status_code == 404
    app.dependency_overrides[provedor] = lambda: Fora()
    assert cliente.get("/jogadores/Fechado01/jogos").status_code == 503
    app.dependency_overrides.clear()
