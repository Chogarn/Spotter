// En desarrollo y con Docker se define (http://localhost:8000). En Vercel no: el backend vive en el
// mismo sitio, bajo /api (ver vercel.json), y la cookie de sesión viaja sin CORS.
export const API = process.env.NEXT_PUBLIC_API_URL ?? "/api";

// Todas las llamadas a la API pasan por acá: mandan la cookie de sesión (httpOnly) y, si la sesión
// no es válida (401), la cierran y llevan a /login. Las de /auth/ las maneja cada pantalla.
export async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const res = await fetch(`${API}${path}`, { ...init, credentials: "include" });
  if (res.status === 401 && typeof window !== "undefined" && !path.startsWith("/auth/")) {
    // Borra la cookie vieja (si no, el proxy la vería y /login rebotaría a la portada).
    await fetch(`${API}/auth/logout`, { method: "POST", credentials: "include" }).catch(() => {});
    // Navegación completa a propósito: reinicia el estado de todas las pantallas abiertas.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.href = "/login";
  }
  return res;
}

export type SessionUser = { id: number; email: string; name: string };

// Lo que devuelve la API (ver backend/app/schemas.py y backend/app/ai/routine.py).
// Lo que el usuario realmente hizo en una serie (peso en `weight_kg`).
export type RealSet = {
  reps: number | null;
  duration_minutes: number | null;
  duration_seconds: number | null;
  weight_kg: number | null;
};

export type SetItem = {
  id?: number; // solo en el plan activo: con él se guarda lo realizado
  reps: number | null;
  duration_minutes: number | null;
  duration_seconds: number | null;
  target_weight_kg: number | null;
  real?: RealSet | null; // vacío si todavía no se registró nada en esta serie
};

// "¿Cómo te fue?" (decisión 74): marcas opcionales e independientes al terminar un ejercicio.
// Vacío = sin dato (nunca se lee como "bien" ni como "sin dolor").
export type LoadFeel = "light" | "good" | "heavy" | "very_heavy";
export type PainLevel = "mild" | "moderate" | "strong";

export type ExerciseItem = {
  id?: number; // solo en el plan activo: con él se marca como hecho
  completed?: boolean; // cerrado con "Marcar como hecho": bloqueado hasta reabrirlo
  load_feel?: LoadFeel | null;
  pain?: PainLevel | null;
  name: string;
  kind: "strength" | "cardio" | "isometric";
  rest_seconds: number | null;
  execution_notes: string | null;
  reason: string | null;
  sets: SetItem[];
  // La columna "Antes" del modo entrenar (solo en la vista del día): lo realizado en la semana cerrada anterior de la
  // rutina, serie por serie (null la que no se registró). Vacío si no hay semana anterior.
  previous?: (RealSet | null)[] | null;
};

export type DayItem = {
  title: string;
  mobility_notes: string | null;
  exercises: ExerciseItem[];
};

export type Proposal = {
  id: number;
  kind: string;
  status: "pending" | "accepted" | "discarded";
  split: "full_body" | "upper_lower" | "ppl" | null;
  routine: { days: DayItem[]; notices: string[]; summary?: string | null };
  day_minutes: number[];
  warnings: { rule: string; message: string }[];
  manual: boolean; // la armó la persona, no la IA (decisión 160)
  goal: string | null; // vacíos en la rutina manual (decisión 164)
  level: string | null;
  // Al aceptar: qué quedó creado (la semana, su número y la rutina). En una pendiente, `routine_id` es
  // la rutina que continúa (vacío si es nueva).
  week_id?: number | null;
  week_number?: number | null;
  routine_id?: number | null;
  routine_name?: string | null;
};

// Antes y después de una propuesta de semana nueva (#49). `has_base` falso en la primera rutina.
export type ProposalChanges = {
  has_base: boolean;
  by_day: boolean; // comparado día por día: en una rutina que armó la persona (decisión 162)
  base_week_number: number | null;
  exercises: {
    name: string;
    day_index: number;
    status: "nuevo" | "cambia" | "igual";
    sets_before: SetItem[];
    sets_after: SetItem[];
    load: "sube" | "baja" | null;
    sets_changed: boolean;
    rest_before: number | null;
    rest_after: number | null;
    rest_changed: boolean;
  }[];
  removed: string[];
};

// Una medición de cuerpo cargada a mano (decisión 87).
export type Measurement = {
  id: number;
  measured_on: string; // AAAA-MM-DD
  weight_kg: string | number;
  body_fat_pct: string | number | null;
  bmi: number | null; // se calcula con la altura del perfil
  week_number: number | null; // la semana en cuyo cierre se cargó, si fue ahí
};

