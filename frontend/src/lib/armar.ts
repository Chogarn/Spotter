import { apiFetch, type Proposal, type SessionUser } from "@/lib/api";

// La rutina manual (decisiones 160 y 164): una planilla que empieza en blanco. Mientras se arma vive
// en un borrador de este aparato, uno por usuario; "Guardar" crea la semana en el servidor. La
// semana siguiente es la anterior copiada para ajustarla (decisión 162), con su propio borrador.

export type EjercicioCatalogo = {
  id: string;
  name: string;
  kind: "strength" | "cardio" | "isometric";
  primary_muscle: string;
  equipment: string;
  mechanic: "compound" | "isolation";
  how_to: string;
  aliases: string[];
  weight_step: number | null; // vacío si no lleva peso
};

export type ItemArmado = {
  id: string; // el del catálogo
  sets: number;
  amount: number; // repeticiones, minutos (cardio) o segundos (isométrico)
  weight: number | null;
  rest: number;
};

// `origen`: de qué día de la semana anterior salió cada uno (vacío si es nuevo). Sirve para mostrar
// "Semana pasada" aunque se quiten días.
export type RutinaArmada = { dias: ItemArmado[][]; origen: (number | null)[] };

export const MAX_DIAS = 7;

// La planilla en blanco: el Día 1, sin ejercicios.
export const EN_BLANCO: RutinaArmada = { dias: [[]], origen: [null] };

export function agregarDia(r: RutinaArmada): RutinaArmada {
  return r.dias.length >= MAX_DIAS ? r : { dias: [...r.dias, []], origen: [...r.origen, null] };
}

// Siempre queda al menos un día; los que siguen se corren un lugar.
export function quitarDia(r: RutinaArmada, dia: number): RutinaArmada {
  if (r.dias.length <= 1) return EN_BLANCO;
  return { dias: r.dias.filter((_, i) => i !== dia), origen: r.origen.filter((_, i) => i !== dia) };
}

type SerieHecha = {
  reps: number | null;
  duration_minutes: number | null;
  duration_seconds: number | null;
  weight_kg: number | null;
} | null;

// `GET /routines/{id}/next-week`: la semana anterior de una rutina propia, lista para ajustarla.
export type SemanaSiguiente = {
  routine_id: number;
  week_number: number;
  days: {
    catalog_id: string;
    sets: number;
    amount: number;
    weight_kg: number | null;
    rest_seconds: number;
    done: SerieHecha[];
  }[][];
};

export function desdeSemana(semana: SemanaSiguiente): RutinaArmada {
  return {
    origen: semana.days.map((_, i) => i),
    dias: semana.days.map((d) =>
      d.map((e) => ({ id: e.catalog_id, sets: e.sets, amount: e.amount, weight: e.weight_kg, rest: e.rest_seconds })),
    ),
  };
}

// Lo que hizo la semana pasada en un ejercicio, en una línea: "3 × 12 · 22,5 kg", o serie por serie
// si no fueron iguales ("12, 12, 8 · 20 kg" o "12 × 22,5 kg, 8 × 25 kg").
export function textoHecho(done: SerieHecha[]): string {
  const hechas = done.filter((s) => s !== null);
  if (!hechas.length) return "no lo hiciste";
  const medida = (s: NonNullable<SerieHecha>) =>
    s.reps !== null ? `${s.reps}` : s.duration_minutes !== null ? `${s.duration_minutes} min` : `${s.duration_seconds} s`;
  const kilos = (s: NonNullable<SerieHecha>) => (s.weight_kg ? `${s.weight_kg.toLocaleString("es-AR")} kg` : "");
  const medidas = hechas.map(medida);
  const mismoPeso = new Set(hechas.map(kilos)).size === 1;
  if (!mismoPeso) return hechas.map((s) => [medida(s), kilos(s)].filter(Boolean).join(" × ")).join(", ");
  const cardioSolo = hechas.length === 1 && hechas[0].duration_minutes !== null;
  const iguales = cardioSolo ? medidas[0] : `${hechas.length} × ${medidas[0]}`;
  const series = new Set(medidas).size > 1 ? medidas.join(", ") : iguales;
  return [series, kilos(hechas[0])].filter(Boolean).join(" · ");
}

export const MAX_EJERCICIOS_POR_DIA = 12;

export const MUSCULO: Record<string, string> = {
  chest: "Pecho",
  back: "Espalda",
  shoulders: "Hombros",
  quadriceps: "Cuádriceps",
  hamstrings: "Isquios",
  glutes: "Glúteos",
  biceps: "Bíceps",
  triceps: "Tríceps",
  calves: "Gemelos",
  core: "Abdominales",
  adductors: "Aductores",
  forearm: "Antebrazo",
  tibialis: "Tibial",
  full_body: "Cardio", // en el catálogo solo lo usa el cardio
};

