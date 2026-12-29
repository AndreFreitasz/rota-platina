import logging
import time
from collections.abc import Iterator
from datetime import date, datetime, timezone

from sqlalchemy import Date, DateTime, ForeignKey, Integer, String, Text, UniqueConstraint, create_engine, inspect, text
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
    # Perfil: imagens só de domínios da PlayStation (validado na API) e uma descrição curta.
    avatar_url: Mapped[str | None] = mapped_column(String(500), default=None)
    fundo_url: Mapped[str | None] = mapped_column(String(500), default=None)
    bio: Mapped[str | None] = mapped_column(String(160), default=None)
    moldura: Mapped[str | None] = mapped_column(String(30), default=None)  # borda da foto do perfil
    vitrine: Mapped[str | None] = mapped_column(String(300), default=None)  # até 3 platinas em destaque (JSON)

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


class JogoMeta(Base):
    """Metadados de um jogo vindos da PSN/PS Store, com o tema visual calculado. Vale para todos os usuários."""

    __tablename__ = "jogos_meta"

    id: Mapped[int] = mapped_column(primary_key=True)
    jogo_id: Mapped[str | None] = mapped_column(String(20), unique=True, index=True, default=None)  # NPWR…
    titulo_id: Mapped[str | None] = mapped_column(String(20), unique=True, index=True, default=None)  # PPSA…/CUSA…
    nome: Mapped[str] = mapped_column(String(200))
    plataforma: Mapped[str | None] = mapped_column(String(10), default=None)
    capa_url: Mapped[str | None] = mapped_column(String(500), default=None)
    fundo_url: Mapped[str | None] = mapped_column(String(500), default=None)
    logo_url: Mapped[str | None] = mapped_column(String(500), default=None)
    cor_base: Mapped[str | None] = mapped_column(String(7), default=None)
    cor_destaque: Mapped[str | None] = mapped_column(String(7), default=None)
    generos: Mapped[str | None] = mapped_column(String(300), default=None)
    tema: Mapped[str] = mapped_column(String(20), default="padrao")
    detalhes_em: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), default=None)
    criado_em: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=agora)


class PassoSalvo(Base):
    """Último próximo passo de cada conta em cada jogo, com a impressão dos troféus conquistados naquele
    momento. Enquanto os troféus do jogo não mudam na PSN, o passo é reaproveitado (sem gastar a IA)."""

    __tablename__ = "passos"

    usuario_id: Mapped[int] = mapped_column(ForeignKey("usuarios.id", ondelete="CASCADE"), primary_key=True)
    jogo_id: Mapped[str] = mapped_column(String(20), primary_key=True)
    impressao: Mapped[str] = mapped_column(String(64))
    conquistados: Mapped[str] = mapped_column(Text, default="[]")  # ids conquistados quando o passo foi gerado
    dados: Mapped[str] = mapped_column(Text)
    atualizado_em: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=agora)


class RoteiroSalvo(Base):
    """Roteiro geral da IA por jogo: gerado uma vez e reaproveitado (rápido e sem gastar a IA de novo)."""

    __tablename__ = "roteiros"

    jogo_id: Mapped[str] = mapped_column(String(20), primary_key=True)
    dados: Mapped[str] = mapped_column(Text)
    criado_em: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=agora)


class GuiaTrofeuSalvo(Base):
    """Página do guia de cada troféu: gerada uma vez por jogo e servida a todas as contas."""

    __tablename__ = "guias_trofeus"

    jogo_id: Mapped[str] = mapped_column(String(20), primary_key=True)
    trofeu_id: Mapped[int] = mapped_column(primary_key=True)
    dados: Mapped[str] = mapped_column(Text)
    criado_em: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=agora)


class ContadorPSN(Base):
    """Contadores de chamadas à PSN por janela de tempo, somados de forma atômica entre instâncias."""

    __tablename__ = "contador_psn"

    chave: Mapped[str] = mapped_column(String(120), primary_key=True)
    n: Mapped[int] = mapped_column(Integer, default=0)
    expira_em: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)


class CachePSN(Base):
    """Respostas da PSN guardadas por um tempo, para valer entre instâncias sem servidor."""

    __tablename__ = "cache_psn"

    chave: Mapped[str] = mapped_column(String(200), primary_key=True)
    valor: Mapped[str] = mapped_column(Text)
    expira_em: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)


def _criar_engine():
    url = get_settings().database_url
    if url.startswith("sqlite"):
        return create_engine(url, connect_args={"check_same_thread": False})
    # Em funções sem servidor, poucas conexões por instância; o pre_ping descarta conexões que a Neon fechou.
    # prepare_threshold=None: sem prepared statements no servidor, que o pooler da Neon (PgBouncer) pode perder.
    return create_engine(
        url,
        pool_pre_ping=True,
        # Cache e contadores da PSN abrem sessões curtas em paralelo: pool maior e espera curta
        # (melhor falhar rápido do que segurar o pedido até o limite de 60 s da Vercel).
        pool_size=5,
        max_overflow=10,
        pool_timeout=5,
        pool_recycle=300,
        connect_args={"prepare_threshold": None},
    )


engine = _criar_engine()
FabricaDeSessao = sessionmaker(bind=engine, expire_on_commit=False)


# Colunas acrescentadas depois que a tabela já existia em produção. create_all não altera tabelas
# existentes, então adicionamos o que faltar. Quando o esquema crescer mais, trocar por Alembic.
_COLUNAS_NOVAS = {
    "usuarios": {
        "avatar_url": "VARCHAR(500)",
        "fundo_url": "VARCHAR(500)",
        "bio": "VARCHAR(160)",
        "moldura": "VARCHAR(30)",
        "vitrine": "VARCHAR(300)",
    },
}


def _migrar() -> None:
    inspetor = inspect(engine)
    with engine.begin() as conexao:
        for tabela, colunas in _COLUNAS_NOVAS.items():
            if not inspetor.has_table(tabela):
                continue
            existentes = {c["name"] for c in inspetor.get_columns(tabela)}
            for nome, tipo in colunas.items():
                if nome not in existentes:
                    conexao.execute(text(f"ALTER TABLE {tabela} ADD COLUMN {nome} {tipo}"))


def criar_tabelas() -> None:
    # Duas instâncias subindo juntas podem criar a mesma tabela ao mesmo tempo: quem perde a corrida
    # tenta de novo (aí a tabela já existe) em vez de derrubar a inicialização.
    for tentativa in range(3):
        try:
            Base.metadata.create_all(engine)
            _migrar()
            return
        except Exception as erro:  # noqa: BLE001
            if tentativa == 2:
                logging.getLogger("rota.db").error("não criou as tabelas: %s", type(erro).__name__)
                return
            time.sleep(0.5 * (tentativa + 1))


def banco() -> Iterator[Session]:
    with FabricaDeSessao() as sessao:
        yield sessao
