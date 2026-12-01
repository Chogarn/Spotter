import { expect, test } from "./fixtures";

test.describe("Iniciar sesión", () => {
  test("con su correo y contraseña entra y llega a Inicio", async ({ page, cuenta }) => {
    await page.goto("/login");
    await page.getByLabel("Email").fill(cuenta.email);
    await page.locator("#password").fill(cuenta.password);
    await page.getByRole("button", { name: "Entrar" }).click();

    await expect(page.getByText(`Hola, ${cuenta.name}`).filter({ visible: true })).toBeVisible();
    await expect(page).toHaveURL(/\/$/);
  });

  test("con la contraseña mal no entra y avisa", async ({ page, cuenta }) => {
    await page.goto("/login");
    await page.getByLabel("Email").fill(cuenta.email);
    await page.locator("#password").fill("una-contraseña-que-no-es");
    await page.getByRole("button", { name: "Entrar" }).click();

    await expect(page.getByRole("alert")).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });
});
