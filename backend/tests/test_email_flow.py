"""Verificar el correo para crear la cuenta y recuperar la contraseña (decisiones 81 y 168)."""

import hashlib
from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from app import email_codes, login_limit, mailer
from app.main import app
from app.models import EmailLog, PasswordReset, PendingRegistration, User
from app.security import COOKIE_NAME
from tests.test_change_password import sesion_vieja
from tests.test_auth import (  # noqa: F401  (fixture y ayudantes)
    ANA,
    BETO,
    OUTBOX,
    cliente,
    registrar,
    codigo_del_ultimo_correo,
)

NUEVA = "una-clave-nueva-larga"


@pytest.fixture(autouse=True)
def sin_espera_entre_correos(request, monkeypatch):
    """Casi todos los tests piden varios correos seguidos a la misma dirección: se les quita la
    espera de un minuto. Solo el test de la espera la deja puesta."""
    if "un_correo_por_minuto" not in request.node.name:
        monkeypatch.setattr(mailer, "COOLDOWN", timedelta(0))


def sin_espera(monkeypatch):
    """Para pedir varios correos seguidos a la misma dirección sin esperar el minuto."""
    monkeypatch.setattr(mailer, "COOLDOWN", timedelta(0))


def verificar(cliente, codigo, email=ANA["email"]):
    return cliente.post("/auth/verify", json={"email": email, "code": codigo})


def distinto(codigo: str) -> str:
    """Un código equivocado: el mismo con el último número cambiado."""
    return codigo[:-1] + str((int(codigo[-1]) + 1) % 10)


def pedir(cliente, datos=ANA):
    return cliente.post("/auth/register", json=datos)


# --- registro pendiente y verificación ---


def test_registrarse_no_crea_el_usuario_ni_inicia_sesion(cliente):
    respuesta = pedir(cliente)

    assert respuesta.status_code == 202
    assert "set-cookie" not in respuesta.headers
    assert cliente.get("/auth/me").status_code == 401
    with cliente.session() as db:
        assert db.scalar(select(User)) is None
        assert db.scalar(select(PendingRegistration)).email == ANA["email"]


def test_manda_un_correo_con_el_codigo_al_correo_indicado(cliente):
    pedir(cliente)

    assert len(OUTBOX) == 1
    para, asunto, cuerpo = OUTBOX[0]
    assert para == ANA["email"]
    assert "Confirmá" in asunto
    assert codigo_del_ultimo_correo() in cuerpo
    assert codigo_del_ultimo_correo() not in asunto  # se vería en la pantalla bloqueada
    assert "http" not in cuerpo


def test_la_base_guarda_el_hash_del_codigo_y_no_el_codigo(cliente):
    pedir(cliente)
    codigo = codigo_del_ultimo_correo()

    with cliente.session() as db:
        pendiente = db.scalar(select(PendingRegistration))
    assert len(pendiente.token_hash) == 64
    # Un hash común de 6 números se revierte probando el millón: va con la clave del servidor.
    assert pendiente.token_hash != hashlib.sha256(codigo.encode()).hexdigest()
    assert ANA["password"] not in pendiente.password_hash and pendiente.password_hash.startswith("$argon2")


def test_escribir_el_codigo_crea_la_cuenta_verificada_e_inicia_la_sesion(cliente):
    pedir(cliente)

    respuesta = verificar(cliente, codigo_del_ultimo_correo())

    assert respuesta.status_code == 200
    assert respuesta.json()["email"] == ANA["email"]
    assert cliente.get("/auth/me").status_code == 200
    with cliente.session() as db:
        usuario = db.scalar(select(User))
        assert usuario.email_verified_at is not None
        assert db.scalar(select(PendingRegistration)) is None


def test_el_codigo_sirve_una_sola_vez(cliente):
    pedir(cliente)
    codigo = codigo_del_ultimo_correo()
    assert verificar(cliente, codigo).status_code == 200

    assert verificar(TestClient(app), codigo).status_code == 400