export type Week = {
  id: number;
  days: { day_index: number; title: string }[];
  // El día empezado y sin completar, si hay uno (decisión 84).
  in_progress_day?: number | null;
  in_progress_paused?: boolean; // ese día está detenido (decisión 121)
};

export type Routine = {
  id: number;
  name: string;
  goal: string | null; // vacíos en la rutina manual (decisión 164)
  level: string | null;
  week_count: number;
  has_active_week: boolean;
  days_per_week: number | null; // cuántos días por semana entrena (decisión 52)
  session_minutes: number | null; // cuánto dura cada sesión (decisión 82)
  split_type: "full_body" | "upper_lower" | "ppl" | null;
  created_at: string; // cuándo se creó la rutina, "2026-10-26"
  last_week_day_states: DayState[]; // los días de la semana más nueva, en orden
  deletable: boolean; // sin registros ni propuesta sin resolver: se puede eliminar (decisión 149)
  manual: boolean; // la armó la persona: la semana siguiente se copia y se ajusta, sin IA (decisión 162)
};

export type RoutineDetail = {
  id: number;
  name: string;
  goal: string | null; // vacíos en la rutina manual (decisión 164)
  level: string | null;
  days_per_week: number | null;
  split_type: "full_body" | "upper_lower" | "ppl" | null;
  weeks: WeekSummary[]; // de la más nueva a la más vieja
};

export type WeekSummary = {
  id: number;
  number: number; // orden de activación dentro de la rutina (la primera semana es la 1)
  status: "draft" | "active" | "closed";
  week_start: string;
  closed_at: string | null;
  day_count: number;
  day_states: DayState[]; // cada día, en orden
};

export type DayState = "pending" | "partial" | "completed";

// Progreso (#62): los ejercicios de una rutina y la evolución de uno a lo largo de las semanas.
export type RoutineExercise = { id: number; name: string; kind: ExerciseItem["kind"] };

// Progreso por ejercicio, acumulando todas las rutinas (decisión 69).
export type ExerciseOption = { id: number; name: string; kind: ExerciseItem["kind"]; weeks_count: number };

export type TimelinePoint = {
  week_id: number;
  number: number; // semana dentro de su rutina
  status: string;
  week_start: string | null;
  routine_id: number;
  routine_name: string;
  goal: string | null;
  value: number | null;
};

export type ExerciseTimeline = {
  exercise_id: number;
  name: string;
  kind: ExerciseItem["kind"];
  unit: "kg" | "reps" | "s" | "min";
  points: TimelinePoint[]; // de la semana más vieja a la más nueva
  record: number | null;
  first_value: number | null;
  last_value: number | null;
  weeks_with_data: number;
  routines_count: number;
};

export type ExerciseHistory = {
  exercise_id: number;
  name: string;
  kind: ExerciseItem["kind"];
  unit: "kg" | "reps" | "s" | "min";
  weeks: { week_id: number; number: number; status: string; value: number | null }[];
  record: number | null;
};

// El calendario de entrenamientos (`GET /calendar`): histórico, de todas las rutinas.
export type CalendarSession = {
  local_date: string; // AAAA-MM-DD, el día de la persona
  finished_at: string;
  duration_minutes: number | null; // lo que tardó (decisión 82)
  week_id: number;
  week_number: number;
  day_index: number;
  title: string;
  routine_name: string;
};
export type CalendarMonth = {
  month: string; // AAAA-MM
  first_month: string | null;
  total_days: number;
  month_days: number;
  sessions: CalendarSession[];
};

// El resumen de una semana para Progreso (#28): se calcula en el backend, no se guarda.
// Series hechas por grupo grande en la última semana, para el radar de Estadísticas.
export type MuscleSets = { muscle: string; sets: number; previous_sets: number | null };
export type WeekMuscles = {
  week_id: number;
  number: number;
  routine_name: string;
  status: "active" | "closed";
  minimum: number; // R3: series semanales mínimas por grupo grande
  has_previous: boolean;
  muscles: MuscleSets[];
  others: MuscleSets[]; // complementos (bíceps, tríceps, gemelos, core, aductores, antebrazo y tibial): no van al radar, sí al mapa
  details?: MuscleSets[]; // partes finas (pecho alto y bajo): solo para pintar el mapa
};

// Series por grupo grande en un día, un mes o un año (`GET /progress/muscles`), para el radar.
export type PeriodMuscles = {
  period: "day" | "month" | "year";
  start: string;
  end: string;
  first_date: string | null;
  minimum: number | null; // R3 escalado a los días que pasaron del período; nulo en el día
  muscles: MuscleSets[]; // previous_sets: el período anterior
  others: MuscleSets[]; // complementos (bíceps, tríceps, gemelos, core, aductores, antebrazo y tibial): no van al radar, sí al mapa
  details?: MuscleSets[]; // partes finas (pecho alto y bajo): solo para pintar el mapa
};

