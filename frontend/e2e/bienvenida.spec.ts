import { expect, test } from "@playwright/test";

// La portada pública (decisión 167), sin sesión.
test("la Bienvenida lleva a crear la cuenta y a iniciar sesión, y entra a 360 px", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Cada semana, los kilos que te tocan");
  await expect(page.getByRole("button", { name: "Ver la demo (3 min)" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Aviso legal/ })).toBeVisible();
  // Nada de texto ni botones se sale por el costado (la barra sí, a propósito: es un dibujo).
  const afuera = await page
    .locator("h1, h2, p, a, img")
    .evaluateAll((es) => es.filter((e) => e.getBoundingClientRect().right > 360).map((e) => e.textContent));
  expect(afuera).toEqual([]);

  await page.getByRole("button", { name: "Crear cuenta" }).first().click();
  await expect(page).toHaveURL(/\/registro$/);

  await page.goto("/");
  await page.getByRole("link", { name: "Iniciar sesión" }).first().click();
  await expect(page).toHaveURL(/\/login$/);
});
