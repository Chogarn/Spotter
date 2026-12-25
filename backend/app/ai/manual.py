"""La rutina que arma la persona (decisiones 160 y 162), sin IA en ninguna de sus semanas.

Se convierte en una `RoutineProposal` común, con las etiquetas del catálogo: así usa la misma
vista previa, el mismo "Aceptar" y el mismo historial que una rutina de la IA.
"""

from collections import Counter
from dataclasses import dataclass

from app.ai.catalog import MUSCLE_TEXT, CatalogExercise, find, how_to_text, load_catalog
from app.ai.history import load_step
from app.ai.retrieve import LEVEL_ORDER
from app.ai.routine import DayProposal, ExerciseProposal, RoutineProposal, SetProposal
from app.ai.rules import (
    BIG_GROUPS,
    CAPPED_COMPLEMENT,
    CARDIO_DAY_MAX,
    CARDIO_DAY_MIN,
    GROUP_VOLUME,
    MAX_COMPLEMENT_SETS_PER_DAY,
    MAX_SETS_PER_MUSCLE_DAY,
    MAX_SPREAD_BETWEEN_DAYS,
    MAX_SPREAD_PER_MUSCLE,
    MIN_DAYS_PER_BIG_GROUP,
    MIN_EXERCISES_PER_DAY,
    SETS_PER_EXERCISE,
    STRENGTH_KINDS,
    VOLUME_GOALS,
    Issue,
    day_label,
    cardio_day_issues,
    counted_exercises,
    day_cardio_minutes,
    days_off_reference,
    direct_sets_by_day,
    reference_minutes,
    split_issues,
    validate_routine,
)
from app.ai.splits import compatible_splits
from app.enums import ExerciseKind, ExerciseRegion, Goal, Level, Muscle, RoutineSplit
from app.models import SetEntry, WeekPlan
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


def _days(items: list[tuple[int, object]]) -> str:
    return ", ".join(f"Día {number} ({value})" for number, value in items)


def _distribution_warnings(routine: RoutineProposal) -> list[Issue]:
    """El reparto (decisión 90), con los mismos límites que `distribution_issues` pero un aviso por
    problema y no uno por músculo."""
    strength = [
        (number, sets) for number, sets in zip(day_label(routine), direct_sets_by_day(routine), strict=True)
    ]
    once, uneven, over = [], [], []
    for muscle in BIG_GROUPS:
        name = MUSCLE_TEXT[muscle]
        worked = [sets[muscle] for _, sets in strength if sets.get(muscle, 0) > 0]
        if not worked:
            continue
        if max(worked) > MAX_SETS_PER_MUSCLE_DAY:
            over.append(name)
        if len(strength) >= 3 and len(worked) < MIN_DAYS_PER_BIG_GROUP:
            once.append(name)
        elif max(worked) - min(worked) > MAX_SPREAD_PER_MUSCLE:
            uneven.append(name)

    messages = []
    if once:
        messages.append(
            f"Se trabajan un solo día: {', '.join(once)}. Conviene repartirlos en al menos "
            f"{MIN_DAYS_PER_BIG_GROUP} días."
        )
    if uneven:
        messages.append(f"Con series desparejas entre los días: {', '.join(uneven)}.")
    if over:
        messages.append(f"Con más de {MAX_SETS_PER_MUSCLE_DAY} series en un mismo día: {', '.join(over)}.")
    totals = [(number, sum(sets.get(m, 0) for m in BIG_GROUPS)) for number, sets in strength]
    if totals:
        most, least = max(totals, key=lambda x: x[1]), min(totals, key=lambda x: x[1])
        if most[1] - least[1] > MAX_SPREAD_BETWEEN_DAYS:
            messages.append(
                f"Hay días mucho más cargados que otros: Día {most[0]} ({most[1]} series de músculos "
                f"grandes) y Día {least[0]} ({least[1]})."
            )
    small = [(number, sum(sets.get(m, 0) for m in CAPPED_COMPLEMENT)) for number, sets in strength]
    small = [(number, n) for number, n in small if n > MAX_COMPLEMENT_SETS_PER_DAY]
    if small:
        messages.append(
            f"Con más de {MAX_COMPLEMENT_SETS_PER_DAY} series de músculos chicos en el día: {_days(small)}."
        )
    return [Issue("Reparto", m) for m in messages]