export type WeekSummaryDetail = {
  week_id: number;
  routine_id: number;
  routine_name: string;
  number: number;
  status: "draft" | "active" | "closed";
  week_start: string;
  closed_at: string | null;
  day_states: DayState[];
  days_completed: number;
  sets_done: number;
  sets_planned: number;
  kg_moved: number;
  cardio_minutes: number;
  duration_minutes: number | null; // lo que tardó (decisión 82); nulo si no se midió
  day_durations: (number | null)[]; // por día, en el orden de day_states
  exercises: {
    name: string;
    kind: ExerciseItem["kind"];
    signal: string;
    load_feel: LoadFeel | null;
    pain: PainLevel | null;
    // Cada serie con lo que tocaba y lo que se hizo (nulo si no se registró).
    sets: {
      planned: {
        reps: number | null;
        duration_minutes: number | null;
        duration_seconds: number | null;
        weight_kg: number | null;
      };
      real: RealSet | null;
    }[];
  }[];
  ai_summary: string | null;
  closing_note: string | null;
};

export type WeekDetail = {
  id: number;
  closing_note?: string | null;
  routine_id: number;
  routine_name: string;
  number: number;
  status: "draft" | "active" | "closed";
  week_start: string;
  split_type: "full_body" | "upper_lower" | "ppl" | null;
  deletable: boolean; // última semana sin registros y no la única: se puede eliminar (decisión 150)
  reopenable: boolean; // cerrada, la última de la rutina más reciente y sin otra en curso: se puede reabrir (decisión 151)
  manual: boolean; // de una rutina que armó la persona: la semana siguiente no la propone la IA (decisión 162)
  days: {
    day_index: number;
    title: string;
    exercise_count: number;
    minutes: number;
    state: DayState;
    finished_at?: string | null; // cuándo se tocó "Día completado"
  }[];
};

export type DayDetail = {
  week_id: number;
  week_number: number;
  week_status: "draft" | "active" | "closed";
  day_index: number;
  title: string;
  mobility_notes: string | null;
  minutes: number;
  finished_at: string | null; // cuándo se tocó "Día completado"; vacío si el día sigue abierto
  started_at: string | null; // cuándo se tocó "Empezar día" (decisión 82)
  paused_at?: string | null; // cuándo se tocó "Detener"; vacío si no está detenido (decisión 121)
  paused_seconds?: number; // segundos detenidos en total: no cuentan en la duración
  warmup_minutes?: number | null; // la entrada en calor hecha, con sus minutos; vacío si no (decisión 122)
  exercises: ExerciseItem[];
};

// FastAPI devuelve los errores de validación como una lista en "detail".
export function errorText(detail: unknown): string {
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    return detail
      .map((e) => `${(e.loc ?? []).slice(1).join(".")}: ${e.msg}`)
      .join("\n");
  }
  return "Error desconocido";
}

// Lee el mensaje de error de una respuesta que no salió bien.
export async function readError(res: Response): Promise<string> {
  try {
    return errorText((await res.json()).detail);
  } catch {
    return `Error ${res.status}`;
  }
}

// El resumen de un día, un mes o un año (`GET /progress/period`): histórico, de todas las rutinas.
export type PeriodBucket = {
  label: string;
  start: string;
  days_trained: number;
  sets_done: number;
  kg_moved: number;
  cardio_sets_done: number;
  cardio_minutes: number;
  duration_minutes: number;
};
export type PeriodSession = {
  local_date: string;
  title: string;
  routine_name: string;
  week_id: number;
  week_number: number;
  day_index: number;
  duration_minutes: number | null;
};
export type PeriodExercise = { name: string; kind: ExerciseItem["kind"]; sets_done: number; best_weight_kg: number | null };
export type PeriodSummary = {
  period: "day" | "week" | "month" | "year";
  start: string; // AAAA-MM-DD
  end: string;
  first_date: string | null; // el primer día entrenado (hasta dónde se puede retroceder)
  days_trained: number;
  sets_done: number;
  sets_planned: number;
  kg_moved: number;
  cardio_sets_done: number; // las series de cardio van aparte: sets_done y sets_planned son de fuerza
  cardio_minutes: number;
  duration_minutes: number | null;
  buckets: PeriodBucket[]; // una barra por día (mes) o por mes (año); vacío en el día
  sessions: PeriodSession[];
  exercises: PeriodExercise[];
  results: WeekSummaryDetail["exercises"]; // solo el día y la semana: cómo le fue en cada ejercicio
};
