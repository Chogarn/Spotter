"""Usuario descartable para los tests de pantallas (Playwright, `frontend/e2e/`).

Crea una cuenta lista para entrenar: correo verificado, perfil completo con el aviso legal y el
consentimiento de salud aceptados, y una rutina de masa con una semana activa de 2 días chicos
(1 ejercicio del catálogo de 2 series por día, 60 s de descanso). No llama a la IA.

    python -m app.scripts.e2e_usuario crear          # imprime un JSON con correo, contraseña y semana
    python -m app.scripts.e2e_usuario borrar CORREO  # borra esa cuenta y todo lo suyo

Solo para desarrollo y el CI: se niega a correr en producción (`APP_ENV=production` o en Vercel), y
`borrar` solo acepta correos del dominio de prueba, así nunca puede tocar una cuenta real.
"""

import json
import os
import secrets
import sys
from datetime import date, datetime, timezone
from decimal import Decimal

from sqlalchemy import delete
from sqlalchemy.orm import Session

from app.ai.catalog import find
from app.ai.plan_writer import write_plan
from app.ai.routine import DayProposal, ExerciseProposal, RoutineProposal, SetProposal
from app.db import get_sessionmaker
from app.enums import Goal, Level, RoutineSplit
from app.legal import LEGAL_VERSION
from app.models import Profile, Routine, User
from app.security import hash_password

DOMINIO = "@e2e.spotter.test"
NOMBRE = "Prueba"
DESCANSO = 60
# Un ejercicio por día, con 2 series: lo justo para recorrer el día entero rápido.
EJERCICIOS = ("Press de banca con barra", "Sentadilla con barra")


def en_produccion() -> bool:
    return os.environ.get("APP_ENV", "").lower() == "production" or bool(os.environ.get("VERCEL"))


def ejercicio(nombre: str) -> ExerciseProposal:
    item = find(nombre)
    if item is None:
        raise SystemExit(f"'{nombre}' no está en el catálogo")
    return ExerciseProposal(
        name=item.name, kind=item.kind, region=item.region, direction=item.direction,
        primary_muscle=item.primary_muscle, secondary_muscles=item.secondary_muscles[:4],
        mechanic=item.mechanic, equipment=item.equipment, level=item.level,
        execution_notes=item.how_to or None, rest_seconds=DESCANSO, reason="Test de pantallas",
        sets=[SetProposal(reps=10, target_weight_kg=Decimal("40")) for _ in range(2)],
    )


def crear(db: Session) -> dict:
    email = f"e2e-{secrets.token_hex(6)}{DOMINIO}"
    password = secrets.token_urlsafe(18)
    ahora = datetime.now(timezone.utc)

    user = User(email=email, password_hash=hash_password(password), name=NOMBRE,
                email_verified_at=ahora)
    user.profile = Profile(
        age=30, birth_date=date(1995, 1, 1), weight_kg=Decimal("75"), height_cm=175, sex="masculino",
        legal_notice_accepted_at=ahora, legal_notice_version=LEGAL_VERSION,
        health_consent_at=ahora, health_consent_version=LEGAL_VERSION,
    )
    db.add(user)
    db.flush()

    routine = Routine(user_id=user.id, name="Masa · prueba", goal=Goal.MASA,
                      level=Level.INTERMEDIO, days_per_week=len(EJERCICIOS),
                      split_type=RoutineSplit.FULL_BODY)
    db.add(routine)
    dias = [DayProposal(title=f"Cuerpo completo {chr(65 + i)}", exercises=[ejercicio(nombre)])
            for i, nombre in enumerate(EJERCICIOS)]
    week = write_plan(db, user.id, RoutineProposal(days=dias), routine)
    db.commit()
    return {"email": email, "password": password, "name": NOMBRE, "week_id": week.id,
            "days": len(dias)}


def borrar(db: Session, email: str) -> int:
    if not email.endswith(DOMINIO):
        raise SystemExit(f"Solo se borran cuentas de prueba ({DOMINIO})")
    borradas = db.execute(delete(User).where(User.email == email)).rowcount
    db.commit()
    return borradas


def main(args: list[str]) -> int:
    if en_produccion():
        print("No se crean ni borran usuarios de prueba en producción.", file=sys.stderr)
        return 1
    with get_sessionmaker()() as db:
        if args[:1] == ["crear"]:
            print(json.dumps(crear(db)))
            return 0
        if args[:1] == ["borrar"] and len(args) == 2:
            print(json.dumps({"deleted": borrar(db, args[1])}))
            return 0
    print(__doc__, file=sys.stderr)
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
