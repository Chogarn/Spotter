from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request, Response
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app import mailer
from app.db import get_db
from app.deps import get_current_user
from app.email_codes import CodeRow, check_code, new_code, set_code
from app.login_limit import (
    clear_failures,
    client_ip,
    record_failure,
    too_many_codes,
    too_many_failures,
)
from app.models import EmailChange, PasswordReset, PendingRegistration, User
from app.schemas import (
    ChangeEmailIn,
    ChangePasswordIn,
    CodeIn,
    DeleteAccountIn,
    EmailCodeIn,
    EmailIn,
    LoginIn,
    MessageOut,
    RegisterIn,
    ResetPasswordIn,
    UserOut,
)
from app.security import (
    COOKIE_NAME,
    REMEMBER_DAYS,
    SessionConfigError,
    burn_time,
    cookie_secure,
    create_token,
    hash_password,
    is_remembered,
    verify_password,
)

router = APIRouter(prefix="/auth", tags=["auth"])

BAD_LOGIN = "Email o contraseña incorrectos"
TOO_MANY_LOGINS = "Demasiados intentos. Probá de nuevo en unos minutos"
TOO_MANY_CODES = "Demasiados códigos equivocados. Probá de nuevo en unos minutos"
# Cuánto se guarda un registro sin confirmar: el código vence antes, pero se puede pedir otro.
PENDING_HOURS = 24
SENT = "Si el correo corresponde, te mandamos un código. Mirá también en la carpeta de spam."
BAD_CODE = "El código no es correcto o venció. Revisalo o pedí otro."


def give_code(row: CodeRow, code: str) -> None:
    try:
        set_code(row, code)
    except SessionConfigError:  # el código se guarda cifrado con JWT_SECRET
        raise HTTPException(status_code=503, detail="La sesión no está configurada") from None


def require_code(
    db: Session, request: Request, row: CodeRow | None, email: str, code: str
) -> None:
    """Sigue solo si el código es el de este pedido; si no, 400 (o 429 si esta IP ya falló mucho).

    Responde lo mismo si no hay pedido, si venció o si se agotaron los intentos: así no se averigua
    qué correos tienen uno. Con el código correcto la fila queda bloqueada hasta el `commit`.
    """
    ip = client_ip(request)
    if too_many_codes(db, ip):
        raise HTTPException(status_code=429, detail=TOO_MANY_CODES)
    if row is None or not check_code(db, row, code):
        record_failure(db, email, ip, kind="code")  # también guarda el intento gastado
        raise HTTPException(status_code=400, detail=BAD_CODE)


def require_mail() -> None:
    if not mailer.is_configured():
        raise HTTPException(status_code=503, detail="El envío de correos no está configurado")


def queue_mail(
    background: BackgroundTasks, db: Session, kind: str, to: str, subject: str, body: str
) -> str | None:
    """Anota el correo y lo manda en segundo plano. Devuelve por qué no se pudo ("cooldown" o
    "daily"), o None si quedó en cola."""
    why = mailer.reserve(db, kind, to)
    if why is None:
        background.add_task(mailer.deliver, to, subject, body)
    return why


def start_session(response: Response, user: User, remember: bool = True) -> None:
    """Abre la sesión. Con `remember` dura 30 días y la cookie queda en el aparato; sin él dura 12
    horas y la cookie (sin vencimiento) se borra al cerrar el navegador."""
    try:
        token = create_token(user.id, remember)
    except SessionConfigError:
        raise HTTPException(status_code=503, detail="La sesión no está configurada") from None
    response.set_cookie(
        COOKIE_NAME,
        token,
        max_age=REMEMBER_DAYS * 24 * 3600 if remember else None,
        httponly=True,  # el JavaScript de la página no puede leerla
        samesite="lax",
        secure=cookie_secure(),
        path="/",
    )


@router.post("/register", response_model=MessageOut, status_code=202)
def register(
    data: RegisterIn, background: BackgroundTasks, db: Session = Depends(get_db)
) -> MessageOut:
    """Pide crear la cuenta (decisión 81): el usuario NO se crea hasta que verifica el correo.

    Guarda un registro pendiente con el hash de la contraseña y manda un código de 6 números (decisión 168).
    Volver a registrarse con el mismo correo reemplaza el pedido anterior.
    """
    require_mail()
    if db.scalar(select(User).where(User.email == data.email)) is not None:
        raise HTTPException(status_code=409, detail="Ese email ya está registrado")
    code = new_code()
    subject, body = mailer.verification_text(code)
    why = queue_mail(background, db, "verify", data.email, subject, body)
    if why == "cooldown":
        raise HTTPException(status_code=429, detail="Esperá un minuto antes de pedir otro correo")
    if why == "daily":
        raise HTTPException(
            status_code=429, detail="Se llegó al tope de correos de hoy: probá de nuevo mañana"
        )
    # De paso, los pedidos viejos que nadie confirmó (así la tabla no crece).
    db.execute(
        delete(PendingRegistration).where(
            (PendingRegistration.email == data.email)
            | (
                PendingRegistration.created_at
                < datetime.now(timezone.utc) - timedelta(hours=PENDING_HOURS)
            )
        )
    )
    pending = PendingRegistration(
        email=data.email, name=data.name, password_hash=hash_password(data.password)
    )
    give_code(pending, code)
    db.add(pending)
    db.commit()
    return MessageOut(message="Te mandamos un código para confirmar tu correo. Mirá también en spam.")


