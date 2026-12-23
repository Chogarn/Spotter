import { describe, expect, it } from "vitest";

import { antesDeSerie, tituloDia } from "./format";

describe("tituloDia", () => {
  it("saca la letra suelta del final", () => {
    expect(tituloDia("Cardio A")).toBe("Cardio");
    expect(tituloDia("Torso B")).toBe("Torso");
  });

  it("deja igual un título sin letra al final", () => {
    expect(tituloDia("Torso")).toBe("Torso");
    expect(tituloDia("Empuje")).toBe("Empuje");
  });

  it("no toca una letra que forma parte de una palabra", () => {
    expect(tituloDia("Pierna completa")).toBe("Pierna completa");
  });
});

describe("antesDeSerie", () => {
  const vacia = { reps: null, weight_kg: null, duration_minutes: null, duration_seconds: null };

  it("muestra kilos y repeticiones en dos renglones", () => {
    expect(antesDeSerie("strength", { ...vacia, reps: 10, weight_kg: 47.5 })).toEqual(["47,5 kg", "× 10"]);
  });

  it("sin peso, solo las repeticiones", () => {
    expect(antesDeSerie("strength", { ...vacia, reps: 12 })).toEqual(["× 12"]);
  });

  it("cardio en minutos e isométricos en segundos", () => {
    expect(antesDeSerie("cardio", { ...vacia, duration_minutes: 20 })).toEqual(["20 min"]);
    expect(antesDeSerie("isometric", { ...vacia, duration_seconds: 40 })).toEqual(["40 s"]);
  });

  it("una raya si no se registró o la serie no existía", () => {
    expect(antesDeSerie("strength", null)).toEqual(["—"]);
    expect(antesDeSerie("strength", undefined)).toEqual(["—"]);
  });
});
