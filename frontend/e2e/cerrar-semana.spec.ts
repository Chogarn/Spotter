import { api, entrar, expect, hacerDiaPorApi, test } from "./fixtures";

test("con todos los días hechos, la semana se cierra desde Inicio", async ({ page, cuenta }) => {
  await entrar(page, cuenta);
  for (let dia = 1; dia <= cuenta.days; dia++) {
    await hacerDiaPorApi(page, cuenta.week_id, dia);
  }

  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Semana completada" })).toBeVisible();
  await page.getByRole("button", { name: "Cerrar semana" }).click();

  // El recuadro de confirmación, con el comentario opcional.
  const recuadro = page.getByRole("alertdialog");
  await expect(recuadro.getByText("¿Terminaste la semana?")).toBeVisible();
  await recuadro.getByRole("button", { name: "Cerrar semana" }).click();

  // Cerrada: Inicio ofrece seguir con la semana siguiente (sin tocarlo: llamaría a la IA).
  await expect(page.getByRole("heading", { name: "Semana 1 completada" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Generar la semana siguiente" })).toBeVisible();
  const semana = await api(page, "GET", `/weeks/${cuenta.week_id}`);
  expect(semana.status).toBe("closed");
});
