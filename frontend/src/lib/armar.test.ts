import { describe, expect, it } from "vitest";

import { desdeSemana, textoHecho } from "./armar";

const serie = (reps: number | null, weight_kg: number | null = null, mas = {}) => ({
  reps,
  weight_kg,
  duration_minutes: null,
  duration_seconds: null,
  ...mas,
});

describe("textoHecho", () => {
  it("junta las series iguales", () => {
    expect(textoHecho([serie(12, 22.5), serie(12, 22.5), serie(12, 22.5)])).toBe("3 × 12 · 22,5 kg");
    expect(textoHecho([serie(15), serie(15)])).toBe("2 × 15");
  });

  it("muestra serie por serie lo que no fue igual", () => {
    expect(textoHecho([serie(12, 20), serie(10, 20), serie(8, 20)])).toBe("12, 10, 8 · 20 kg");
    expect(textoHecho([serie(12, 22.5), serie(8, 25)])).toBe("12 × 22,5 kg, 8 × 25 kg");
  });

  it("no cuenta las series sin registrar", () => {
    expect(textoHecho([serie(10, 40), null, null])).toBe("1 × 10 · 40 kg");
    expect(textoHecho([null, null])).toBe("no lo hiciste");
  });

  it("usa la unidad del cardio y de los isométricos", () => {
    expect(textoHecho([serie(null, null, { duration_minutes: 25 })])).toBe("25 min");
    expect(textoHecho([serie(null, null, { duration_seconds: 30 }), serie(null, null, { duration_seconds: 30 })])).toBe(
      "2 × 30 s",
    );
  });
});

it("desdeSemana copia los días y deja afuera lo realizado", () => {
  const armada = desdeSemana({
    routine_id: 1,
    goal: "masa",
    level: "intermedio",
    week_number: 2,
    days: [[{ catalog_id: "prensa_piernas", sets: 3, amount: 10, weight_kg: 80, rest_seconds: 120, done: [null] }]],
  });
  expect(armada).toEqual({
    goal: "masa",
    level: "intermedio",
    dias: [[{ id: "prensa_piernas", sets: 3, amount: 10, weight: 80, rest: 120 }]],
  });
});
