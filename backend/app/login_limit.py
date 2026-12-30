"""Límite de intentos del login: frena a quien prueba contraseñas una tras otra.

- Se anota cada intento FALLIDO en `login_attempts` (correo y dirección IP) y los topes salen de
  contar esas filas de los últimos 15 minutos, como `mailer` con `email_log`.
- Tope por correo (5) y por IP (20). El del correo cuenta también los correos que no existen, así el
  bloqueo no delata qué cuentas hay.
- Los códigos del correo (decisión 168) usan la misma tabla con `kind = "code"` y su propio tope por IP
  (30): el tope por código, 5 intentos, está en `email_codes.py`.
- Los números son una elección de diseño, sin fuente.
"""

import os
from datetime import datetime, timedelta, timezone

from fastapi import Request
from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from app.models import LoginAttempt

WINDOW = timedelta(minutes=15)
MAX_PER_EMAIL = 5
MAX_PER_IP = 20
MAX_CODES_PER_IP = 30


def client_ip(request: Request) -> str:
    """La dirección de quien llama. Sin proxy delante es la real.

    En Vercel (variable VERCEL=1, que pone la plataforma) la conexión llega desde su proxy, así que
    se lee `x-forwarded-for`: Vercel lo sobrescribe y no reenvía IPs de afuera, por eso no se puede
    inventar (docs de Vercel, 'Request headers'). Fuera de Vercel el encabezado NO se mira: lo manda
    el cliente."""
    if os.environ.get("VERCEL"):
        forwarded = request.headers.get("x-forwarded-for", "").split(",")[0].strip()
        if forwarded:
            return forwarded
    return request.client.host if request.client else "desconocida"


def too_many_failures(db: Session, email: str, ip: str) -> bool:
    since = datetime.now(timezone.utc) - WINDOW
    by_email = db.scalar(
        select(func.count())
        .select_from(LoginAttempt)
        .where(
            LoginAttempt.kind == "login",
            LoginAttempt.email == email,
            LoginAttempt.created_at > since,
        )
    )
    by_ip = db.scalar(
        select(func.count())
        .select_from(LoginAttempt)
        .where(
            LoginAttempt.kind == "login", LoginAttempt.ip == ip, LoginAttempt.created_at > since
        )
    )
    return (by_email or 0) >= MAX_PER_EMAIL or (by_ip or 0) >= MAX_PER_IP


def too_many_codes(db: Session, ip: str) -> bool:
    """Esta IP ya probó demasiados códigos equivocados, de cualquier cuenta."""
    failures = db.scalar(
        select(func.count())
        .select_from(LoginAttempt)
        .where(
            LoginAttempt.kind == "code",
            LoginAttempt.ip == ip,
            LoginAttempt.created_at > datetime.now(timezone.utc) - WINDOW,
        )
    )
    return (failures or 0) >= MAX_CODES_PER_IP


def record_failure(db: Session, email: str, ip: str, kind: str = "login") -> None:
    """Anota el fallo y, de paso, borra los que ya no cuentan (así la tabla no crece)."""
    db.execute(
        delete(LoginAttempt).where(LoginAttempt.created_at < datetime.now(timezone.utc) - WINDOW)
    )
    db.add(LoginAttempt(email=email, ip=ip, kind=kind))
    db.commit()


def clear_failures(db: Session, email: str) -> None:
    db.execute(delete(LoginAttempt).where(LoginAttempt.kind == "login", LoginAttempt.email == email))
    db.commit()
