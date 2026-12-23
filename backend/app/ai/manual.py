"""La rutina que arma la persona (decisión 160), sin IA y sin llamadas a Gemini.

Se convierte en una `RoutineProposal` común, con las etiquetas del catálogo: así usa la misma
vista previa, el mismo "Aceptar" y el mismo historial que una rutina de la IA.
"""

from app.ai.catalog import MUSCLE_TEXT, CatalogExercise, how_to_text, load_catalog
from app.ai.history import load_step
from app.ai.retrieve import LEVEL_ORDER
from app.ai.routine import DayProposal, ExerciseProposal, RoutineProposal, SetProposal
from app.ai.rules import GROUP_VOLUME, Issue, split_issues, validate_routine
from app.ai.splits import compatible_splits
from app.enums import ExerciseKind, ExerciseRegion, Goal, Level, Muscle, RoutineSplit
from app.schemas import ManualDayIn, ManualExerciseIn

MAX_MUSCLES_IN_TITLE = 3


class ManualError(Exception):
    """La rutina armada a mano no se puede guardar."""


def selectable(level: Level) -> list[CatalogExercise]:
    """Los ejercicios que la persona puede elegir: los del catálogo, de su nivel o menor."""
    return [c for c in load_catalog() if LEVEL_ORDER[c.level] <= LEVEL_ORDER[level]]


def weight_step(exercise: CatalogExercise) -> float | None:
    """De a cuánto sube el peso. None si no se le carga un peso (cardio, isométricos, peso corporal)."""
    step = load_step(exercise) if exercise.kind == ExerciseKind.STRENGTH else None
    return None if step is None else float(step)


def _exercise(item: ManualExerciseIn, catalog: dict[str, CatalogExercise]) -> ExerciseProposal:
    found = catalog.get(item.catalog_id)
    if found is None:
        raise ManualError("Hay un ejercicio que no está en el catálogo o es de un nivel más alto")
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


def build_routine(days: list[ManualDayIn], level: Level) -> RoutineProposal:
    catalog = {c.id: c for c in selectable(level)}
    built = []
    for number, day in enumerate(days, start=1):
        ids = [e.catalog_id for e in day.exercises]
        if len(ids) != len(set(ids)):
            raise ManualError(f"El Día {number} tiene un ejercicio repetido")
        exercises = [_exercise(e, catalog) for e in day.exercises]
        built.append(DayProposal(title=_title(exercises), exercises=exercises))
    return RoutineProposal(days=built)


def manual_warnings(routine: RoutineProposal, goal: Goal, level: Level) -> list[Issue]:
    """Las reglas de siempre, pero todas como aviso (decisión 160).

    Los avisos de volumen por grupo se juntan en uno o dos: a mano pueden salir los seis a la vez.
    El de los pesos que faltan no va: es una corrección para la IA y acá el peso es opcional.
    """
    result = validate_routine(routine, goal, level)
    issues = [i for i in result.errors + result.warnings if i.muscle is None and i.rule != "Peso"]
    volume = GROUP_VOLUME.get(goal)
    if volume is None:
        return issues
    rule, low, high = volume
    grouped = [i for i in result.warnings if i.muscle is not None and i.sets]  # 0 series: lo dice R1

    def listed(items: list[Issue]) -> str:
        return ", ".join(f"{MUSCLE_TEXT[i.muscle]} ({i.sets:g})".replace(".", ",") for i in items)

    below = [i for i in grouped if i.sets < low]
    above = [i for i in grouped if i.sets > high]
    if below:
        issues.append(Issue(rule, f"Con menos de {low} series por semana: {listed(below)}."))
    if above:
        issues.append(Issue(rule, f"Con más de {high} series por semana: {listed(above)}."))
    return issues


def infer_split(routine: RoutineProposal, goal: Goal, level: Level) -> RoutineSplit | None:
    """La estructura que siguen los días, si es una de las conocidas. Sirve para que la semana 2
    la traiga marcada; si no coincide con ninguna queda vacía."""
    for split in compatible_splits(len(routine.days), level, goal):
        if not split_issues(routine, split):
            return split
    return None
