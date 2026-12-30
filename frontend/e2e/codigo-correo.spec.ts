import { expect, test } from "@playwright/test";

// El código de 6 números del correo (decisión 168). La API se simula: el envío y las reglas del código
// los prueba el backend; acá, que los discos se carguen, avisen y manden lo que corresponde.
test("el registro se confirma con el código, y la pantalla sigue ahí al volver del correo", async ({ page }) => {
  const mandados: unknown[] = [];
  await page.route("**/auth/register", (r) => r.fulfill({ status: 202, json: { message: "ok" } }));
  await page.route("**/auth/verify", (r) => {
    if (r.request().method() === "POST") mandados.push(r.request().postDataJSON());
    return r.fulfill({ status: 400, json: { detail: "El código no es correcto o venció. Revisalo o pedí otro." } });
  });

  await page.goto("/registro");
  await page.getByLabel("Nombre").fill("Ana");
  await page.getByLabel("Email").fill("Ana@Example.com");
  await page.locator("#password").fill("una-clave-larga");
  await page.getByRole("button", { name: "Crear cuenta" }).click();

  const codigo = page.getByLabel("Código de 6 números");
  await expect(codigo).toBeFocused();
  await expect(page.getByText("Reenviar código en")).toBeVisible();

  await page.reload(); // como si el teléfono hubiera cerrado la app
  await expect(page.getByText("ana@example.com")).toBeVisible();

  await codigo.fill("482 913"); // pegado con un espacio: se limpia y se manda solo
  await expect(page.getByRole("alert").filter({ hasText: "no es correcto" })).toBeVisible();
  expect(mandados).toEqual([{ email: "ana@example.com", code: "482913" }]);

  await codigo.press("End");
  await codigo.pressSequentially("1"); // después de un error, seguir escribiendo empieza otro código
  await expect(codigo).toHaveValue("1");

  await page.getByRole("button", { name: "Usar otro correo" }).click();
  await expect(page.getByRole("button", { name: "Crear cuenta" })).toBeVisible();
});