@router.post("/verify", response_model=UserOut)
def verify(
    data: EmailCodeIn, request: Request, response: Response, db: Session = Depends(get_db)
) -> User:
    """Confirma el correo: recién ahora se crea la cuenta, y la sesión queda iniciada."""
    pending = db.scalar(select(PendingRegistration).where(PendingRegistration.email == data.email))
    require_code(db, request, pending, data.email, data.code)
    if db.scalar(select(User).where(User.email == pending.email)) is not None:
        db.delete(pending)
        db.commit()
        raise HTTPException(status_code=409, detail="Ese email ya está registrado")
    user = User(
        email=pending.email,
        password_hash=pending.password_hash,
        name=pending.name,
        email_verified_at=datetime.now(timezone.utc),
    )
    db.add(user)
    db.delete(pending)
    db.flush()
    start_session(response, user)
    db.commit()
    return user


@router.post("/resend-verification", response_model=MessageOut, status_code=202)
def resend_verification(
    data: EmailIn, background: BackgroundTasks, db: Session = Depends(get_db)
) -> MessageOut:
    """Manda otro código de verificación; el anterior deja de valer. Responde siempre lo mismo: no dice si el correo existe."""
    require_mail()
    pending = db.scalar(select(PendingRegistration).where(PendingRegistration.email == data.email))
    if pending is not None:
        code = new_code()
        subject, body = mailer.verification_text(code)
        if queue_mail(background, db, "verify", data.email, subject, body) is None:
            give_code(pending, code)
        db.commit()
    return MessageOut(message=SENT)


@router.post("/forgot-password", response_model=MessageOut, status_code=202)
def forgot_password(
    data: EmailIn, background: BackgroundTasks, db: Session = Depends(get_db)
) -> MessageOut:
    """Manda el código para elegir una contraseña nueva a un correo verificado (decisión 81).

    Responde siempre lo mismo, exista o no la cuenta, y los topes también callan: así no se puede
    averiguar qué correos están registrados.
    """
    require_mail()
    user = db.scalar(select(User).where(User.email == data.email))
    if user is not None and user.email_verified_at is not None:
        code = new_code()
        subject, body = mailer.reset_text(code)
        if queue_mail(background, db, "reset", user.email, subject, body) is None:
            # Un código nuevo anula los anteriores sin usar.
            db.execute(
                delete(PasswordReset).where(
                    PasswordReset.user_id == user.id, PasswordReset.used_at.is_(None)
                )
            )
            reset = PasswordReset(user_id=user.id)
            give_code(reset, code)
            db.add(reset)
        db.commit()
    return MessageOut(message=SENT)


@router.post("/reset-password", status_code=204)
def reset_password(
    data: ResetPasswordIn, request: Request, db: Session = Depends(get_db)
) -> None:
    """Fija la contraseña nueva con el código del correo. Sirve una sola vez, vence a los 15 minutos y
    cierra todas las sesiones abiertas (`password_changed_at`). No inicia sesión."""
    reset = db.scalar(
        select(PasswordReset)
        .join(User, User.id == PasswordReset.user_id)
        .where(User.email == data.email, PasswordReset.used_at.is_(None))
        .order_by(PasswordReset.id.desc())
        .limit(1)
    )
    require_code(db, request, reset, data.email, data.code)
    user = db.get(User, reset.user_id)
    now = datetime.now(timezone.utc)
    user.password_hash = hash_password(data.new_password)
    user.password_changed_at = now
    reset.used_at = now
    db.commit()


@router.post("/login", response_model=UserOut)
def login(
    data: LoginIn, request: Request, response: Response, db: Session = Depends(get_db)
) -> User:
    ip = client_ip(request)
    # Antes de verificar nada: quien ya se pasó de intentos no gasta el hash lento ni sigue probando.
    if too_many_failures(db, data.email, ip):
        raise HTTPException(status_code=429, detail=TOO_MANY_LOGINS)
    user = db.scalar(select(User).where(User.email == data.email))
    if user is None:
        burn_time()
        record_failure(db, data.email, ip)
        raise HTTPException(status_code=401, detail=BAD_LOGIN)
    if not verify_password(data.password, user.password_hash):
        record_failure(db, data.email, ip)
        raise HTTPException(status_code=401, detail=BAD_LOGIN)
    clear_failures(db, data.email)
    start_session(response, user, data.remember)
    return user


