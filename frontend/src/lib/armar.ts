import { apiFetch, type Proposal, type SessionUser } from "@/lib/api";

// La rutina que arma la persona (decisión 113). Mientras la arma vive en un borrador de este
// aparato, uno por usuario; al revisarla se guarda en el servidor como una propuesta.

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

export type RutinaArmada = { goal: string; level: string; dias: ItemArmado[][] };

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

// Con qué números arranca un ejercicio recién elegido: tabla aprobada por el usuario (decisión 113),
// dentro de los rangos de R4, R8 y R25. La persona los cambia como quiera.
const INICIAL: Record<string, { series: number; reps: number; descansoCompuesto: number }> = {
  masa: { series: 3, reps: 10, descansoCompuesto: 120 },
  fuerza: { series: 3, reps: 5, descansoCompuesto: 180 },
  perder_grasa: { series: 2, reps: 10, descansoCompuesto: 120 },
  mantenerme_activo: { series: 3, reps: 10, descansoCompuesto: 120 },
};
const DESCANSO_ACCESORIO = 90;

export function itemInicial(ejercicio: EjercicioCatalogo, objetivo: string): ItemArmado {
  const { id, kind, mechanic } = ejercicio;
  if (kind === "cardio") return { id, sets: 1, amount: 20, weight: null, rest: 0 };
  const { series, reps, descansoCompuesto } = INICIAL[objetivo] ?? INICIAL.masa;
  const compuesto = kind === "strength" && mechanic === "compound";
  return {
    id,
    sets: series,
    amount: kind === "isometric" ? 30 : reps,
    weight: null,
    rest: compuesto ? descansoCompuesto : DESCANSO_ACCESORIO,
  };
}

const VIGENCIA_MS = 7 * 24 * 60 * 60 * 1000;
const clave = (usuario: number) => `spotter:rutina-borrador:${usuario}`;

export function leerBorrador(usuario: number): RutinaArmada | null {
  try {
    const b = JSON.parse(window.localStorage.getItem(clave(usuario)) ?? "null");
    const numero = (x: unknown) => typeof x === "number" && Number.isFinite(x);
    const valido =
      b?.v === 1 &&
      numero(b.t) &&
      Date.now() - b.t < VIGENCIA_MS &&
      typeof b.goal === "string" &&
      typeof b.level === "string" &&
      Array.isArray(b.dias) &&
      b.dias.length > 0 &&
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
    return valido ? { goal: b.goal, level: b.level, dias: b.dias } : null;
  } catch {
    return null; // sin acceso al almacenamiento o contenido dañado
  }
}

export function guardarBorrador(usuario: number, rutina: RutinaArmada) {
  try {
    window.localStorage.setItem(clave(usuario), JSON.stringify({ v: 1, t: Date.now(), ...rutina }));
  } catch {
    // Sin almacenamiento se puede seguir: solo no queda guardada al salir.
  }
}

export function borrarBorrador(usuario: number) {
  try {
    window.localStorage.removeItem(clave(usuario));
  } catch {}
}

export async function pedirUsuario(): Promise<number> {
  const res = await apiFetch(`/auth/me`);
  if (!res.ok) throw new Error("No se pudo saber quién sos. Volvé a iniciar sesión.");
  return ((await res.json()) as SessionUser).id;
}

// Una rutina propia que ya se mandó a revisar, de vuelta a editable.
export function desdePropuesta(propuesta: Proposal, catalogo: EjercicioCatalogo[]): RutinaArmada {
  const porNombre = new Map(catalogo.map((c) => [c.name, c]));
  return {
    goal: propuesta.goal,
    level: propuesta.level,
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
