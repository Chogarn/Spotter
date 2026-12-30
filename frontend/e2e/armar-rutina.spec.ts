import { API, api, entrar, expect, test } from "./fixtures";

// La rutina manual (decisión 164): de la planilla en blanco a la semana creada, sin IA ni avisos.
test("la persona arma su rutina en la planilla y la guarda", async ({ page, cuenta }) => {
  await entrar(page, cuenta);
  await api(page, "POST", `/weeks/${cuenta.week_id}/close`);

  await page.goto("/");
  await page.getByRole("button", { name: "Rutina manual" }).click();
  await expect(page).toHaveURL(/\/rutina\/armar$/);

  await expect(page.getByRole("button", { name: "Guardar rutina" })).toBeDisabled();

  const elegidos = ["Press de banca con barra", "Dominadas"]; // la segunda es de nivel avanzado
  for (const [i, nombre] of elegidos.entries()) {
    if (i > 0) await page.getByRole("button", { name: "Agregar día" }).click();
    await expect(page.getByRole("heading", { name: `Día ${i + 1}`, exact: true })).toBeVisible();
    await page.getByRole("button", { name: `Agregar ejercicio al Día ${i + 1}` }).click();
    await page.getByRole("searchbox", { name: "Buscar ejercicio" }).fill(nombre);
    await page.getByRole("button", { name: new RegExp(`^${nombre} (Pecho|Espalda) ·`) }).first().click();
    await page.getByRole("button", { name: `Agregar al Día ${i + 1}` }).click();
    await expect(page.getByRole("button", { name: `Editar ${nombre}` })).toBeVisible();
  }

  // Lo armado queda en el navegador: sobrevive a recargar.
  await page.reload();
  await expect(page.getByRole("button", { name: `Editar ${elegidos[0]}` })).toBeVisible();
  await expect(page.getByText("2 días · 2 ejercicios")).toBeVisible();

  // Un día vacío no se puede guardar; se quita y listo.
  await page.getByRole("button", { name: "Agregar día" }).click();
  await page.getByRole("button", { name: "Guardar rutina" }).click();
  await expect(page.getByText("El Día 3 no tiene ejercicios: agregale uno o quitalo.")).toBeVisible();
  await page.getByRole("button", { name: "Quitar Día 3" }).click();
  await page.getByRole("button", { name: "Guardar rutina" }).click();

  await expect(page).toHaveURL(/\/entrenar$/);
  await expect(page.getByText("Te toca")).toBeVisible();
  const semana = await api(page, "GET", "/weeks/active");
  expect(semana.id).not.toBe(cuenta.week_id);
});

// La semana siguiente de una rutina propia (decisión 162): la anterior copiada, para ajustarla sin IA.
test("la semana 2 de una rutina propia se copia, se ajusta y se acepta", async ({ page, cuenta }) => {
  await entrar(page, cuenta);
  await api(page, "POST", `/weeks/${cuenta.week_id}/close`);
  const ejercicio = { catalog_id: "press_banca_mancuernas", sets: 2, amount: 10, weight_kg: 20, rest_seconds: 60 };
  const creada = await page.request.post(`${API}/proposals/manual`, {
    data: { days: Array.from({ length: 3 }, () => ({ exercises: [ejercicio] })) },
  });
  const semana = (await creada.json()).week_id;

  // El Día 1 con más peso que el planificado; los otros dos quedan sin hacer.
  const dia = await api(page, "GET", `/weeks/${semana}/days/1`);
  for (const serie of dia.exercises[0].sets) {
    const res = await page.request.put(`${API}/weeks/${semana}/days/1/sets/${serie.id}`, {
      data: { reps: 12, weight_kg: 22.5 },
    });
    expect(res.ok()).toBeTruthy();
  }
  await api(page, "POST", `/weeks/${semana}/close`);

  await page.goto("/");
  await expect(page.getByRole("button", { name: "Generar la semana siguiente" })).toHaveCount(0);
  await page.getByRole("button", { name: "Armar la semana siguiente" }).click();
  await expect(page.getByRole("heading", { name: "Armá la semana 2" })).toBeVisible();
  const banca = page.getByRole("button", { name: "Editar Press de banca con mancuernas" });
  await expect(banca.first()).toContainText("22,5");
  await expect(page.getByText("Semana pasada: 2 × 12 · 22,5 kg")).toBeVisible();

  // Se ajusta y queda guardado aunque se recargue.
  await banca.first().click();
  await page.getByRole("button", { name: "Subir Peso (kg)" }).click();
  await page.getByRole("button", { name: "Guardar", exact: true }).click();
  await page.reload();
  await expect(banca.first()).toContainText("25");
  await expect(page.getByText("Semana pasada: no lo hiciste")).toHaveCount(2);

  await page.getByRole("button", { name: "Guardar semana" }).click();
  await expect(page).toHaveURL(/\/entrenar$/);
  await expect(page.getByText(/semana 2$/)).toBeVisible();
});
