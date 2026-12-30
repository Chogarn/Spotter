"""Los códigos de 6 números que llegan por correo (decisión 168): registro, recuperar la contraseña
y cambiar el correo.

- Seis números se adivinan probando: por eso cada código vence a los 15 minutos, admite 5 intentos
  y sirve una sola vez. Además hay un tope de fallos por IP (`login_limit`).
- La base guarda un HMAC con `JWT_SECRET`, nunca el código. Un hash común no alcanza: se revierte
  probando el millón de combinaciones.
"""

import hashlib
import hmac
import secrets
from datetime import datetime, timedelta, timezone

from sqlalchemy import update
from sqlalchemy.orm import Session

from app.models import EmailChange, PasswordReset, PendingRegistration
from app.security import jwt_secret

CODE_LENGTH = 6
CODE_MINUTES = 15
MAX_ATTEMPTS = 5

CodeRow = PendingRegistration | PasswordReset | EmailChange


def _scope(row: CodeRow) -> str:
    """De qué uso y de quién es el código: así uno pedido para una cosa no sirve para otra."""
    if isinstance(row, PendingRegistration):
        return f"register:{row.email}"
    if isinstance(row, PasswordReset):
        return f"reset:{row.user_id}"
    return f"email_change:{row.user_id}:{row.new_email}"


def _hash(row: CodeRow, code: str) -> str:
    message = f"email-code:{_scope(row)}:{code}"
    return hmac.new(jwt_secret().encode(), message.encode(), hashlib.sha256).hexdigest()


def new_code() -> str:
    return f"{secrets.randbelow(10**CODE_LENGTH):0{CODE_LENGTH}d}"


def set_code(row: CodeRow, code: str) -> None:
    """Le pone un código nuevo a la fila: el anterior deja de valer y los intentos vuelven a cero."""
    row.token_hash = _hash(row, code)
    row.attempts = 0
    row.expires_at = datetime.now(timezone.utc) + timedelta(minutes=CODE_MINUTES)


def check_code(db: Session, row: CodeRow, code: str) -> bool:
    """True si el código es correcto. No confirma la transacción: lo hace quien llama.

    Primero suma el intento y después compara: al revés, muchos pedidos a la vez probarían más de 5
    códigos. El UPDATE además bloquea la fila hasta el final de la transacción, así dos pedidos
    simultáneos con el código correcto no lo usan dos veces.
    """
    model = type(row)
    conditions = [
        model.id == row.id,
        model.attempts < MAX_ATTEMPTS,
        model.expires_at > datetime.now(timezone.utc),
    ]
    if model is PasswordReset:
        conditions.append(PasswordReset.used_at.is_(None))
    taken = db.execute(
        update(model)
        .where(*conditions)
        .values(attempts=model.attempts + 1)
        .execution_options(synchronize_session=False)
    )
    if taken.rowcount != 1:
        return False
    db.refresh(row)  # pudo cambiar (un reenvío) entre la lectura y el bloqueo
    return hmac.compare_digest(row.token_hash, _hash(row, code))
