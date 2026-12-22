JOGO = "NPWR99999_00"


def test_health_em_modo_demo(cliente):
    r = cliente.get("/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"


def test_cabecalhos_de_seguranca(cliente):
    r = cliente.get("/health")
    assert r.headers["x-content-type-options"] == "nosniff"
    assert r.headers["x-frame-options"] == "DENY"
    assert r.headers["cache-control"] == "no-store"


def test_rotas_antigas_com_id_qualquer_nao_existem_mais(cliente):
    assert cliente.get("/jogadores/AndreTeste/jogos").status_code == 404


def test_guias_exigem_login(cliente):
    assert cliente.get("/eu/jogos").status_code == 401
    assert cliente.post("/guia/proximo-passo", json={"jogo_id": JOGO}).status_code == 401
    assert cliente.post("/guia/roteiro", json={"jogo_id": JOGO}).status_code == 401
    r = cliente.get("/eu/jogos", headers={"Authorization": "Bearer token-inventado"})
    assert r.status_code == 401


def test_sem_psn_conectada_os_guias_pedem_a_id(cliente, conta):
    cabecalhos, _, _ = conta
    r = cliente.get("/eu/jogos", headers=cabecalhos)
    assert r.status_code == 409
    assert "PSN" in r.json()["detail"]


def test_lista_jogos_da_conta(cliente, conta_com_psn):
    cabecalhos, _, _ = conta_com_psn
    r = cliente.get("/eu/jogos", headers=cabecalhos)
    assert r.status_code == 200
    jogos = r.json()
    assert jogos[0]["nome"] == "Lâmina do Norte"
    assert jogos[0]["total"]["platina"] == 1


def test_trofeus_tem_a_platina_separada_por_nivel(cliente, conta_com_psn):
    cabecalhos, _, _ = conta_com_psn
    r = cliente.get(f"/eu/jogos/{JOGO}/trofeus", headers=cabecalhos)
    assert r.status_code == 200
    assert "platina" in {t["nivel"] for t in r.json()}


def test_jogo_id_invalido_e_recusado(cliente, conta_com_psn):
    cabecalhos, _, _ = conta_com_psn
    assert cliente.get("/eu/jogos/../../etc/trofeus", headers=cabecalhos).status_code in (404, 422)
    assert cliente.get("/eu/jogos/NPWR1/trofeus", headers=cabecalhos).status_code == 422


def test_proximo_passo_pergunta_o_capitulo_quando_falta(cliente, conta_com_psn):
    cabecalhos, _, _ = conta_com_psn
    r = cliente.post("/guia/proximo-passo", json={"jogo_id": JOGO}, headers=cabecalhos)
    assert r.status_code == 200
    assert r.json()["pergunta"] == "Em que capítulo você está?"


def test_pergunta_longa_demais_e_recusada(cliente, conta_com_psn):
    cabecalhos, _, _ = conta_com_psn
    r = cliente.post("/guia/proximo-passo", json={"jogo_id": JOGO, "pergunta": "x" * 501}, headers=cabecalhos)
    assert r.status_code == 422


def test_jogo_fora_da_lista_da_404(cliente, conta_com_psn):
    cabecalhos, _, _ = conta_com_psn
    r = cliente.post("/guia/roteiro", json={"jogo_id": "NPWR00001_00"}, headers=cabecalhos)
    assert r.status_code == 404


def test_roteiro_tem_limite_de_chamadas(cliente, conta_com_psn):
    cabecalhos, _, _ = conta_com_psn
    codigos = [
        cliente.post("/guia/roteiro", json={"jogo_id": JOGO}, headers=cabecalhos).status_code for _ in range(7)
    ]
    assert 200 in codigos
    assert 429 in codigos


def test_psn_privada_vira_404_e_psn_fora_vira_503(cliente, conta):
    from app.main import app, provedor
    from app.services.psn import JogadorNaoEncontrado, PSNIndisponivel

    class Privado:
        async def jogos(self, online_id):
            raise JogadorNaoEncontrado(online_id)

    class Fora:
        async def jogos(self, online_id):
            raise PSNIndisponivel("timeout")

    cabecalhos, _, _ = conta
    app.dependency_overrides[provedor] = lambda: Privado()
    r = cliente.put("/eu/psn", json={"online_id": "Fechado01"}, headers=cabecalhos)
    assert r.status_code == 404
    assert "privados" in r.json()["detail"]
    app.dependency_overrides[provedor] = lambda: Fora()
    assert cliente.put("/eu/psn", json={"online_id": "Fechado01"}, headers=cabecalhos).status_code == 503
    # Nada foi salvo nas tentativas que falharam.
    assert cliente.get("/eu", headers=cabecalhos).json()["psn_online_id"] is None