@router.put("/password", status_code=204)
def change_password(
    data: ChangePasswordIn,
    request: Request,
    response: Response,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    """Cambia la contraseña (decisión 80). Pide la actual; la nueva sigue las reglas del registro.

    Cierra las sesiones de los demás aparatos (`password_changed_at`) y deja abierta esta con una
    cookie nueva. Responde 400 y no 401 si la actual está mal: un 401 cerraría la sesión en pantalla.
    """
    if not verify_password(data.current_password, user.password_hash):
        raise HTTPException(status_code=400, detail="La contraseña actual no es correcta")
    if data.new_password == data.current_password:
        raise HTTPException(
            status_code=400, detail="La contraseña nueva tiene que ser distinta de la actual"
        )
    user.password_hash = hash_password(data.new_password)
    # Un segundo de margen hacia atrás no hace falta: la cookie nueva se emite en este mismo segundo
    # o después, y solo valen las emitidas desde ese segundo.
    user.password_changed_at = datetime.now(timezone.utc)
    # La cookie nueva dura lo mismo que la que tenía: si no se pidió "Recordarme", tampoco ahora.
    start_session(response, user, is_remembered(request.cookies.get(COOKIE_NAME)))
    db.commit()


@router.post("/change-email", response_model=MessageOut, status_code=202)
def change_email(
    data: ChangeEmailIn,
    background: BackgroundTasks,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MessageOut:
    """Pide cambiar el correo: manda un código al correo NUEVO y la cuenta sigue con el viejo hasta
    que se escriba. Pide la contraseña. Responde 400 y no 401 si está mal: un 401 cerraría la sesión."""
    require_mail()
    if not verify_password(data.password, user.password_hash):
        raise HTTPException(status_code=400, detail="La contraseña no es correcta")
    if data.new_email == user.email:
        raise HTTPException(status_code=400, detail="Ese ya es tu correo")
    if db.scalar(select(User).where(User.email == data.new_email)) is not None:
        raise HTTPException(status_code=409, detail="Ese email ya está registrado")
    code = new_code()
    subject, body = mailer.change_email_text(code)
    why = queue_mail(background, db, "change_email", data.new_email, subject, body)
    if why == "cooldown":
        raise HTTPException(status_code=429, detail="Esperá un minuto antes de pedir otro correo")
    if why == "daily":
        raise HTTPException(
            status_code=429, detail="Se llegó al tope de correos de hoy: probá de nuevo mañana"
        )
    # Un pedido nuevo anula el anterior sin confirmar.
    db.execute(delete(EmailChange).where(EmailChange.user_id == user.id))
    change = EmailChange(user_id=user.id, new_email=data.new_email)
    give_code(change, code)
    db.add(change)
    db.commit()
    return MessageOut(message="Te mandamos un código al correo nuevo. Tu correo cambia cuando lo escribas.")


@router.post("/resend-email-change", response_model=MessageOut, status_code=202)
def resend_email_change(
    background: BackgroundTasks,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MessageOut:
    """Manda otro código al correo nuevo del cambio que ya se pidió; el anterior deja de valer."""
    require_mail()
    change = db.scalar(select(EmailChange).where(EmailChange.user_id == user.id))
    if change is not None:
        code = new_code()
        subject, body = mailer.change_email_text(code)
        if queue_mail(background, db, "change_email", change.new_email, subject, body) is None:
            give_code(change, code)
        db.commit()
    return MessageOut(message=SENT)


@router.post("/confirm-email-change", status_code=204)
def confirm_email_change(
    data: CodeIn,
    request: Request,
    response: Response,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    """Confirma el correo nuevo con el código que le llegó. Sirve una sola vez, vence a los 15 minutos y
    cierra todas las sesiones, también esta (`password_changed_at`): se entra con el correo nuevo."""
    change = db.scalar(select(EmailChange).where(EmailChange.user_id == user.id))
    require_code(db, request, change, user.email, data.code)
    now = datetime.now(timezone.utc)
    if db.scalar(select(User).where(User.email == change.new_email)) is not None:
        db.delete(change)
        db.commit()
        raise HTTPException(status_code=409, detail="Ese email ya está registrado")
    user.email = change.new_email
    user.email_verified_at = now
    user.password_changed_at = now
    db.delete(change)
    db.commit()
    response.delete_cookie(COOKIE_NAME, path="/")


@router.delete("/account", status_code=204)
def delete_account(
    data: DeleteAccountIn,
    response: Response,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    """Borra la cuenta y todo lo suyo, al instante y sin vuelta atrás. Pide la contraseña.

    Las filas de `ai_calls` quedan (cuentan para los topes de Gemini) sin dueño. Responde 400 y no
    401 si la contraseña está mal: un 401 cerraría la sesión en pantalla.
    """
    if not verify_password(data.password, user.password_hash):
        raise HTTPException(status_code=400, detail="La contraseña no es correcta")
    db.execute(delete(PendingRegistration).where(PendingRegistration.email == user.email))
    db.delete(user)
    db.commit()
    response.delete_cookie(COOKIE_NAME, path="/")


@router.post("/logout", status_code=204)
def logout(response: Response) -> None:
    response.delete_cookie(COOKIE_NAME, path="/")


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)) -> User:
    return user
