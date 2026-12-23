import { api, entrar, expect, test } from "./fixtures";

// El Día 1 de la cuenta de prueba: 1 ejercicio con 2 series de 10 reps con 40 kg y 60 s de descanso.

test.describe("Modo entrenar", () => {
  test("\"Serie hecha\" guarda la serie y arranca solo el descanso", async ({ page, cuenta }) => {
    await entrar(page, cuenta);
    await page.goto(`/semanas/${cuenta.week_id}/dia/1/entrenar`);

    await page.getByRole("button", { name: "Serie hecha" }).click();

    // Hay dos relojes: el de la sesión y el del descanso.
    await expect(page.getByRole("timer", { name: /^Descanso: quedan/ })).toBeVisible();
    await expect(page.getByText("Sigue:")).toBeVisible();
    await expect(page.getByRole("button", { name: /Saltar descanso/ })).toBeVisible();

    const dia = await api(page, "GET", `/weeks/${cuenta.week_id}/days/1`);
    const [primera, segunda] = dia.exercises[0].sets;
    expect(primera.real).not.toBeNull();
    expect(segunda.real).toBeNull();
  });

  test("la tabla de series muestra la columna \"Antes\" y entra a 360 px", async ({ page, cuenta }) => {
    await page.setViewportSize({ width: 360, height: 780 });
    await entrar(page, cuenta);
    const entrenar = `/semanas/${cuenta.week_id}/dia/1/entrenar`;
    const tabla = page.getByRole("button", { name: "Series · kilos y reps" });

    // Primera semana de la rutina: no hay con qué comparar y la columna no aparece.
    await page.goto(entrenar);
    await tabla.click();
    await expect(page.getByRole("columnheader", { name: "Kilos" })).toBeVisible();
    await expect(page.getByRole("columnheader", { name: "Antes" })).toHaveCount(0);

    // Con semana anterior (simulada en la respuesta de la API): la serie 1 con dato, la 2 sin registrar.
    await page.route(`**/weeks/${cuenta.week_id}/days/1`, async (route) => {
      const respuesta = await route.fetch();
      const dia = await respuesta.json();
      const vacia = { duration_minutes: null, duration_seconds: null };
      dia.exercises[0].previous = [{ reps: 12, weight_kg: 102.5, ...vacia }, null];
      dia.exercises[0].sets[0].target_weight_kg = 102.5;
      await route.fulfill({ response: respuesta, json: dia });
    });
    await page.goto(entrenar);
    await tabla.click();
    await expect(page.getByRole("columnheader", { name: "Antes" })).toBeVisible();
    await expect(page.getByRole("row").nth(1)).toContainText("102,5 kg× 12");
    await expect(page.getByRole("row").nth(2)).toContainText("—");

    // Nada se sale de la pantalla y el peso largo entra entero en su casilla.
    const ancho = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(ancho).toBeLessThanOrEqual(360);
    const kilos = page.getByRole("textbox", { name: "Serie 1: kilos" });
    await expect(kilos).toHaveValue("102,5");
    expect(await kilos.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true);
  });

  test("al terminar el día muestra el fin del día y \"Cerrar\" lo cierra", async ({ page, cuenta }) => {
    await entrar(page, cuenta);
    await page.goto(`/semanas/${cuenta.week_id}/dia/1/entrenar`);

    await page.getByRole("button", { name: "Serie hecha" }).click();
    await page.getByRole("button", { name: /Saltar descanso/ }).click();
    await page.getByRole("button", { name: "Serie hecha" }).click();

    // La pantalla de fin del día (decisión 154): 2 series y 800 kg (2 × 10 reps × 40 kg).
    await expect(page.getByRole("heading", { name: "Día 1 completado" })).toBeVisible();
    await expect(page.getByText("series", { exact: true })).toBeVisible();
    await expect(page.getByText("800kg")).toBeVisible();

    await page.getByRole("button", { name: "Cerrar" }).click();

    // Vuelve a Inicio, que ya muestra el Día 2.
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("heading", { name: "Día 2" }).filter({ visible: true })).toBeVisible();
    const semana = await api(page, "GET", `/weeks/${cuenta.week_id}`);
    expect(semana.days[0].state).toBe("completed");
  });
});
