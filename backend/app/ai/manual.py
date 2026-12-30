"""La rutina que arma la persona (decisiones 160, 162 y 164), sin IA en ninguna de sus semanas.

Se convierte en una `RoutineProposal` común, con las etiquetas del catálogo: así se escribe en el
plan y se lee en el historial igual que una rutina de la IA. No tiene objetivo ni nivel, y las
reglas de entrenamiento no la revisan.
"""

from collections import Counter
from dataclasses import dataclass

from app.ai.catalog import MUSCLE_TEXT, CatalogExercise, find, how_to_text, load_catalog
from app.ai.history import load_step
from app.ai.routine import DayProposal, ExerciseProposal, RoutineProposal, SetProposal
from app.enums import ExerciseKind, ExerciseRegion, Muscle
from app.models import SetEntry, WeekPlan
from app.schemas import ManualDayIn, ManualExerciseIn

MAX_MUSCLES_IN_TITLE = 3


class ManualError(Exception):
    """La rutina armada a mano no se puede guardar."""


def weight_step(exercise: CatalogExercise) -> float | None:
    """De a cuánto sube el peso. None si no se le carga un peso (cardio, isométricos, peso corporal)."""
    step = load_step(exercise) if exercise.kind == ExerciseKind.STRENGTH else None
    return None if step is None else float(step)


def _exercise(item: ManualExerciseIn, catalog: dict[str, CatalogExercise]) -> ExerciseProposal:
    found = catalog.get(item.catalog_id)
    if found is None:
        raise ManualError("Hay un ejercicio que no está en el catálogo")
    measure = {
        ExerciseKind.STRENGTH: "reps",
        ExerciseKind.CARDIO: "duration_minutes",
        ExerciseKind.ISOMETRIC: "duration_seconds",
    }[found.kind]
    limit = {"reps": 50, "duration_minutes": 180, "duration_seconds": 600}[measure]
    if item.amount > limit:
        raise ManualError(f"{found.name}: el máximo por serie es {limit}")
    is_cardio = found.kind == ExerciseKind.CARDIO
    weight = item.weight_kg if weight_step(found) is not None else None
    serie = SetProposal(**{measure: item.amount}, target_weight_kg=weight)
    return ExerciseProposal(
        name=found.name,
        kind=found.kind,
        region=found.region,
        direction=found.direction,
        primary_muscle=found.primary_muscle,
        secondary_muscles=list(found.secondary_muscles),
        mechanic=found.mechanic,
        equipment=found.equipment,
        level=found.level,
        execution_notes=how_to_text(found, None),
        rest_seconds=None if is_cardio else item.rest_seconds,
        reason="Lo elegiste vos.",
        sets=[serie] * item.sets,
    )


def _title(exercises: list[ExerciseProposal]) -> str:
    """El nombre del día sale de los músculos que trabaja: "Pecho, tríceps"."""
    strength = [e for e in exercises if e.kind != ExerciseKind.CARDIO]
    if not strength:
        return "Cardio"
    names = {**MUSCLE_TEXT, Muscle.CORE: "abdominales"}  # como se le dice en las pantallas
    muscles = list(dict.fromkeys(names[e.primary_muscle] for e in strength))
    if len(muscles) <= MAX_MUSCLES_IN_TITLE:
        return ", ".join(muscles).capitalize()
    regions = {e.region for e in strength} - {ExerciseRegion.CORE}
    if regions == {ExerciseRegion.UPPER}:
        return "Torso"
    if regions == {ExerciseRegion.LOWER}:
        return "Piernas"
    return "Cuerpo completo"


def build_routine(days: list[ManualDayIn]) -> RoutineProposal:
    catalog = {c.id: c for c in load_catalog()}
    built = []
    for number, day in enumerate(days, start=1):
        ids = [e.catalog_id for e in day.exercises]
        if len(ids) != len(set(ids)):
            raise ManualError(f"El Día {number} tiene un ejercicio repetido")
        exercises = [_exercise(e, catalog) for e in day.exercises]
        built.append(DayProposal(title=_title(exercises), exercises=exercises))
    return RoutineProposal(days=built)


@dataclass
class CopiedExercise:
    item: ManualExerciseIn
    done: list[SetEntry | None]  # lo realizado en cada serie planificada


def _start_weight(planned: float | None, done: list[SetEntry | None]) -> float | None:
    """Con qué peso arranca la semana siguiente: el que levantó en más series (si empatan, el mayor).
    Si no registró ninguno, el planificado."""
    lifted = Counter(float(e.weight_kg) for e in done if e is not None and e.weight_kg)
    if not lifted:
        return planned
    return max(lifted, key=lambda kg: (lifted[kg], kg))


def next_week_days(week: WeekPlan, entries: dict[int, SetEntry]) -> list[list[CopiedExercise]]:
    """La semana cerrada, copiada día por día para ajustarla (decisión 162): las series, repeticiones
    y descansos planificados, con el peso que levantó de verdad. La app no sube ni baja nada sola."""
    days = []
    for day in week.days:
        copied: dict[str, CopiedExercise] = {}
        for exercise in day.exercises:
            found = find(exercise.exercise.name)
            # Lo que ya no está en el catálogo no se puede guardar: queda afuera.
            if found is None or found.id in copied or not exercise.sets:
                continue
            first = exercise.sets[0]
            done = [entries.get(s.id) for s in exercise.sets]
            planned = None if first.target_weight_kg is None else float(first.target_weight_kg)
            copied[found.id] = CopiedExercise(
                ManualExerciseIn(
                    catalog_id=found.id,
                    sets=len(exercise.sets),
                    amount=first.reps or first.duration_minutes or first.duration_seconds or 1,
                    weight_kg=None if weight_step(found) is None else _start_weight(planned, done),
                    rest_seconds=exercise.rest_seconds or 0,
                ),
                done,
            )
        days.append(list(copied.values()))
    return days