def test_un_codigo_vencido_o_con_otro_formato_no_sirve(cliente):
    pedir(cliente)
    with cliente.session() as db:
        db.scalar(select(PendingRegistration)).expires_at = datetime.now(timezone.utc) - timedelta(minutes=1)
        db.commit()

    assert verificar(cliente, codigo_del_ultimo_correo()).status_code == 400
    for mal in ("12345", "1234567", "12a456", "١٢٣٤٥٦", ""):
        assert verificar(cliente, mal).status_code == 422


def test_el_codigo_vale_15_minutos(cliente):
    pedir(cliente)
    with cliente.session() as db:
        vence = db.scalar(select(PendingRegistration)).expires_at.replace(tzinfo=timezone.utc)
    falta = vence - datetime.now(timezone.utc)
    assert timedelta(minutes=14) < falta <= timedelta(minutes=15)


def test_a_los_5_intentos_el_codigo_deja_de_servir_y_otro_nuevo_si(cliente):
    pedir(cliente)
    codigo = codigo_del_ultimo_correo()
    for _ in range(email_codes.MAX_ATTEMPTS):
        assert verificar(cliente, distinto(codigo)).status_code == 400

    assert verificar(cliente, codigo).status_code == 400  # ni siquiera el correcto

    cliente.post("/auth/resend-verification", json={"email": ANA["email"]})
    assert verificar(cliente, codigo_del_ultimo_correo()).status_code == 200


def test_equivocarse_4_veces_no_impide_acertar(cliente):
    pedir(cliente)
    codigo = codigo_del_ultimo_correo()
    for _ in range(email_codes.MAX_ATTEMPTS - 1):
        verificar(cliente, distinto(codigo))

    assert verificar(cliente, codigo).status_code == 200


def test_una_ip_con_demasiados_codigos_mal_se_bloquea_sin_trabar_el_login(cliente, monkeypatch):
    registrar(cliente, BETO)
    pedir(cliente)
    monkeypatch.setattr(login_limit, "MAX_CODES_PER_IP", 3)
    monkeypatch.setattr(login_limit, "MAX_PER_IP", 3)
    for _ in range(3):
        assert verificar(cliente, "000000", "nadie@example.com").status_code == 400

    assert verificar(cliente, codigo_del_ultimo_correo()).status_code == 429
    entrar = cliente.post("/auth/login", json={"email": BETO["email"], "password": BETO["password"]})
    assert entrar.status_code == 200


def test_el_codigo_de_una_persona_no_sirve_para_otra(cliente):
    pedir(cliente, ANA)
    de_ana = codigo_del_ultimo_correo()
    pedir(cliente, BETO)

    assert verificar(cliente, distinto(codigo_del_ultimo_correo()), BETO["email"]).status_code == 400
    assert verificar(cliente, de_ana, "nadie@example.com").status_code == 400
    assert verificar(cliente, de_ana).json()["email"] == ANA["email"]


def test_con_el_codigo_vencido_se_puede_pedir_otro(cliente):
    pedir(cliente)
    with cliente.session() as db:
        db.scalar(select(PendingRegistration)).expires_at = datetime.now(timezone.utc) - timedelta(hours=1)
        db.commit()
    pedir(cliente, BETO)  # la limpieza de paso no se lleva el pedido de Ana

    cliente.post("/auth/resend-verification", json={"email": ANA["email"]})

    assert verificar(cliente, codigo_del_ultimo_correo()).status_code == 200


def test_volver_a_registrarse_reemplaza_el_pedido_anterior(cliente, monkeypatch):
    sin_espera(monkeypatch)
    pedir(cliente)
    viejo = codigo_del_ultimo_correo()

    pedir(cliente, {**ANA, "name": "Ana Nueva"})

    assert verificar(cliente, viejo).status_code == 400
    assert verificar(cliente, codigo_del_ultimo_correo()).json()["name"] == "Ana Nueva"


def test_no_se_puede_registrar_un_correo_que_ya_tiene_cuenta(cliente):
    registrar(cliente)
    assert pedir(TestClient(app)).status_code == 409


