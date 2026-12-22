from collections.abc import Iterator
from datetime import datetime, timezone

from sqlalchemy import DateTime, ForeignKey, String, create_engine
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column, relationship, sessionmaker

from app.config import get_settings


def agora() -> datetime:
    return datetime.now(timezone.utc)


class Base(DeclarativeBase):
    pass


class UsuarioDB(Base):
    __tablename__ = "usuarios"

    id: Mapped[int] = mapped_column(primary_key=True)
    nome: Mapped[str] = mapped_column(String(40))
    email: Mapped[str] = mapped_column(String(254), unique=True, index=True)
    senha_hash: Mapped[str] = mapped_column(String(200))
    psn_online_id: Mapped[str | None] = mapped_column(String(16), default=None)
    plano: Mapped[str] = mapped_column(String(10), default="gratis")
    criado_em: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=agora)

    sessoes: Mapped[list["SessaoDB"]] = relationship(back_populates="usuario", cascade="all, delete-orphan")


class SessaoDB(Base):
    __tablename__ = "sessoes"

    id: Mapped[int] = mapped_column(primary_key=True)
    usuario_id: Mapped[int] = mapped_column(ForeignKey("usuarios.id", ondelete="CASCADE"), index=True)
    # Só o SHA-256 do token fica no banco: um vazamento do banco não entrega sessões válidas.
    token_hash: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    criado_em: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=agora)
    expira_em: Mapped[datetime] = mapped_column(DateTime(timezone=True))

    usuario: Mapped[UsuarioDB] = relationship(back_populates="sessoes")


def _criar_engine():
    url = get_settings().database_url
    extra = {"check_same_thread": False} if url.startswith("sqlite") else {}
    return create_engine(url, connect_args=extra, pool_pre_ping=True)


engine = _criar_engine()
FabricaDeSessao = sessionmaker(bind=engine, expire_on_commit=False)


def criar_tabelas() -> None:
    # Por enquanto as tabelas nascem sozinhas. Quando o esquema mudar em produção, entra o Alembic.
    Base.metadata.create_all(engine)


def banco() -> Iterator[Session]:
    with FabricaDeSessao() as sessao:
        yield sessao
