"""Lo planificado frente a lo real de la semana anterior, listo para la IA.

Las señales las calcula el CÓDIGO (no Gemini), para que no cuente mal:
Cada serie se compara primero por peso y, si el peso es igual (o no hay), por repeticiones, segundos o minutos (decisión 73).
- `superó`: más de la mitad de las series registradas pasó lo planificado y ninguna quedó corta.
- `no llegó`: más de la mitad de las series registradas quedó por debajo de lo planificado.
- `cumplió`: el resto.
- `sin registrar`: no hay nada cargado en el ejercicio (información, no un error).

El peso de la semana siguiente también lo pone el código (R9, R10, R28 y R36; decisión 163): la IA solo
dice si el comentario de cierre cuenta cansancio o dolor. Con el número ya calculado en el prompt no
alcanzaba: en las pruebas del 2026-12-25 la IA no lo usaba o subía a quien contaba cansancio.
"""

import re
import unicodedata
from dataclasses import dataclass, field
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.ai.routine import CommentEffect, RoutineProposal
from app.enums import ExerciseEquipment, ExerciseKind, LoadFeel, PainLevel, PlanStatus
from app.models import (
    ExerciseCompletion,
    PlanDay,
    PlanExercise,
    PlanSet,
    SetEntry,
    WeekPlan,
    WorkoutSession,
)

# R9 y R28: la subida de carga va de 2 % a 10 % y nunca es menos de un escalón del equipo; por encima
# de los dos se avisa.
MIN_LOAD_JUMP = Decimal("1.02")
MAX_LOAD_JUMP = Decimal("1.10")

KIND_LABEL = {
    ExerciseKind.STRENGTH: "fuerza",
    ExerciseKind.ISOMETRIC: "isométrico",
    ExerciseKind.CARDIO: "cardio",
}


def normalize(name: str) -> str:
    plain = "".join(c for c in unicodedata.normalize("NFKD", name) if not unicodedata.combining(c))
    return re.sub(r"\s+", " ", plain).strip().lower()


def _clean(text: str) -> str:
    """El nombre viene de una respuesta anterior de la IA: no puede cerrar bloques ni inventar etiquetas."""
    return re.sub(r"[<>]", "", text).strip()


@dataclass
class NextWeights:
    """El peso de cada serie en la semana siguiente, según lo que cuente el comentario de cierre."""

    normal: list[Decimal]
    tired: list[Decimal]  # con cansancio: no se sube y, si no llegó, baja un escalón (R10 y R36)
    ceiling: list[Decimal]  # con dolor: el máximo; la IA puede bajar más o cambiar el ejercicio (R31)


@dataclass
class PreviousWeek:
    text: str  # el bloque que se pega en el prompt
    has_data: bool  # alguna serie con algo registrado
    # Mayor peso realmente levantado por ejercicio (nombre normalizado), para avisar saltos.
    last_weights: dict[str, Decimal] = field(default_factory=dict)
    # El escalón de peso del equipo de cada ejercicio (nombre normalizado).
    steps: dict[str, Decimal] = field(default_factory=dict)
    # El peso de la semana siguiente por ejercicio, por día y nombre normalizado (decisión 163).
    weights: dict[tuple[int, str], "NextWeights"] = field(default_factory=dict)
    # Escribió un comentario al cerrar: sin él no hay cansancio ni dolor que interpretar.
    has_note: bool = False
    # Nombres de los ejercicios de esa semana: al continuar se pueden mantener aunque no estén
    # en el catálogo (rutinas viejas).
    exercise_names: list[str] = field(default_factory=list)


def last_closed_week(db: Session, routine_id: int) -> WeekPlan | None:
    return db.scalar(
        select(WeekPlan)
        .where(WeekPlan.routine_id == routine_id, WeekPlan.status == PlanStatus.CLOSED)
        .order_by(WeekPlan.week_start.desc(), WeekPlan.id.desc())
    )


# R36: el escalón es el salto mínimo de peso del equipo (decisión 73). Las máquinas y poleas con pila
# de placas saltan de a 5 kg; las que se cargan con discos olímpicos (prensa, hack, Smith), de a 2,5.
STEP_BY_EQUIPMENT = {
    ExerciseEquipment.BARBELL: Decimal("2.5"),
    ExerciseEquipment.DUMBBELL: Decimal("2.5"),
    ExerciseEquipment.KETTLEBELL: Decimal("4"),
    ExerciseEquipment.CABLE: Decimal("5"),
}
PLATE_LOADED_WORDS = ("prensa", "hack", "smith")