def test_reenviar_el_codigo_deja_valido_solo_el_nuevo(cliente, monkeypatch):
    sin_espera(monkeypatch)
    pedir(cliente)
    viejo = codigo_del_ultimo_correo()

    respuesta = cliente.post("/auth/resend-verification", json={"email": ANA["email"]})

    assert respuesta.status_code == 202 and len(OUTBOX) == 2
    assert verificar(cliente, viejo).status_code == 400
    assert verificar(cliente, codigo_del_ultimo_correo()).status_code == 200


def test_reenviar_responde_igual_para_un_correo_desconocido(cliente):
    pedir(cliente)
    conocido = cliente.post("/auth/resend-verification", json={"email": ANA["email"]})
    desconocido = cliente.post("/auth/resend-verification", json={"email": "nadie@example.com"})

    assert conocido.status_code == desconocido.status_code == 202
    assert conocido.json() == desconocido.json()


# --- sin configuración y topes ---


def test_sin_configurar_el_envio_no_se_crea_nada(cliente, monkeypatch):
    monkeypatch.delenv("SMTP_HOST")

    assert pedir(cliente).status_code == 503
    assert cliente.post("/auth/forgot-password", json={"email": ANA["email"]}).status_code == 503
    assert OUTBOX == []
    with cliente.session() as db:
        assert db.scalar(select(PendingRegistration)) is None


def test_un_correo_por_minuto_a_la_misma_direccion(cliente):
    assert pedir(cliente).status_code == 202

    segundo = pedir(cliente)

    assert segundo.status_code == 429
    assert len(OUTBOX) == 1


def test_el_tope_diario_corta_los_correos(cliente, monkeypatch):
    monkeypatch.setenv("EMAIL_DAILY_LIMIT", "1")
    assert pedir(cliente).status_code == 202

    otro = pedir(TestClient(app), BETO)

    assert otro.status_code == 429
    assert len(OUTBOX) == 1
    with cliente.session() as db:
        assert len(list(db.scalars(select(EmailLog)))) == 1


def test_sin_tope_diario_configurado_no_se_envia(cliente, monkeypatch):
    monkeypatch.delenv("EMAIL_DAILY_LIMIT")
    assert pedir(cliente).status_code == 503


# --- recuperar la contraseña ---


def olvide(cliente, email=ANA["email"]):
    return cliente.post("/auth/forgot-password", json={"email": email})


def test_olvide_manda_el_codigo_al_correo_verificado(cliente):
    registrar(cliente)
    OUTBOX.clear()

    respuesta = olvide(TestClient(app))

    assert respuesta.status_code == 202
    assert len(OUTBOX) == 1 and OUTBOX[0][0] == ANA["email"]
    assert codigo_del_ultimo_correo()


def test_olvide_responde_igual_exista_o_no_la_cuenta(cliente, monkeypatch):
    sin_espera(monkeypatch)
    registrar(cliente)
    OUTBOX.clear()
    existe = olvide(TestClient(app))
    no_existe = olvide(TestClient(app), "nadie@example.com")

    assert existe.status_code == no_existe.status_code == 202
    assert existe.json() == no_existe.json()
    assert [c[0] for c in OUTBOX] == [ANA["email"]]  # al desconocido no se le manda nada


def test_a_un_correo_sin_verificar_no_se_le_manda_el_codigo(cliente):
    registrar(cliente)
    with cliente.session() as db:
        db.scalar(select(User)).email_verified_at = None
        db.commit()
    OUTBOX.clear()

    assert olvide(TestClient(app)).status_code == 202
    assert OUTBOX == []


def restablecer(cliente, codigo, nueva=NUEVA, email=ANA["email"]):
    datos = {"email": email, "code": codigo, "new_password": nueva}
    return cliente.post("/auth/reset-password", json=datos)


def test_el_codigo_permite_elegir_una_contrasena_nueva(cliente):
    registrar(cliente)
    OUTBOX.clear()
    olvide(TestClient(app))

    respuesta = restablecer(TestClient(app), codigo_del_ultimo_correo())

    assert respuesta.status_code == 204
    otro = TestClient(app)
    assert otro.post("/auth/login", json={"email": ANA["email"], "password": NUEVA}).status_code == 200
    assert otro.post("/auth/login", json={"email": ANA["email"], "password": ANA["password"]}).status_code == 401


