import { describe, expect, it } from "vitest";

import { interpretar } from "./codigoPendiente";

const AHORA = 1_800_000_000_000;
const guardado = (enviado: number) => JSON.stringify({ email: "ana@example.com", enviado });

describe("interpretar", () => {
  it("devuelve el pedido si es reciente", () => {
    expect(interpretar(guardado(AHORA - 60_000), AHORA)).toEqual({ email: "ana@example.com", enviado: AHORA - 60_000 });
  });

  it("descarta el de hace más de una hora y el que viene del futuro", () => {
    expect(interpretar(guardado(AHORA - 61 * 60_000), AHORA)).toBeNull();
    expect(interpretar(guardado(AHORA + 60_000), AHORA)).toBeNull();
  });

  it("descarta lo vacío o roto", () => {
    for (const texto of ["", "{", "null", "{}", '{"email":1,"enviado":2}']) expect(interpretar(texto, AHORA)).toBeNull();
  });
});
