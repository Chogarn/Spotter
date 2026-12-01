import { defineConfig, devices } from "@playwright/test";

// Tests de pantallas (Playwright): un navegador de verdad recorre la app entera, con el backend y la
// base, como una persona. Cada test crea su propio usuario descartable y lo borra al terminar
// (`e2e/fixtures.ts`). En tu compu corren contra el Docker de desarrollo con el Edge de Windows; en
// el CI, contra la app compilada con el Chromium de Playwright.
const enCI = !!process.env.CI;

export default defineConfig({
  testDir: "./e2e",
  // De a uno: comparten el servidor de desarrollo, que compila cada pantalla la primera vez.
  workers: 1,
  fullyParallel: false,
  forbidOnly: enCI,
  retries: enCI ? 1 : 0,
  // En desarrollo, la primera carga de cada pantalla tarda de 10 a 30 s (Next compila).
  timeout: 120_000,
  expect: { timeout: 30_000 },
  reporter: enCI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3001",
    ...devices["Pixel 7"],
    viewport: { width: 390, height: 844 },
    locale: "es-AR",
    // Sin CI se usa el Edge que ya está instalado en Windows: no hay que bajar navegadores.
    channel: enCI ? undefined : "msedge",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
});