// En qué se mide cada serie, con el máximo que acepta el servidor.
export const MEDIDA = {
  strength: { etiqueta: "Repeticiones", max: 50, paso: 1 },
  isometric: { etiqueta: "Segundos", max: 600, paso: 5 },
  cardio: { etiqueta: "Minutos", max: 180, paso: 5 },
} as const;

// Con qué números arranca un ejercicio recién elegido, sin peso (decisión 164). La persona los
// cambia como quiera.
const DESCANSO_COMPUESTO = 120;
const DESCANSO_ACCESORIO = 90;

export function itemInicial(ejercicio: EjercicioCatalogo): ItemArmado {
  const { id, kind, mechanic } = ejercicio;
  if (kind === "cardio") return { id, sets: 1, amount: 20, weight: null, rest: 0 };
  const compuesto = kind === "strength" && mechanic === "compound";
  return {
    id,
    sets: 3,
    amount: kind === "isometric" ? 30 : 10,
    weight: null,
    rest: compuesto ? DESCANSO_COMPUESTO : DESCANSO_ACCESORIO,
  };
}

const VIGENCIA_MS = 7 * 24 * 60 * 60 * 1000;
// Cada semana siguiente tiene su borrador: no pisa el de una rutina nueva ni sirve para otra semana.
export type Continuacion = { rutina: number; semana: number };
const clave = (usuario: number, continua?: Continuacion | null) =>
  continua
    ? `spotter:semana-borrador:${usuario}:${continua.rutina}:${continua.semana}`
    : `spotter:rutina-borrador:${usuario}`;

export function leerBorrador(usuario: number, continua?: Continuacion | null): RutinaArmada | null {
  try {
    const b = JSON.parse(window.localStorage.getItem(clave(usuario, continua)) ?? "null");
    const numero = (x: unknown) => typeof x === "number" && Number.isFinite(x);
    const valido =
      b?.v === 1 &&
      numero(b.t) &&
      Date.now() - b.t < VIGENCIA_MS &&
      Array.isArray(b.dias) &&
      b.dias.length > 0 &&
      b.dias.length <= MAX_DIAS &&
      b.dias.every(
        (d: unknown) =>
          Array.isArray(d) &&
          d.every(
            (e) =>
              typeof e?.id === "string" &&
              numero(e.sets) &&
              numero(e.amount) &&
              numero(e.rest) &&
              (e.weight === null || numero(e.weight)),
          ),
      );
    if (!valido) return null;
    // Los borradores de antes de la decisión 164 no traen `origen`: tenían los mismos días.
    const origen = Array.isArray(b.origen) && b.origen.length === b.dias.length
      ? b.origen
      : b.dias.map((_: unknown, i: number) => (continua ? i : null));
    return { dias: b.dias, origen };
  } catch {
    return null; // sin acceso al almacenamiento o contenido dañado
  }
}

export function guardarBorrador(usuario: number, rutina: RutinaArmada, continua?: Continuacion | null) {
  try {
    window.localStorage.setItem(clave(usuario, continua), JSON.stringify({ v: 1, t: Date.now(), ...rutina }));
  } catch {
    // Sin almacenamiento se puede seguir: solo no queda guardada al salir.
  }
}

export function borrarBorrador(usuario: number, continua?: Continuacion | null) {
  try {
    window.localStorage.removeItem(clave(usuario, continua));
  } catch {}
}

export async function pedirUsuario(): Promise<number> {
  const res = await apiFetch(`/auth/me`);
  if (!res.ok) throw new Error("No se pudo saber quién sos. Volvé a iniciar sesión.");
  return ((await res.json()) as SessionUser).id;
}

// Una rutina propia que quedó a revisar antes de la decisión 164 (hoy se guarda directo), de vuelta a editable.
export function desdePropuesta(propuesta: Proposal, catalogo: EjercicioCatalogo[]): RutinaArmada {
  const porNombre = new Map(catalogo.map((c) => [c.name, c]));
  return {
    origen: propuesta.routine.days.map((_, i) => (propuesta.routine_id ? i : null)),
    dias: propuesta.routine.days.map((d) =>
      d.exercises.flatMap((e) => {
        const ejercicio = porNombre.get(e.name);
        const serie = e.sets[0];
        if (!ejercicio || !serie) return [];
        return [
          {
            id: ejercicio.id,
            sets: e.sets.length,
            amount: serie.reps ?? serie.duration_minutes ?? serie.duration_seconds ?? 1,
            weight: serie.target_weight_kg,
            rest: e.rest_seconds ?? 0,
          },
        ];
      }),
    ),
  };
}
