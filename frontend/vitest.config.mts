import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

// Tests del frontend: solo funciones puras de src/lib por ahora, sin navegador.
export default defineConfig({
  // El mismo atajo "@/" que usa Next (tsconfig.json).
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});
