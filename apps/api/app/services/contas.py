import hashlib
import secrets
from datetime import datetime, timedelta, timezone

from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.db import SessaoDB, UsoIA, UsuarioDB, agora

_hasher = PasswordHasher()  # Argon2id com os parâmetros recomendados pela biblioteca
# Hash de uma senha qualquer: quando o e-mail não existe, verificamos contra ele para gastar o mesmo tempo.
_HASH_FALSO = _hasher.hash(secrets.token_urlsafe(16))


class EmailEmUso(Exception):
    pass


class CredenciaisInvalidas(Exception):
    pass


class ContaTravada(Exception):
    pass


class CadastroFechado(Exception):
    pass


class CotaDeIAEsgotada(Exception):
    pass


def _com_fuso(momento: datetime | None) -> datetime | None:
    # O SQLite devolve datas sem fuso; o Postgres devolve com.
    if momento is not None and momento.tzinfo is None:
        return momento.replace(tzinfo=timezone.utc)
    return momento


def normalizar_email(email: str) -> str:
    return email.strip().lower()


def hash_do_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def _senha_confere(hash_salvo: str, senha: str) -> bool:
    try:
        return _hasher.verify(hash_salvo, senha)
    except (VerificationError, InvalidHashError):
        return False


def cadastrar(db: Session, nome: str, email: str, senha: str, permitidos: list[str] | None = None) -> UsuarioDB:
    email = normalizar_email(email)
    if permitidos and email not in permitidos:
        raise CadastroFechado(email)
    if db.scalar(select(UsuarioDB.id).where(UsuarioDB.email == email)) is not None:
        raise EmailEmUso(email)
    usuario = UsuarioDB(nome=nome, email=email, senha_hash=_hasher.hash(senha))
    db.add(usuario)
    db.commit()
    return usuario


def autenticar(
    db: Session, email: str, senha: str, falhas_maximas: int = 10, bloqueio_minutos: int = 15
) -> UsuarioDB:
    usuario = db.scalar(select(UsuarioDB).where(UsuarioDB.email == normalizar_email(email)))
    if usuario is None:
        _senha_confere(_HASH_FALSO, senha)
        raise CredenciaisInvalidas()
    bloqueio = _com_fuso(usuario.bloqueado_ate)
    if bloqueio and bloqueio > agora():
        raise ContaTravada()
    if not _senha_confere(usuario.senha_hash, senha):
        usuario.falhas_login = (usuario.falhas_login or 0) + 1
        if usuario.falhas_login >= falhas_maximas:
            usuario.bloqueado_ate = agora() + timedelta(minutes=bloqueio_minutos)
            usuario.falhas_login = 0
        db.commit()
        raise CredenciaisInvalidas()
    if usuario.falhas_login or usuario.bloqueado_ate:
        usuario.falhas_login = 0
        usuario.bloqueado_ate = None
        db.commit()
    if _hasher.check_needs_rehash(usuario.senha_hash):
        usuario.senha_hash = _hasher.hash(senha)
        db.commit()
    return usuario


def confere_senha(usuario: UsuarioDB, senha: str) -> bool:
    return _senha_confere(usuario.senha_hash, senha)


def abrir_sessao(db: Session, usuario: UsuarioDB, dias: int) -> tuple[str, datetime]:
    db.execute(delete(SessaoDB).where(SessaoDB.usuario_id == usuario.id, SessaoDB.expira_em < agora()))
    token = secrets.token_urlsafe(32)
    expira_em = agora() + timedelta(days=dias)
    db.add(SessaoDB(usuario_id=usuario.id, token_hash=hash_do_token(token), expira_em=expira_em))
    db.commit()
    return token, expira_em


def usuario_do_token(db: Session, token: str) -> tuple[UsuarioDB, SessaoDB] | None:
    sessao = db.scalar(select(SessaoDB).where(SessaoDB.token_hash == hash_do_token(token)))
    if sessao is None:
        return None
    if _com_fuso(sessao.expira_em) <= agora():
        db.delete(sessao)
        db.commit()
        return None
    return sessao.usuario, sessao


def encerrar_sessao(db: Session, sessao: SessaoDB) -> None:
    db.delete(sessao)
    db.commit()


def excluir_conta(db: Session, usuario: UsuarioDB) -> None:
    db.delete(usuario)
    db.commit()


def cota_de_ia_restante(db: Session, usuario: UsuarioDB, limite_por_dia: int) -> int:
    """Quantas perguntas à IA a conta ainda tem hoje (UTC), sem gastar nenhuma."""
    uso = db.scalar(select(UsoIA).where(UsoIA.usuario_id == usuario.id, UsoIA.dia == agora().date()))
    return limite_por_dia - (uso.chamadas if uso else 0)


def gastar_cota_de_ia(db: Session, usuario: UsuarioDB, limite_por_dia: int) -> int:
    """Conta uma pergunta à IA no dia de hoje (UTC). Devolve quantas ainda restam."""
    # Atômico: soma só se ainda estiver abaixo do limite, numa instrução só (pedidos em paralelo em
    # instâncias diferentes não leem o mesmo valor e passam juntos).
    if limite_por_dia <= 0:
        raise CotaDeIAEsgotada()
    hoje = agora().date()
    if db.get_bind().dialect.name == "postgresql":
        from sqlalchemy.dialects.postgresql import insert
    else:
        from sqlalchemy.dialects.sqlite import insert
    comando = (
        insert(UsoIA)
        .values(usuario_id=usuario.id, dia=hoje, chamadas=1)
        .on_conflict_do_update(
            index_elements=[UsoIA.usuario_id, UsoIA.dia],
            set_={"chamadas": UsoIA.chamadas + 1},
            where=UsoIA.chamadas < limite_por_dia,
        )
        .returning(UsoIA.chamadas)
    )
    usado = db.execute(comando).scalar_one_or_none()
    db.commit()
    if usado is None:
        raise CotaDeIAEsgotada()
    return limite_por_dia - usado
