import type { DayDetail } from "./api";

// Los números de la pantalla final del día: las series registradas, los kilos movidos (repeticiones
// por peso, como el Resumen semanal) y los minutos de cardio. Se cuentan con lo registrado en
// pantalla, sin pedir nada al servidor.
export type NumerosDelDia = { series: number; kg: number; cardio: number };

export function numerosDelDia(dia: DayDetail): NumerosDelDia {
  let series = 0;
  let kg = 0;
  let cardio = 0;
  for (const ejercicio of dia.exercises) {
    for (const serie of ejercicio.sets) {
      const real = serie.real;
      if (!real) continue;
      series += 1;
      if (real.reps != null && real.weight_kg != null) kg += real.reps * real.weight_kg;
      cardio += real.duration_minutes ?? 0;
    }
  }
  return { series, kg: Math.round(kg), cardio };
}

// La sesión en minutos, desde "Empezar día" hasta `hasta`, sin lo detenido. Null si no empezó.
export function minutosDeSesion(dia: DayDetail, hasta: number): number | null {
  if (!dia.started_at) return null;
  const ms = hasta - new Date(dia.started_at).getTime() - (dia.paused_seconds ?? 0) * 1000;
  return Math.max(0, Math.round(ms / 60000));
}
