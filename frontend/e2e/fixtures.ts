import { execSync } from "node:child_process";
import { test as base, expect, type Page } from "@playwright/test";

// La API del backend. En desarrollo es otro puerto; la cookie de sesión vale igual para el frontend
// porque las cookies son por nombre de máquina (localhost), no por puerto.
export const API = process.env.E2E_API_URL ?? "http://localhost:8000";

// Cómo se corre el script que crea y borra el usuario de prueba (`app/scripts/e2e_usuario.py`).
// Por defecto, dentro del contenedor de desarrollo; el CI lo cambia por el Python de la máquina.
const SEMBRAR =
  process.env.E2E_SEED ??
  "docker compose -f ../docker-compose.dev.yml exec -T backend python -m app.scripts.e2e_usuario";

export type Cuenta = {
  email: string;
  password: string;
  name: string;
  week_id: number;
  days: number;
};

function sembrar(args: string): string {
  return execSync(`${SEMBRAR} ${args}`, { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] });
}

// Cada test recibe una cuenta nueva (con una semana activa de 2 días) y la borra al terminar.
export const test = base.extend<{ cuenta: Cuenta }>({
  // El segundo parámetro no se llama `use` (como en la documentación de Playwright) porque el lint
  // de React lo confunde con el hook `use`.
  cuenta: async ({}, entregar) => {
    const cuenta: Cuenta = JSON.parse(sembrar("crear"));
    try {
      await entregar(cuenta);
    } finally {
      sembrar(`borrar ${cuenta.email}`);
    }
  },
});

export { expect };

// Inicia sesión por la API (más rápido que el formulario, que ya prueba `login.spec.ts`). La cookie
// queda en el navegador del test.
export async function entrar(page: Page, cuenta: Cuenta) {
  const res = await page.request.post(`${API}/auth/login`, {
    data: { email: cuenta.email, password: cuenta.password, remember: false },
  });
  expect(res.ok(), `login: ${res.status()}`).toBeTruthy();
}

// Llama a la API con la sesión del test y falla si responde con error.
export async function api(page: Page, metodo: "GET" | "POST", ruta: string) {
  const res = await page.request.fetch(`${API}${ruta}`, { method: metodo });
  expect(res.ok(), `${metodo} ${ruta}: ${res.status()}`).toBeTruthy();
  return res.json();
}

// Hace un día entero por la API, como si se hubiera entrenado: empieza, marca cada serie y lo cierra.
export async function hacerDiaPorApi(page: Page, semana: number, dia: number) {
  const detalle = await api(page, "GET", `/weeks/${semana}/days/${dia}`);
  await api(page, "POST", `/weeks/${semana}/days/${dia}/start`);
  for (const ejercicio of detalle.exercises) {
    for (const serie of ejercicio.sets) {
      await api(page, "POST", `/weeks/${semana}/days/${dia}/sets/${serie.id}/done`);
    }
  }
  await api(page, "POST", `/weeks/${semana}/days/${dia}/complete`);
}