def test_restablecer_no_inicia_sesion_y_cierra_las_abiertas(cliente):
    registrar(cliente)
    with cliente.session() as db:
        usuario_id = db.scalar(select(User)).id
    # Una sesión de hace un rato (si no, nace en el mismo segundo del cambio y todavía vale).
    cliente.cookies.set(COOKIE_NAME, sesion_vieja(usuario_id))
    assert cliente.get("/auth/me").status_code == 200
    OUTBOX.clear()
    olvide(TestClient(app))
    anonimo = TestClient(app)

    restablecer(anonimo, codigo_del_ultimo_correo())

    assert anonimo.get("/auth/me").status_code == 401  # no quedó con sesión
    assert cliente.get("/auth/me").status_code == 401  # y la sesión vieja se cerró


def test_el_codigo_de_recuperacion_sirve_una_sola_vez(cliente):
    registrar(cliente)
    OUTBOX.clear()
    olvide(TestClient(app))
    codigo = codigo_del_ultimo_correo()
    assert restablecer(TestClient(app), codigo).status_code == 204

    assert restablecer(TestClient(app), codigo, "otra-clave-larga-2").status_code == 400


def test_el_codigo_de_recuperacion_vence(cliente):
    registrar(cliente)
    OUTBOX.clear()
    olvide(TestClient(app))
    with cliente.session() as db:
        db.scalar(select(PasswordReset)).expires_at = datetime.now(timezone.utc) - timedelta(minutes=1)
        db.commit()

    assert restablecer(TestClient(app), codigo_del_ultimo_correo()).status_code == 400


def test_pedir_otro_codigo_anula_el_anterior(cliente, monkeypatch):
    sin_espera(monkeypatch)
    registrar(cliente)
    OUTBOX.clear()
    olvide(TestClient(app))
    primero = codigo_del_ultimo_correo()
    olvide(TestClient(app))

    assert restablecer(TestClient(app), primero).status_code == 400
    assert restablecer(TestClient(app), codigo_del_ultimo_correo()).status_code == 204


def test_la_contrasena_nueva_sigue_las_reglas_y_un_codigo_inventado_no_sirve(cliente):
    registrar(cliente)
    OUTBOX.clear()
    olvide(TestClient(app))
    codigo = codigo_del_ultimo_correo()

    assert restablecer(TestClient(app), codigo, "corta").status_code == 422
    assert restablecer(TestClient(app), distinto(codigo)).status_code == 400
    assert restablecer(TestClient(app), codigo).status_code == 204  # un intento fallido no lo gasta


def test_la_base_guarda_el_hash_del_codigo_de_recuperacion(cliente):
    registrar(cliente)
    OUTBOX.clear()
    olvide(TestClient(app))
    codigo = codigo_del_ultimo_correo()

    with cliente.session() as db:
        guardado = db.scalar(select(PasswordReset)).token_hash
    assert len(guardado) == 64 and guardado != hashlib.sha256(codigo.encode()).hexdigest()


def test_a_los_5_intentos_no_se_puede_restablecer(cliente):
    registrar(cliente)
    OUTBOX.clear()
    olvide(TestClient(app))
    codigo = codigo_del_ultimo_correo()
    for _ in range(email_codes.MAX_ATTEMPTS):
        assert restablecer(TestClient(app), distinto(codigo)).status_code == 400

    assert restablecer(TestClient(app), codigo).status_code == 400


def test_restablecer_responde_igual_exista_o_no_la_cuenta(cliente):
    registrar(cliente)
    olvide(TestClient(app))
    codigo = codigo_del_ultimo_correo()
    existe = restablecer(TestClient(app), distinto(codigo))
    no_existe = restablecer(TestClient(app), codigo, email="nadie@example.com")

    assert existe.status_code == no_existe.status_code == 400
    assert existe.json() == no_existe.json()
