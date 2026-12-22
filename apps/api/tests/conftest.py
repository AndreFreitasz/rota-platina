import os
import tempfile
import uuid

import pytest

# Banco próprio dos testes, criado antes de importar a API.
_pasta = tempfile.mkdtemp(prefix="rp-testes-")
os.environ["RP_DATABASE_URL"] = f"sqlite:///{_pasta}/testes.db"
os.environ.pop("RP_PSN_NPSSO", None)
os.environ.pop("RP_ANTHROPIC_API_KEY", None)

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app, limiter  # noqa: E402


@pytest.fixture(scope="session")
def cliente():
    with TestClient(app) as c:
        yield c


@pytest.fixture(autouse=True)
def limites_zerados(cliente):
    from sqlalchemy import delete

    from app.db import CachePSN, FabricaDeSessao, JogoMeta, RoteiroSalvo
    from app.services import cache

    limiter.reset()
    app.dependency_overrides.clear()
    cache.esquecer_memoria()
    with FabricaDeSessao() as db:  # cada teste começa sem roteiros, metadados e cache guardados
        for tabela in (RoteiroSalvo, JogoMeta, CachePSN):
            db.execute(delete(tabela))
        db.commit()
    yield
    app.dependency_overrides.clear()


def email_novo() -> str:
    return f"jogador-{uuid.uuid4().hex[:10]}@exemplo.com"


@pytest.fixture
def conta(cliente):
    """Cria uma conta nova e devolve (cabeçalhos, email, senha)."""
    email, senha = email_novo(), "senha-forte-123"
    r = cliente.post("/auth/cadastro", json={"nome": "André", "email": email, "senha": senha})
    assert r.status_code == 201, r.text
    return {"Authorization": f"Bearer {r.json()['token']}"}, email, senha


@pytest.fixture
def conta_com_psn(cliente, conta):
    cabecalhos, email, senha = conta
    r = cliente.put("/eu/psn", json={"online_id": "AndreTeste"}, headers=cabecalhos)
    assert r.status_code == 200, r.text
    return cabecalhos, email, senha


@pytest.fixture
def anyio_backend():
    return "asyncio"
