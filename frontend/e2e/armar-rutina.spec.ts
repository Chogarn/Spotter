import { api, entrar, expect, test } from "./fixtures";

// "Armarla yo" (decisión 160): de elegir el camino a la semana creada, sin IA.
test("la persona arma su rutina, ve los avisos y la acepta", async ({ page, cuenta }) => {
  await entrar(page, cuenta);
  await api(page, "POST", `/weeks/${cuenta.week_id}/close`);

  await page.goto("/");
  await page.getByRole("button", { name: /^Nueva rutina/ }).click();
  const continuar = page.getByRole("button", { name: "Continuar", exact: true });
  for (const opcion of [/^Armarla yo/, /^fuerza/, /^intermedio/]) {
    await page.getByRole("radio", { name: opcion }).click();
    await continuar.click();
  }
  await expect(page.getByRole("radio", { name: "2", exact: true })).toHaveCount(0);
  await page.getByRole("radio", { name: "3", exact: true }).click();
  await page.getByRole("button", { name: "Elegir ejercicios" }).click();
  await expect(page).toHaveURL(/\/rutina\/armar$/);

  const elegidos = ["Press de banca con barra", "Sentadilla con barra", "Plancha abdominal"];
  for (const [i, nombre] of elegidos.entries()) {
    if (i > 0) await page.getByRole("button", { name: new RegExp(`^Día ${i + 1}`) }).first().click();
    await expect(page.getByRole("heading", { name: `Día ${i + 1}`, exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Agregar ejercicio" }).click();
    await page.getByRole("searchbox", { name: "Buscar ejercicio" }).fill(nombre);
    await page.getByRole("button", { name: new RegExp(`^${nombre}`) }).click();
    await page.getByRole("button", { name: `Agregar al Día ${i + 1}` }).click();
    await expect(page.getByRole("button", { name: `Editar ${nombre}` })).toBeVisible();
  }

  // Lo armado queda en el navegador: sobrevive a recargar.
  await page.reload();
  await expect(page.getByRole("button", { name: `Editar ${elegidos[0]}` })).toBeVisible();
  await expect(page.getByText("3 × 5", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Revisar rutina" }).click();
  await expect(page.getByText("La armaste vos")).toBeVisible();
  await page.getByRole("tab", { name: /^Avisos/ }).click();
  await expect(page.getByText("Son avisos: podés aceptarla igual.")).toBeVisible();
  await expect(page.getByText(/Faltan grupos musculares grandes/)).toBeVisible();

  await page.getByRole("button", { name: "Aceptar" }).click();
  await expect(page.getByRole("heading", { name: "Tu rutina ya está lista" })).toBeVisible();
  const semana = await api(page, "GET", "/weeks/active");
  expect(semana.id).not.toBe(cuenta.week_id);
});