def _exercise_count_warnings(routine: RoutineProposal) -> list[Issue]:
    """Decisión 126 (masa y fuerza): los días cortos en un aviso y las series en otro."""
    low, high = SETS_PER_EXERCISE
    strength_days = [
        (number, [e for e in day.exercises if e.kind in STRENGTH_KINDS], day)
        for number, day in enumerate(routine.days, start=1)
    ]
    short = [
        (number, counted_exercises(day))
        for number, exercises, day in strength_days
        if exercises and counted_exercises(day) < MIN_EXERCISES_PER_DAY
    ]
    wrong = dict.fromkeys(
        e.name for _, exercises, _ in strength_days for e in exercises if not low <= len(e.sets) <= high
    )
    issues = []
    if short:
        issues.append(
            Issue(
                "Volumen",
                f"Con menos de {MIN_EXERCISES_PER_DAY} ejercicios de fuerza, sin contar abdominales: {_days(short)}.",
            )
        )
    if wrong:
        issues.append(Issue("Volumen", f"Con menos de {low} o más de {high} series: {', '.join(wrong)}."))
    return issues


def manual_warnings(routine: RoutineProposal, goal: Goal, level: Level) -> list[Issue]:
    """Las reglas de siempre, pero todas como aviso y uno solo por tema (decisión 160).

    Las reglas miran cada día y cada músculo por separado, porque así se le corrige a la IA: a mano
    eso llena la pantalla. El de los pesos que faltan no va: acá el peso es opcional.
    """
    result = validate_routine(routine, goal, level)
    cardio_messages = set(cardio_day_issues(routine))
    grouped_rules = {"Peso", "Reparto", "Volumen", "R34"}
    issues = [
        i
        for i in result.errors + result.warnings
        if i.muscle is None and i.rule not in grouped_rules and i.message not in cardio_messages
    ]

    if goal in GROUP_VOLUME:
        rule, low, high = GROUP_VOLUME[goal]
        by_group = [i for i in result.warnings if i.muscle is not None and i.sets]  # 0 series: lo dice R1

        def listed(items: list[Issue]) -> str:
            return ", ".join(f"{MUSCLE_TEXT[i.muscle]} ({i.sets:g})".replace(".", ",") for i in items)

        below = [i for i in by_group if i.sets < low]
        above = [i for i in by_group if i.sets > high]
        if below:
            issues.append(Issue(rule, f"Con menos de {low} series por semana: {listed(below)}."))
        if above:
            issues.append(Issue(rule, f"Con más de {high} series por semana: {listed(above)}."))

    issues += _distribution_warnings(routine)
    if goal in VOLUME_GOALS:
        issues += _exercise_count_warnings(routine)

    off = days_off_reference(routine, goal, level)
    if off:
        low, high = reference_minutes(goal, level)
        reference = f"{low}" if low == high else f"{low} a {high}"
        fuerza = " de fuerza" if goal == Goal.PERDER_GRASA else ""
        issues.append(
            Issue(
                "R34",
                f"Lejos de los {reference} min{fuerza} de referencia: "
                f"{_days([(n, f'~{round(m)} min') for n, m in off])}.",
            )
        )
    if goal in (Goal.PERDER_GRASA, Goal.MANTENERME_ACTIVO) and cardio_messages:
        minutes = [(n, day_cardio_minutes(day)) for n, day in enumerate(routine.days, start=1)]
        out = [(n, f"{m} min") for n, m in minutes if not CARDIO_DAY_MIN <= m <= CARDIO_DAY_MAX]
        rule = "R17" if goal == Goal.PERDER_GRASA else "R25"
        issues.append(
            Issue(rule, f"El cardio va de {CARDIO_DAY_MIN} a {CARDIO_DAY_MAX} min por día: {_days(out)}.")
        )
    return issues


def infer_split(routine: RoutineProposal, goal: Goal, level: Level) -> RoutineSplit | None:
    """La estructura que siguen los días, si es una de las conocidas. Sirve para que la semana 2
    la traiga marcada; si no coincide con ninguna queda vacía."""
    for split in compatible_splits(len(routine.days), level, goal):
        if not split_issues(routine, split):
            return split
    return None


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


def next_week_days(
    week: WeekPlan, entries: dict[int, SetEntry], level: Level
) -> list[list[CopiedExercise]]:
    """La semana cerrada, copiada día por día para ajustarla (decisión 162): las series, repeticiones
    y descansos planificados, con el peso que levantó de verdad. La app no sube ni baja nada sola."""
    allowed = {c.id for c in selectable(level)}
    days = []
    for day in week.days:
        copied: dict[str, CopiedExercise] = {}
        for exercise in day.exercises:
            found = find(exercise.exercise.name)
            # Lo que ya no está en el catálogo no se puede guardar: queda afuera.
            if found is None or found.id not in allowed or found.id in copied or not exercise.sets:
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
