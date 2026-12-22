from collections.abc import Iterator
from datetime import date, datetime, timezone

from sqlalchemy import Date, DateTime, ForeignKey, Integer, String, UniqueConstraint, create_engine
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
    # Senhas erradas seguidas e até quando a conta fica travada (vale entre servidores, ao contrário do limite por IP).
    falhas_login: Mapped[int] = mapped_column(Integer, default=0)
    bloqueado_ate: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), default=None)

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


class UsoIA(Base):
    """Quantas perguntas à IA cada conta fez em cada dia (UTC)."""

    __tablename__ = "uso_ia"
    __table_args__ = (UniqueConstraint("usuario_id", "dia"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    usuario_id: Mapped[int] = mapped_column(ForeignKey("usuarios.id", ondelete="CASCADE"), index=True)
    dia: Mapped[date] = mapped_column(Date)
    chamadas: Mapped[int] = mapped_column(Integer, default=0)


def _criar_engine():
    url = get_settings().database_url
    if url.startswith("sqlite"):
        return create_engine(url, connect_args={"check_same_thread": False})
    # Em funções sem servidor, poucas conexões por instância; o pre_ping descarta conexões que a Neon fechou.
    # prepare_threshold=None: sem prepared statements no servidor, que o pooler da Neon (PgBouncer) pode perder.
    return create_engine(
        url,
        pool_pre_ping=True,
        pool_size=2,
        max_overflow=3,
        pool_recycle=300,
        connect_args={"prepare_threshold": None},
    )


engine = _criar_engine()
FabricaDeSessao = sessionmaker(bind=engine, expire_on_commit=False)


def criar_tabelas() -> None:
    # Por enquanto as tabelas nascem sozinhas. Quando o esquema mudar em produção, entra o Alembic.
    Base.metadata.create_all(engine)


def banco() -> Iterator[Session]:
    with FabricaDeSessao() as sessao:
        yield sessao