def load_step(exercise) -> Decimal | None:
    """El escalón de peso de un ejercicio, o None si no lleva pesas (peso corporal, banda, cardio)."""
    equipment = exercise.equipment
    if equipment == ExerciseEquipment.MACHINE:
        name = normalize(exercise.name)
        return Decimal("2.5") if any(w in name for w in PLATE_LOADED_WORDS) else Decimal("5")
    return STEP_BY_EQUIPMENT.get(equipment)


def suggested_drop(exercise, pairs) -> tuple[Decimal, Decimal, Decimal, Decimal] | None:
    """R36: el peso de la serie más pesada si el comentario cuenta fatiga o cargas altas.

    Es el planificado menos un escalón, o lo que realmente levantó si ya fue más bajo. Devuelve
    (sugerido, planificado, escalón, levantado), o None si el ejercicio no lleva peso.
    """
    step = load_step(exercise)
    planned = max((p.target_weight_kg for p, _ in pairs if p.target_weight_kg is not None), default=None)
    lifted = max((e.weight_kg for _, e in pairs if e is not None and e.weight_kg is not None), default=None)
    if step is None or planned is None or lifted is None:
        return None
    return min(planned - step, lifted), planned, step, lifted


def suggested_raise(exercise, pairs) -> tuple[Decimal, Decimal, Decimal] | None:
    """R9 y R28: el peso de la serie más pesada de un ejercicio superado (decisión 163).

    Es lo que realmente levantó más los escalones que hagan falta para subir al menos 2 % (casi
    siempre uno). Si subió la carga pero no llegó a las repeticiones en alguna serie, se mantiene lo
    levantado hasta que llegue. Devuelve (sugerido, levantado, escalón), o None si no lleva pesas.
    """
    step = load_step(exercise)
    done = [(p, e) for p, e in pairs if e is not None and e.weight_kg]
    # En una máquina asistida más peso es más ayuda: ahí sumar no es progresar.
    if step is None or not done or "asistid" in normalize(exercise.name):
        return None
    lifted = max(e.weight_kg for _, e in done)
    if any((_measure(e)[0] or 0) < (_measure(p)[0] or 0) for p, e in done):
        return lifted, lifted, step
    suggested = lifted + step
    while suggested < lifted * MIN_LOAD_JUMP:
        suggested += step
    return suggested, lifted, step


def next_weights(exercise, pairs) -> NextWeights | None:
    """El peso de cada serie de la semana siguiente, o None si el ejercicio no lleva pesas."""
    planned = [p.target_weight_kg if p.target_weight_kg is not None else e and e.weight_kg for p, e in pairs]
    known = [w for w in planned if w]
    if load_step(exercise) is None or not known:
        return None
    planned = [w or known[-1] for w in planned]
    same = NextWeights(planned, planned, planned)
    if "asistid" in normalize(exercise.name):
        return same  # más peso es más ayuda: ni subir ni bajar significan lo de siempre

    result = signal(pairs)
    if result == "superó" and (raised := suggested_raise(exercise, pairs)):
        suggested, lifted, _ = raised
        done = [e.weight_kg for _, e in pairs if e is not None and e.weight_kg]
        real = [e.weight_kg if e is not None and e.weight_kg else done[-1] for _, e in pairs]
        return NextWeights([w + suggested - lifted for w in real], real, real)
    if result == "no llegó" and (drop := suggested_drop(exercise, pairs)):
        suggested, top, _, _ = drop
        lower = [w - (top - suggested) for w in planned]
        if min(lower) > 0:
            return NextWeights(planned, lower, planned)
    return same


def _measure(plan_or_entry) -> tuple[int | None, str]:
    """El valor de la serie y su unidad: repeticiones, segundos o minutos."""
    if plan_or_entry.reps is not None:
        return plan_or_entry.reps, "reps"
    if plan_or_entry.duration_seconds is not None:
        return plan_or_entry.duration_seconds, "s"
    return plan_or_entry.duration_minutes, "min"


def _kg(value: Decimal | None) -> str:
    return "" if value is None else f" · {float(value):g} kg"


