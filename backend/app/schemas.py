"""Esquemas de Pydantic: lo que entra y sale de la API."""

import re
from datetime import date, datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.ai.routine import RoutineProposal
from app.enums import Goal, Level, LoadFeel, PainLevel, RoutineSplit
from app.legal import MIN_AGE
from app.models import age_on


EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def _clean_email(value: str) -> str:
    email = value.strip().lower()
    if not EMAIL_RE.match(email) or len(email) > 255:
        raise ValueError("El email no es válido")
    return email


class RegisterIn(BaseModel):
    email: str
    password: str = Field(min_length=8, max_length=128)
    name: str = Field(min_length=1, max_length=100)

    _email = field_validator("email")(_clean_email)

    @field_validator("name")
    @classmethod
    def name_not_blank(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("El nombre no puede estar vacío")
        return value


class LoginIn(BaseModel):
    email: str
    password: str = Field(min_length=1, max_length=128)
    # "Recordarme": sesión de 30 días con la cookie guardada. Sin él, 12 horas y la cookie se borra
    # al cerrar el navegador. Quien no lo manda queda como antes: recordado.
    remember: bool = True

    _email = field_validator("email")(_clean_email)


class EmailIn(BaseModel):
    email: str

    _email = field_validator("email")(_clean_email)


class CodeIn(BaseModel):
    """El código de 6 números que llega por correo (decisión 168)."""

    code: str = Field(pattern=r"^[0-9]{6}$")


class EmailCodeIn(EmailIn, CodeIn):
    """El código y el correo al que se mandó: sin sesión, el correo dice de quién es."""


class ResetPasswordIn(EmailCodeIn):
    new_password: str = Field(min_length=8, max_length=128)


class MessageOut(BaseModel):
    message: str


class ChangePasswordIn(BaseModel):
    """Cambiar la contraseña estando con la sesión iniciada: pide la actual y fija la nueva."""

    current_password: str = Field(min_length=1, max_length=128)
    new_password: str = Field(min_length=8, max_length=128)


class ChangeEmailIn(BaseModel):
    """Cambiar el correo estando con la sesión iniciada: el correo nuevo y la contraseña."""

    new_email: str
    password: str = Field(min_length=1, max_length=128)

    _new_email = field_validator("new_email")(_clean_email)


class DeleteAccountIn(BaseModel):
    """Borrar la cuenta: pide la contraseña para que nadie con el aparato desbloqueado la borre."""

    password: str = Field(min_length=1, max_length=128)


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    email: str
    name: str


class ProfileIn(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    # La edad sale de la fecha de nacimiento. Se acepta solo `age` para guardar cambios de un
    # perfil viejo que todavía no tiene fecha (el nombre, las limitaciones).
    birth_date: date | None = None
    age: int | None = Field(default=None, ge=14, le=100)
    weight_kg: Decimal = Field(ge=30, le=300, max_digits=5, decimal_places=2)
    height_cm: int = Field(ge=100, le=250)
    sex: Literal["masculino", "femenino", "otro"] | None = None
    limitations: str | None = Field(default=None, max_length=1000)
    # Sin el tilde del aviso legal no se guarda nada.
    accept_legal_notice: Literal[True]
    # El consentimiento de salud: obligatorio para crear el perfil. Al editar, `False` no lo retira
    # (para eso está `DELETE /profile/consent/health`).
    accept_health_consent: bool = False

    @model_validator(mode="after")
    def age_from_birth_date(self):
        if self.birth_date is None:
            if self.age is None:
                raise ValueError("Falta la fecha de nacimiento")
            return self
        age = age_on(self.birth_date, date.today())
        if age < MIN_AGE:
            raise ValueError(f"Para usar Spotter tenés que tener {MIN_AGE} años o más")
        if age > 100:
            raise ValueError("La fecha de nacimiento no es válida")
        self.age = age
        return self


class ProfileOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    name: str
    age: int
    birth_date: date | None = None
    weight_kg: Decimal
    height_cm: int
    sex: str | None
    limitations: str | None
    # Aceptó la versión vigente del aviso (si no, la app muestra la pantalla para aceptar).
    legal_notice_accepted: bool
    legal_notice_accepted_at: datetime | None = None
    legal_notice_version: str | None = None
    health_consent: bool = False
    health_consent_at: datetime | None = None


class ConsentIn(BaseModel):
    """Aceptar el aviso vigente y, si se marca, dar el consentimiento de salud."""

    accept_legal_notice: Literal[True]
    accept_health_consent: bool = False


class GenerateIn(BaseModel):
    """Continuar una rutina (`routine_id`) o empezar una nueva (`goal` y `level`)."""

    routine_id: int | None = None
    goal: Goal | None = None
    level: Level | None = None
    # Cuántos días por semana entrena (decisión 52): obligatorio, también al continuar.
    # Decisión 126: de 3 a 6 para todos los niveles (lo comprueba el endpoint, con su mensaje).
    days: int = Field(ge=1, le=7)
    # Estructura semanal elegida de las que son compatibles con los días y el nivel.
    split: RoutineSplit | None = None
    # Campo histórico de decisiones 82/88/89. Desde decisión 90 se acepta por compatibilidad,
    # pero no se usa como objetivo, límite ni dato de la nueva propuesta.
    minutes: int | None = Field(default=None, ge=30, le=120)

    @model_validator(mode="after")
    def one_way_or_the_other(self):
        has_choice = self.goal is not None or self.level is not None
        if self.routine_id is not None:
            if has_choice:
                raise ValueError("Con una rutina existente no se elige objetivo ni nivel")
        elif self.goal is None or self.level is None:
            raise ValueError("Falta el objetivo y el nivel, o la rutina a continuar")
        return self


class ManualExerciseIn(BaseModel):
    """Un ejercicio elegido del catálogo, con todas sus series iguales (decisión 160)."""

    catalog_id: str = Field(min_length=1, max_length=100)
    sets: int = Field(ge=1, le=10)
    # Repeticiones, minutos (cardio) o segundos (isométrico), según el ejercicio.
    amount: int = Field(ge=1, le=600)
    weight_kg: float | None = Field(default=None, gt=0, le=500)
    rest_seconds: int = Field(default=0, ge=0, le=600)


class ManualDayIn(BaseModel):
    exercises: list[ManualExerciseIn] = Field(min_length=1, max_length=12)


class ManualRoutineIn(BaseModel):
    """La semana que armó la persona (decisión 164). Los días van en orden: Día 1, Día 2..."""

    days: list[ManualDayIn] = Field(min_length=1, max_length=7)
    # Vacío: una rutina nueva. Con id: la semana siguiente de esa rutina propia (decisión 162).
    routine_id: int | None = None


class CatalogExerciseOut(BaseModel):
    """Un ejercicio que se puede elegir al armar la rutina."""

    id: str
    name: str
    kind: str
    primary_muscle: str
    equipment: str
    mechanic: str  # compuesto o accesorio: define el descanso con el que arranca
    how_to: str
    aliases: list[str]
    # De a cuánto sube el peso; vacío si el ejercicio no lleva peso.
    weight_step: float | None


class WarningOut(BaseModel):
    rule: str
    message: str


class AlternativeOut(BaseModel):
    """Un ejercicio del catálogo que puede reemplazar a otro de la propuesta (decisión 65)."""

    id: str
    name: str
    description: str
    equipment: str
    level: str
    mechanic: str


class SwapIn(BaseModel):
    """Cambiar `from_name` por el ejercicio del catálogo `to_id`, en todos los días."""

    from_name: str = Field(min_length=1, max_length=150)
    to_id: str = Field(min_length=1, max_length=64)


class SetShapeOut(BaseModel):
    reps: int | None
    duration_minutes: int | None
    duration_seconds: int | None
    target_weight_kg: float | None


class ExerciseChangeOut(BaseModel):
    """Qué cambió en un ejercicio respecto de la semana anterior (#49)."""

    name: str
    day_index: int
    status: str  # "nuevo", "cambia" o "igual"
    sets_before: list[SetShapeOut]
    sets_after: list[SetShapeOut]
    load: str | None  # "sube", "baja" o vacío
    sets_changed: bool
    rest_before: int | None
    rest_after: int | None
    rest_changed: bool


class ProposalChangesOut(BaseModel):
    """Antes y después de una propuesta de semana nueva. `has_base` falso en la primera rutina."""

    has_base: bool
    by_day: bool = False  # comparado día por día: en una rutina que armó la persona (decisión 162)
    base_week_number: int | None = None
    exercises: list[ExerciseChangeOut] = []
    removed: list[str] = []


class ProposalOut(BaseModel):
    """Una propuesta de la IA lista para mostrar: la rutina, sus avisos y su estado."""

    id: int
    kind: str
    status: str
    created_at: datetime | None
    routine: RoutineProposal
    split: RoutineSplit | None = None
    # Duración estimada de cada día en minutos (R34), en el mismo orden que `routine.days`.
    day_minutes: list[int]
    warnings: list[WarningOut]
    # La armó la persona (decisión 160), no la IA.
    manual: bool = False
    # Vacíos en la rutina manual (decisión 164).
    goal: Goal | None
    level: Level | None
    # Al aceptar: qué quedó creado (la semana, su número y la rutina). En una pendiente, `routine_id`
    # es la rutina que continúa (vacío si es nueva).
    week_id: int | None = None
    week_number: int | None = None
    routine_id: int | None = None
    routine_name: str | None = None


class NextWeekExerciseOut(BaseModel):
    """Un ejercicio de la semana anterior, listo para ajustarlo en la siguiente (decisión 162)."""

    catalog_id: str
    sets: int
    amount: int  # repeticiones, minutos o segundos: los planificados
    weight_kg: float | None  # lo que levantó de verdad; si no lo registró, lo planificado
    rest_seconds: int
    # Lo que hizo en cada serie, en orden; vacío en las que no registró.
    done: list["RealSetOut | None"]


class NextWeekOut(BaseModel):
    """El punto de partida de la semana siguiente de una rutina propia: la anterior, copiada."""

    routine_id: int
    week_number: int
    days: list[list[NextWeekExerciseOut]]


class WeekDayOut(BaseModel):
    day_index: int
    title: str


class WeekOut(BaseModel):
    id: int
    week_start: date
    days: list[WeekDayOut]
    # El día que se empezó ("Empezar día") y todavía no se completó, si hay uno: la barra de abajo
    # lleva directo a su modo entrenar (decisión 84).
    in_progress_day: int | None = None
    # Ese día está detenido (decisión 121): la barra no vuelve ahí y la píldora dice "En pausa".
    in_progress_paused: bool = False


class RoutineSummaryOut(BaseModel):
    """Una rutina en la lista "Mis rutinas"."""

    id: int
    name: str
    goal: Goal | None
    level: Level | None
    week_count: int
    has_active_week: bool
    days_per_week: int | None
    session_minutes: int | None = None
    split_type: RoutineSplit | None = None
    created_at: date  # cuándo se creó la rutina (la muestra el ⓘ de la lista)
    # Estado de cada día de la semana más nueva ("completed", "partial" o "pending"), en orden;
    # la lista "Tus rutinas" lo muestra como discos. Vacía si la rutina no tiene semanas.
    last_week_day_states: list[str] = []
    # Se puede eliminar solo si no tiene nada registrado ni una propuesta sin resolver (decisión 149).
    # Lo calcula el servidor: la pantalla solo muestra o esconde el botón.
    deletable: bool = False
    # La armó la persona: su semana siguiente se copia y se ajusta, sin IA (decisión 162).
    manual: bool = False


class RoutineRenameIn(BaseModel):
    name: str = Field(min_length=1, max_length=100)


class WeekSummaryOut(BaseModel):
    """Una semana en la lista de una rutina."""

    id: int
    # Orden de activación dentro de la rutina: la primera semana es la 1. Se calcula, no se guarda.
    number: int
    status: str
    week_start: date
    closed_at: datetime | None
    day_count: int
    # Estado de cada día ("completed", "partial" o "pending"), en orden: se muestra como discos.
    day_states: list[str]


class WeekDayItemOut(BaseModel):
    day_index: int
    title: str
    exercise_count: int
    minutes: int  # duración estimada (R34)
    # "pending" (nada registrado), "partial" (algo registrado) o "completed" (Día completado).
    state: str
    # Cuándo se tocó "Día completado" (vacío si no): Inicio festeja el día completado hoy.
    finished_at: datetime | None = None


class RoutineDetailOut(BaseModel):
    id: int
    name: str
    goal: Goal | None
    level: Level | None
    days_per_week: int | None
    session_minutes: int | None = None
    split_type: RoutineSplit | None = None
    weeks: list[WeekSummaryOut]  # de la más nueva a la más vieja


class CloseWeekIn(BaseModel):
    """Lo que el usuario puede escribir al cerrar la semana (opcional)."""

    note: str | None = Field(default=None, max_length=1000)
    # El peso y la grasa corporal de ese día (decisión 87), opcionales: si hay peso se guarda una
    # medición ligada a la semana. La grasa sola, sin peso, no se guarda.
    weight_kg: Decimal | None = Field(default=None, ge=30, le=300, max_digits=5, decimal_places=2)
    body_fat_pct: Decimal | None = Field(default=None, ge=2, le=70, max_digits=4, decimal_places=1)


class MeasurementIn(BaseModel):
    """Cargar o corregir una medición de cuerpo (decisión 87)."""

    weight_kg: Decimal = Field(ge=30, le=300, max_digits=5, decimal_places=2)
    body_fat_pct: Decimal | None = Field(default=None, ge=2, le=70, max_digits=4, decimal_places=1)
    # Sin fecha, hoy. No puede ser futura.
    measured_on: date | None = None


class MeasurementOut(BaseModel):
    id: int
    measured_on: date
    weight_kg: Decimal
    body_fat_pct: Decimal | None
    # Calculado con la altura del perfil; nulo si no hay altura.
    bmi: float | None
    # La semana (número dentro de su rutina) en cuyo cierre se cargó, si fue ahí.
    week_number: int | None = None


class RealSetOut(BaseModel):
    """Lo que el usuario realmente hizo en una serie."""

    reps: int | None
    duration_minutes: int | None
    duration_seconds: int | None
    weight_kg: float | None


class PlannedValuesOut(BaseModel):
    """Lo que tocaba en una serie."""

    reps: int | None
    duration_minutes: int | None
    duration_seconds: int | None
    weight_kg: float | None


class ResultSetOut(BaseModel):
    """Una serie del ejercicio: lo que tocaba y lo que se hizo (nulo si no se registró)."""

    planned: PlannedValuesOut
    real: RealSetOut | None


class ExerciseResultOut(BaseModel):
    """Cómo le fue en un ejercicio de la semana (la misma señal que recibe la IA), con las series
    para mostrar lo que tocaba frente a lo que se hizo."""

    name: str
    kind: str
    signal: str  # "superó", "cumplió", "no llegó" o "sin registrar"
    sets: list[ResultSetOut] = []
    # Lo que la persona marcó al terminarlo (decisión 74); si se repite en la semana, lo más fuerte.
    load_feel: str | None = None
    pain: str | None = None


class RoutineExerciseOut(BaseModel):
    """Un ejercicio que aparece en alguna semana de la rutina (para elegir qué graficar)."""

    id: int
    name: str
    kind: str


class ExerciseWeekPointOut(BaseModel):
    """Lo mejor realizado en un ejercicio en una semana. `value` vacío si no se registró nada."""

    week_id: int
    number: int
    status: str
    value: float | None


class ExerciseOptionOut(BaseModel):
    """Un ejercicio que aparece en alguna semana de la persona, en cualquier rutina."""

    id: int
    name: str
    kind: str
    weeks_count: int


class TimelinePointOut(BaseModel):
    """Lo mejor realizado en un ejercicio en una semana, con la rutina a la que pertenece."""

    week_id: int
    number: int  # número de la semana dentro de su rutina
    status: str
    week_start: date | None
    routine_id: int
    routine_name: str
    goal: str | None
    value: float | None


class ExerciseTimelineOut(BaseModel):
    """La evolución de un ejercicio por fecha, acumulando todas las rutinas."""

    exercise_id: int
    name: str
    kind: str
    unit: str  # "kg", "reps", "s" o "min" (cada tipo con su unidad: no se mezclan)
    points: list[TimelinePointOut]  # de la semana más vieja a la más nueva
    record: float | None
    first_value: float | None
    last_value: float | None
    weeks_with_data: int
    routines_count: int


class ExerciseHistoryOut(BaseModel):
    """La evolución de un ejercicio a lo largo de las semanas de una rutina (#62)."""

    exercise_id: int
    name: str
    kind: str
    # Qué se mide: "kg" (mayor peso), "reps" (sin peso: más repeticiones), "s" (isométrico: más
    # segundos) o "min" (cardio: minutos de la semana).
    unit: str
    weeks: list[ExerciseWeekPointOut]  # de la más vieja a la más nueva
    record: float | None


class WeekSummaryDetailOut(BaseModel):
    """El resumen de una semana para la pantalla Progreso (#28). Se calcula, no se guarda."""

    week_id: int
    routine_id: int
    routine_name: str
    number: int
    status: str
    week_start: date
    closed_at: datetime | None
    day_states: list[str]
    days_completed: int
    sets_done: int
    sets_planned: int
    kg_moved: float  # repeticiones × kilos de lo realizado
    cardio_minutes: int
    # Lo que tardó en entrenar (decisión 82): de "Empezar día" a "Día completado". Nulo si no se
    # midió. `day_durations` va en el orden de `day_states`.
    duration_minutes: int | None
    day_durations: list[int | None]
    exercises: list[ExerciseResultOut]
    # El resumen que escribió la IA al armar la semana siguiente de la rutina (si ya existe).
    ai_summary: str | None
    closing_note: str | None


class WeekDetailOut(BaseModel):
    id: int
    routine_id: int
    routine_name: str
    number: int
    status: str
    week_start: date
    closing_note: str | None = None
    split_type: RoutineSplit | None = None
    # Se puede eliminar solo si es la última semana de la rutina, no es la única y no tiene
    # registros ni una propuesta sin resolver (decisión 150). Lo calcula el servidor.
    deletable: bool = False
    # Se puede reabrir ahora mismo (decisiones 66 y 151): cerrada, la última de la rutina más
    # reciente, sin otra semana en curso ni propuesta sin revisar. Lo calcula el servidor.
    reopenable: bool = False
    # La rutina la armó la persona (decisión 162): la semana siguiente no la propone la IA.
    manual: bool = False
    days: list[WeekDayItemOut]


class DaySetOut(BaseModel):
    id: int  # id de la serie planificada: con él se guarda lo realizado
    set_number: int
    reps: int | None
    duration_minutes: int | None
    duration_seconds: int | None
    target_weight_kg: float | None
    real: RealSetOut | None  # vacío si todavía no se registró nada en esta serie


class SetEntryIn(BaseModel):
    """Lo realizado en una serie. Qué campo corresponde lo decide el tipo del ejercicio."""

    reps: int | None = Field(default=None, ge=1, le=50)
    duration_minutes: int | None = Field(default=None, ge=1, le=180)
    duration_seconds: int | None = Field(default=None, ge=1, le=600)
    weight_kg: float | None = Field(default=None, ge=0, le=500)


class DayExerciseOut(BaseModel):
    id: int  # id del ejercicio planificado: con él se marca como hecho
    # El usuario lo cerró con "Marcar como hecho": queda bloqueado hasta reabrirlo.
    completed: bool
    name: str
    kind: str
    rest_seconds: int | None
    execution_notes: str | None
    reason: str | None
    sets: list[DaySetOut]
    # "Semana pasada": lo realizado en este ejercicio en la semana cerrada anterior de la rutina,
    # serie por serie (vacía la que no se registró). None si no hay semana anterior o el ejercicio
    # no estaba en ella.
    previous: list[RealSetOut | None] | None = None
    # "¿Cómo te fue?" (decisión 74): marcas opcionales; None = sin dato.
    load_feel: LoadFeel | None = None
    pain: PainLevel | None = None


class ExerciseFeelIn(BaseModel):
    """Marca de carga y dolor de un ejercicio hecho. Solo se toca lo que viene en el cuerpo:
    un campo ausente se deja como está y uno en `null` se borra."""

    load_feel: LoadFeel | None = None
    pain: PainLevel | None = None


class DayDetailOut(BaseModel):
    week_id: int
    week_number: int
    week_status: str
    day_index: int
    title: str
    mobility_notes: str | None
    minutes: int
    # Cuándo se tocó "Día completado". Vacío mientras el día está abierto.
    finished_at: datetime | None
    # Cuándo se tocó "Empezar día" (decisión 82): el contador del modo entrenar cuenta desde acá.
    started_at: datetime | None
    # Pausa (decisión 121): cuándo se detuvo (vacío si no) y los segundos detenidos en total.
    paused_at: datetime | None = None
    paused_seconds: int = 0
    # Entrada en calor (decisión 122): los minutos medidos al finalizarla; vacío si no se hizo.
    warmup_minutes: int | None = None
    exercises: list[DayExerciseOut]


class WarmupIn(BaseModel):
    """Los minutos que midió el cronómetro de la entrada en calor (decisión 122)."""

    minutes: int = Field(ge=1, le=180)


class WarmupOut(BaseModel):
    warmup_minutes: int | None


class DayStatusOut(BaseModel):
    finished_at: datetime | None
    started_at: datetime | None = None
    paused_at: datetime | None = None
    paused_seconds: int = 0


class CalendarSessionOut(BaseModel):
    """Un día de entrenamiento completado, para el calendario."""

    local_date: date  # el día del calendario de la persona (según la diferencia horaria que mandó)
    finished_at: datetime
    duration_minutes: int | None = None  # lo que tardó (decisión 82); nulo si no se midió
    week_id: int
    week_number: int  # dentro de su rutina
    day_index: int
    title: str
    routine_name: str


class CalendarOut(BaseModel):
    """Calendario de entrenamientos (histórico, de todas las rutinas)."""

    month: str  # AAAA-MM
    # El mes del primer entrenamiento (hasta dónde se puede retroceder); nulo si nunca entrenó.
    first_month: str | None
    total_days: int  # días entrenados en total
    month_days: int  # días entrenados en el mes pedido
    sessions: list[CalendarSessionOut]


class MuscleSetsOut(BaseModel):
    muscle: str  # uno de los 6 grupos grandes (R3) o un complemento
    sets: int  # series hechas esta semana, con el músculo como principal
    previous_sets: int | None  # lo mismo en la semana cerrada anterior de la rutina


class WeekMusclesOut(BaseModel):
    """Series hechas por grupo muscular en la última semana, para el radar de Estadísticas."""

    week_id: int
    number: int  # dentro de su rutina
    routine_name: str
    status: str
    minimum: int  # R3: series semanales mínimas por grupo grande
    has_previous: bool
    muscles: list[MuscleSetsOut]
    others: list[MuscleSetsOut] = []  # complementos (bíceps, tríceps, gemelos, core, aductores, antebrazo y tibial), para el mapa
    details: list[MuscleSetsOut] = []  # partes finas (pecho alto y bajo), solo para pintar el mapa


class PeriodBucketOut(BaseModel):
    """Una barra del resumen de un mes (un día) o de un año (un mes)."""

    label: str
    start: date
    days_trained: int
    sets_done: int
    kg_moved: float
    cardio_sets_done: int = 0
    cardio_minutes: int = 0
    duration_minutes: int = 0  # lo que tardó, en minutos; 0 si no se midió


class PeriodSessionOut(BaseModel):
    """Un día completado dentro del período."""

    local_date: date
    title: str
    routine_name: str
    week_id: int
    week_number: int  # dentro de su rutina
    day_index: int
    duration_minutes: int | None = None  # lo que tardó (decisión 82); nulo si no se midió


class PeriodExerciseOut(BaseModel):
    """Lo hecho en un ejercicio dentro del período (juntando todas las rutinas)."""

    name: str
    kind: str
    sets_done: int
    best_weight_kg: float | None = None


class PeriodSummaryOut(BaseModel):
    """Resumen de un día, un mes o un año (histórico, de todas las rutinas)."""

    period: str  # day, week, month o year
    start: date
    end: date  # incluido
    first_date: date | None  # el primer día entrenado de todos (hasta dónde se puede retroceder)
    days_trained: int
    sets_done: int
    sets_planned: int
    kg_moved: float
    cardio_sets_done: int = 0  # las series de cardio van aparte: sets_done y sets_planned son de fuerza
    cardio_minutes: int
    duration_minutes: int | None = None  # suma de los días que se midieron
    buckets: list[PeriodBucketOut]  # vacío para el día
    sessions: list[PeriodSessionOut]
    exercises: list[PeriodExerciseOut]
    # Solo para el día: cómo le fue en cada ejercicio (la misma señal que el resumen de la semana).
    results: list[ExerciseResultOut] = []


class PeriodMusclesOut(BaseModel):
    """Series hechas por grupo grande en un día, un mes o un año, para el radar de Estadísticas."""

    period: str  # day, week, month o year
    start: date
    end: date  # incluido
    first_date: date | None  # el primer día entrenado de todos (hasta dónde se puede retroceder)
    minimum: int | None  # R3 escalado a los días que pasaron del período; nulo en el día
    muscles: list[MuscleSetsOut]  # previous_sets: el mismo cálculo en el período anterior
    others: list[MuscleSetsOut] = []  # complementos (bíceps, tríceps, gemelos, core, aductores, antebrazo y tibial), para el mapa
    details: list[MuscleSetsOut] = []  # partes finas (pecho alto y bajo), solo para pintar el mapa
