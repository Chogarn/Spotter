"""Rutinas: crearlas con su nombre automático."""

from datetime import date

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.enums import Goal, Level, RoutineSplit
from app.models import Routine

GOAL_LABEL = {
    Goal.MASA: "Masa",
    Goal.FUERZA: "Fuerza",
    Goal.PERDER_GRASA: "Perder grasa",
    Goal.MANTENERME_ACTIVO: "Mantenerme activo",
}


def auto_name(goal: Goal | None, start: date, taken: set[str]) -> str:
    """"Fuerza · desde el 9/10", o "Rutina manual · ..." si no tiene objetivo; si ya existe uno igual, le suma el número: "... 2", "... 3"."""
    base = f"{GOAL_LABEL[goal] if goal else 'Rutina manual'} · desde el {start.day}/{start.month}"
    if base not in taken:
        return base
    number = 2
    while f"{base} {number}" in taken:
        number += 1
    return f"{base} {number}"


def create_routine(
    db: Session, user_id: int, goal: Goal | None, level: Level | None, days: int | None = None,
    minutes: int | None = None, split: RoutineSplit | None = None,
) -> Routine:
    """Crea la rutina con nombre automático. No hace commit."""
    taken = set(db.scalars(select(Routine.name).where(Routine.user_id == user_id)))
    routine = Routine(
        user_id=user_id,
        goal=goal,
        level=level,
        days_per_week=days,
        session_minutes=minutes,
        split_type=split,
        name=auto_name(goal, date.today(), taken),
    )
    db.add(routine)
    db.flush()
    return routine
