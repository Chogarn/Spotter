import { describe, expect, it } from "vitest";

import type { DayDetail, ExerciseItem, RealSet } from "./api";
import { minutosDeSesion, numerosDelDia } from "./cierreDia";

const real = (r: Partial<RealSet>): RealSet => ({
  reps: null,
  duration_minutes: null,
  duration_seconds: null,
  weight_kg: null,
  ...r,
});

const ejercicio = (reales: (RealSet | null)[]): ExerciseItem =>
  ({
    sets: reales.map((r) => ({
      reps: null,
      duration_minutes: null,
      duration_seconds: null,
      target_weight_kg: null,
      real: r,
    })),
  }) as unknown as ExerciseItem;

const dia = (exercises: ExerciseItem[], extra: Partial<DayDetail> = {}): DayDetail =>
  ({ exercises, started_at: null, paused_seconds: 0, ...extra }) as unknown as DayDetail;

describe("numerosDelDia", () => {
  it("cuenta solo las series registradas y suma repeticiones por peso", () => {
    const d = dia([
      ejercicio([real({ reps: 10, weight_kg: 50 }), real({ reps: 8, weight_kg: 50 }), null]),
      ejercicio([real({ reps: 12 })]), // sin peso: cuenta la serie, no los kilos
    ]);
    expect(numerosDelDia(d)).toEqual({ series: 3, kg: 900, cardio: 0 });
  });

  it("suma los minutos de cardio aparte", () => {
    const d = dia([ejercicio([real({ duration_minutes: 20 })]), ejercicio([real({ duration_seconds: 45 })])]);
    expect(numerosDelDia(d)).toEqual({ series: 2, kg: 0, cardio: 20 });
  });

  it("un día sin nada registrado da todo en cero", () => {
    expect(numerosDelDia(dia([ejercicio([null, null])]))).toEqual({ series: 0, kg: 0, cardio: 0 });
  });
});

describe("minutosDeSesion", () => {
  const inicio = "2026-11-29T10:00:00Z";
  const t = (min: number) => new Date(inicio).getTime() + min * 60000;

  it("null si el día no empezó", () => {
    expect(minutosDeSesion(dia([]), t(30))).toBeNull();
  });

  it("descuenta lo detenido", () => {
    expect(minutosDeSesion(dia([], { started_at: inicio, paused_seconds: 600 }), t(52))).toBe(42);
  });
});
