import hashlib
import secrets
from datetime import datetime, timedelta, timezone

from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.db import SessaoDB, UsuarioDB, agora

_hasher = PasswordHasher()  # Argon2id com os parâmetros recomendados pela biblioteca
# Hash de uma senha qualquer: quando o e-mail não existe, verificamos contra ele para gastar o mesmo tempo.
_HASH_FALSO = _hasher.hash(secrets.token_urlsafe(16))


class EmailEmUso(Exception):
    pass


class CredenciaisInvalidas(Exception):
    pass


def normalizar_email(email: str) -> str:
    return email.strip().lower()


def hash_do_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def _senha_confere(hash_salvo: str, senha: str) -> bool:
    try:
        return _hasher.verify(hash_salvo, senha)
    except (VerificationError, InvalidHashError):
        return False


def cadastrar(db: Session, nome: str, email: str, senha: str) -> UsuarioDB:
    email = normalizar_email(email)
    if db.scalar(select(UsuarioDB.id).where(UsuarioDB.email == email)) is not None:
        raise EmailEmUso(email)
    usuario = UsuarioDB(nome=nome, email=email, senha_hash=_hasher.hash(senha))
    db.add(usuario)
    db.commit()
    return usuario


def autenticar(db: Session, email: str, senha: str) -> UsuarioDB:
    usuario = db.scalar(select(UsuarioDB).where(UsuarioDB.email == normalizar_email(email)))
    if usuario is None:
        _senha_confere(_HASH_FALSO, senha)
        raise CredenciaisInvalidas()
    if not _senha_confere(usuario.senha_hash, senha):
        raise CredenciaisInvalidas()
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
    expira_em = sessao.expira_em
    if expira_em.tzinfo is None:  # o SQLite devolve datas sem fuso
        expira_em = expira_em.replace(tzinfo=timezone.utc)
    if expira_em <= agora():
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
