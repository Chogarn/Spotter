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