def signal(pairs: list[tuple[PlanSet, SetEntry | None]]) -> str:
    registered = [(p, e) for p, e in pairs if e is not None]
    if not registered:
        return "sin registrar"
    under = over = 0
    for plan, entry in registered:
        # Decisión 73: primero el peso (más peso es progresión aunque bajen las repeticiones,
        # menos peso es una pista de esfuerzo) y, si es igual o no hay peso planificado, la medida.
        if plan.target_weight_kg is not None and entry.weight_kg is not None:
            if entry.weight_kg > plan.target_weight_kg:
                over += 1
                continue
            if entry.weight_kg < plan.target_weight_kg:
                under += 1
                continue
        planned, _ = _measure(plan)
        real, _ = _measure(entry)
        if planned is None or real is None:
            continue
        under += real < planned
        over += real > planned
    total = len(registered)
    if under * 2 > total:
        return "no llegó"
    if over * 2 > total and under == 0:
        return "superó"
    return "cumplió"


def build_previous_week(db: Session, routine_id: int) -> PreviousWeek | None:
    week = last_closed_week(db, routine_id)
    if week is None:
        return None

    entries = {
        e.plan_set_id: e
        for e in db.scalars(
            select(SetEntry)
            .join(WorkoutSession, SetEntry.session_id == WorkoutSession.id)
            .join(PlanDay, WorkoutSession.plan_day_id == PlanDay.id)
            .where(PlanDay.week_plan_id == week.id, SetEntry.plan_set_id.is_not(None))
        )
    }
    # Lo que la persona marcó al terminar cada ejercicio (decisión 74), por ejercicio planificado.
    completions = {
        c.plan_exercise_id: c
        for c in db.scalars(
            select(ExerciseCompletion)
            .join(WorkoutSession, ExerciseCompletion.session_id == WorkoutSession.id)
            .join(PlanDay, WorkoutSession.plan_day_id == PlanDay.id)
            .where(PlanDay.week_plan_id == week.id)
        )
    }
    sessions = {
        s.plan_day_id: s
        for s in db.scalars(
            select(WorkoutSession)
            .join(PlanDay, WorkoutSession.plan_day_id == PlanDay.id)
            .where(PlanDay.week_plan_id == week.id)
        )
    }

    lines: list[str] = []
    has_data = False
    last_weights: dict[str, Decimal] = {}
    steps: dict[str, Decimal] = {}
    weights: dict[tuple[int, str], NextWeights] = {}
    for day in week.days:
        day_has_entries = any(
            s.id in entries for exercise in day.exercises for s in exercise.sets
        )
        session = sessions.get(day.id)
        if session is not None and session.finished_at is not None:
            state = "completado"
        elif day_has_entries:
            # Sin "Día completado" cuenta como no hecho; las series cargadas igual se muestran.
            state = "no completado (no tocó Día completado: contalo como no hecho)"
        else:
            state = "no hecho (nada registrado)"
        lines.append(f"Día {day.day_index} · {_clean(day.title)} — {state}")
        for exercise in day.exercises:
            lines += _exercise_lines(exercise, entries, last_weights, completions.get(exercise.id))
            key = normalize(exercise.exercise.name)
            if (step := load_step(exercise.exercise)) is not None:
                steps[key] = step
            pairs = [(s, entries.get(s.id)) for s in exercise.sets]
            if (following := next_weights(exercise.exercise, pairs)) is not None:
                weights[day.day_index, key] = following
            has_data = has_data or any(s.id in entries for s in exercise.sets)

    closed = f" (cerrada el {week.closed_at:%d/%m})" if week.closed_at else ""
    header = f"Semana anterior de esta rutina{closed}:"
    if week.closing_note:
        lines.insert(
            0,
            "Comentario del usuario al cerrar la semana: "
            f"<datos_usuario>{_clean(week.closing_note)}</datos_usuario>",
        )
    if not has_data:
        lines.append(
            "No se registró nada en esta semana: proponé repetir la misma semana y avisalo en `notices`."
        )
    names = [e.exercise.name for d in week.days for e in d.exercises]
    return PreviousWeek(
        "\n".join([header, *lines]),
        has_data,
        last_weights=last_weights,
        steps=steps,
        weights=weights,
        has_note=bool(week.closing_note),
        exercise_names=names,
    )


LOAD_LABEL = {
    LoadFeel.LIGHT: "liviana",
    LoadFeel.GOOD: "bien",
    LoadFeel.HEAVY: "pesada",
    LoadFeel.VERY_HEAVY: "muy pesada",
}
PAIN_LABEL = {PainLevel.MILD: "leve", PainLevel.MODERATE: "moderado", PainLevel.STRONG: "fuerte"}


