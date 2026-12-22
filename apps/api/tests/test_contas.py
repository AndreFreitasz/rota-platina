from sqlalchemy import select

from app.db import FabricaDeSessao, SessaoDB, UsuarioDB
from tests.conftest import email_novo


def test_cadastro_devolve_token_e_usuario(cliente):
    email = email_novo()
    r = cliente.post("/auth/cadastro", json={"nome": "  Ana  ", "email": email.upper(), "senha": "12345678"})
    assert r.status_code == 201
    corpo = r.json()
    assert len(corpo["token"]) >= 40
    assert corpo["usuario"] == {
        "id": corpo["usuario"]["id"],
        "nome": "Ana",
        "email": email,
        "psn_online_id": None,
        "plano": "gratis",
        "avatar_url": None,
        "fundo_url": None,
        "bio": None,
        "moldura": None,
        "vitrine": [],
    }


def test_senha_e_token_nao_ficam_em_texto_no_banco(cliente):
    email, senha = email_novo(), "minha-senha-secreta"
    token = cliente.post("/auth/cadastro", json={"nome": "Bia", "email": email, "senha": senha}).json()["token"]
    with FabricaDeSessao() as db:
        usuario = db.scalar(select(UsuarioDB).where(UsuarioDB.email == email))
        assert usuario.senha_hash.startswith("$argon2id$")
        assert senha not in usuario.senha_hash
        hashes = db.scalars(select(SessaoDB.token_hash).where(SessaoDB.usuario_id == usuario.id)).all()
        assert token not in hashes and len(hashes[0]) == 64


def test_email_repetido_e_recusado(cliente, conta):
    _, email, _ = conta
    r = cliente.post("/auth/cadastro", json={"nome": "Outro", "email": email, "senha": "outra-senha-1"})
    assert r.status_code == 409
    assert r.json()["detail"] == "Já existe uma conta com esse e-mail."


def test_validacao_do_cadastro(cliente):
    casos = [
        {"nome": "", "email": email_novo(), "senha": "12345678"},
        {"nome": "x" * 41, "email": email_novo(), "senha": "12345678"},
        {"nome": "Caio", "email": "nao-e-email", "senha": "12345678"},
        {"nome": "Caio", "email": email_novo(), "senha": "1234567"},
        {"nome": "Caio", "email": email_novo(), "senha": "x" * 129},
    ]
    for caso in casos:
        assert cliente.post("/auth/cadastro", json=caso).status_code == 422, caso


def test_entrar_com_dados_certos(cliente, conta):
    _, email, senha = conta
    r = cliente.post("/auth/entrar", json={"email": email.upper(), "senha": senha})
    assert r.status_code == 200
    assert cliente.get("/eu", headers={"Authorization": f"Bearer {r.json()['token']}"}).json()["email"] == email


def test_erro_de_login_nao_diz_o_que_errou(cliente, conta):
    _, email, _ = conta
    senha_errada = cliente.post("/auth/entrar", json={"email": email, "senha": "senha-errada"})
    email_errado = cliente.post("/auth/entrar", json={"email": email_novo(), "senha": "senha-errada"})
    assert senha_errada.status_code == email_errado.status_code == 401
    assert senha_errada.json() == email_errado.json() == {"detail": "E-mail ou senha incorretos."}


def test_entrar_tem_limite_por_ip(cliente, conta):
    _, email, _ = conta
    codigos = [cliente.post("/auth/entrar", json={"email": email, "senha": "errada"}).status_code for _ in range(7)]
    assert codigos[:5] == [401] * 5
    assert codigos[-1] == 429


def test_cadastro_tem_limite_por_ip(cliente):
    codigos = [
        cliente.post("/auth/cadastro", json={"nome": "Bot", "email": email_novo(), "senha": "12345678"}).status_code
        for _ in range(5)
    ]
    assert codigos[:3] == [201] * 3
    assert 429 in codigos


def test_sair_derruba_o_token(cliente, conta):
    cabecalhos, _, _ = conta
    assert cliente.post("/auth/sair", headers=cabecalhos).status_code == 204
    assert cliente.get("/eu", headers=cabecalhos).status_code == 401


def test_sessao_expirada_nao_vale(cliente, conta):
    from datetime import datetime, timedelta, timezone

    cabecalhos, email, _ = conta
    with FabricaDeSessao() as db:
        usuario = db.scalar(select(UsuarioDB).where(UsuarioDB.email == email))
        for sessao in usuario.sessoes:
            sessao.expira_em = datetime.now(timezone.utc) - timedelta(minutes=1)
        db.commit()
    assert cliente.get("/eu", headers=cabecalhos).status_code == 401


def test_conectar_psn_valida_o_formato(cliente, conta):
    cabecalhos, _, _ = conta
    for invalida in ["ab", "1Comeca", "tem espaco", "<script>", "x" * 17]:
        assert cliente.put("/eu/psn", json={"online_id": invalida}, headers=cabecalhos).status_code == 422


def test_conectar_psn_salva_a_id(cliente, conta):
    cabecalhos, _, _ = conta
    r = cliente.put("/eu/psn", json={"online_id": "AndreTeste"}, headers=cabecalhos)
    assert r.status_code == 200
    assert r.json()["psn_online_id"] == "AndreTeste"


def test_excluir_conta_pede_senha_e_apaga_tudo(cliente, conta):
    cabecalhos, email, senha = conta
    assert cliente.request("DELETE", "/eu", json={"senha": "errada"}, headers=cabecalhos).status_code == 403
    assert cliente.request("DELETE", "/eu", json={"senha": senha}, headers=cabecalhos).status_code == 204
    assert cliente.get("/eu", headers=cabecalhos).status_code == 401
    assert cliente.post("/auth/entrar", json={"email": email, "senha": senha}).status_code == 401
    with FabricaDeSessao() as db:
        assert db.scalar(select(UsuarioDB).where(UsuarioDB.email == email)) is None