def feel_text(completion: ExerciseCompletion | None) -> str:
    """Lo que marcó la persona, solo si marcó algo: sin dato no se escribe nada (nunca "sin dolor")."""
    if completion is None:
        return ""
    parts = []
    if completion.load_feel is not None:
        parts.append(f"carga: {LOAD_LABEL[completion.load_feel]}")
    if completion.pain is not None:
        parts.append(f"dolor: {PAIN_LABEL[completion.pain]}")
    return "".join(f" · {part}" for part in parts)


def _exercise_lines(
    exercise: PlanExercise,
    entries: dict[int, SetEntry],
    last_weights: dict[str, Decimal],
    completion: ExerciseCompletion | None = None,
) -> list[str]:
    pairs = [(s, entries.get(s.id)) for s in exercise.sets]
    name = _clean(exercise.exercise.name)
    kind = KIND_LABEL[exercise.exercise.kind]
    result = signal(pairs)
    lines = [f"- {name} [{kind}] — señal: {result}{feel_text(completion)}"]
    for plan, entry in pairs:
        planned, unit = _measure(plan)
        text = f"  Serie {plan.set_number}: plan {planned} {unit}{_kg(plan.target_weight_kg)}"
        if entry is None:
            text += " → sin registrar"
        else:
            real, real_unit = _measure(entry)
            text += f" → real {real} {real_unit}{_kg(entry.weight_kg)}"
            if entry.effort is not None:
                text += f" · esfuerzo {entry.effort}/10"
            if entry.weight_kg is not None:
                key = normalize(exercise.exercise.name)
                last_weights[key] = max(last_weights.get(key, Decimal(0)), entry.weight_kg)
        lines.append(text)
    return lines


def weight_jump_warnings(routine: RoutineProposal, previous: PreviousWeek) -> list[tuple[str, str]]:
    """R9 y R28: avisa (no rechaza) si un peso propuesto sube más de 10 % sobre el último realizado
    (un escalón del equipo siempre se puede, aunque pase el 10 %)."""
    warnings: list[tuple[str, str]] = []
    seen: set[str] = set()
    for day in routine.days:
        for exercise in day.exercises:
            key = normalize(exercise.name)
            last = previous.last_weights.get(key)
            if last is None or last <= 0 or key in seen:
                continue
            proposed = max(
                (Decimal(str(s.target_weight_kg)) for s in exercise.sets if s.target_weight_kg is not None),
                default=None,
            )
            limit = max(last * MAX_LOAD_JUMP, last + previous.steps.get(key, Decimal(0)))
            if proposed is not None and proposed > limit:
                seen.add(key)
                warnings.append((
                    "R9",
                    f"{exercise.name}: sube de {float(last):g} a {float(proposed):g} kg (más de 10 %); "
                    "la progresión sugerida es de 2 % a 10 %.",
                ))
    return warnings


def apply_weights(routine: RoutineProposal, previous: PreviousWeek, effect: CommentEffect) -> RoutineProposal:
    """Pone el peso de los ejercicios que ya venía haciendo (decisión 163). Los nuevos quedan con el de la IA.

    `effect` es lo que la IA leyó en el comentario. Si el ejercicio pasó a otro día, se toma el más
    prudente de los días en que estaba.
    """
    if not previous.has_note:
        effect = "ninguno"
    days = []
    for day_index, day in enumerate(routine.days, start=1):
        exercises = []
        for exercise in day.exercises:
            key = normalize(exercise.name)
            options = [w for (_, name), w in previous.weights.items() if name == key]
            found = previous.weights.get((day_index, key)) or min(
                options, key=lambda w: max(w.normal), default=None
            )
            if found is None:
                exercises.append(exercise)
                continue
            sets = []
            for i, item in enumerate(exercise.sets):
                def at(values):
                    return float(values[min(i, len(values) - 1)])

                if effect == "dolor":
                    own = item.target_weight_kg
                    weight = at(found.ceiling) if own is None else min(own, at(found.ceiling))
                else:
                    weight = at(found.tired if effect == "cansancio" else found.normal)
                sets.append(item.model_copy(update={"target_weight_kg": weight}))
            exercises.append(exercise.model_copy(update={"sets": sets}))
        days.append(day.model_copy(update={"exercises": exercises}))
    return routine.model_copy(update={"days": days})
