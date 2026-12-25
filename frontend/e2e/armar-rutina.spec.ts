import { API, api, entrar, expect, test } from "./fixtures";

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

// La semana siguiente de una rutina propia (decisión 162): la anterior copiada, para ajustarla sin IA.
test("la semana 2 de una rutina propia se copia, se ajusta y se acepta", async ({ page, cuenta }) => {
  await entrar(page, cuenta);
  await api(page, "POST", `/weeks/${cuenta.week_id}/close`);
  const ejercicio = { catalog_id: "press_banca_mancuernas", sets: 2, amount: 10, weight_kg: 20, rest_seconds: 60 };
  const creada = await page.request.post(`${API}/proposals/manual`, {
    data: { goal: "masa", level: "intermedio", days: Array.from({ length: 3 }, () => ({ exercises: [ejercicio] })) },
  });
  const aceptada = await api(page, "POST", `/proposals/${(await creada.json()).id}/accept`);
  const semana = aceptada.week_id;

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
  await expect(page.getByText("2 × 10 · 22,5 kg", { exact: true })).toBeVisible();
  await expect(page.getByText("Semana pasada: 2 × 12 · 22,5 kg")).toBeVisible();

  // Se ajusta y queda guardado aunque se recargue.
  await page.getByRole("button", { name: "Editar Press de banca con mancuernas" }).click();
  await page.getByRole("button", { name: "Subir Peso (kg)" }).click();
  await page.getByRole("button", { name: "Guardar", exact: true }).click();
  await page.reload();
  await expect(page.getByText("2 × 10 · 25 kg", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: /^Día 2/ }).first().click();
  await expect(page.getByText("Semana pasada: no lo hiciste")).toBeVisible();

  await page.getByRole("button", { name: "Revisar semana" }).click();
  await expect(page.getByRole("heading", { name: "Tu semana 2" })).toBeVisible();
  // "Seguir editando" vuelve con lo cambiado.
  await page.getByRole("button", { name: "Seguir editando" }).click();
  await expect(page.getByText("2 × 10 · 25 kg", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Revisar semana" }).click();
  await page.getByRole("tab", { name: /^Cambios/ }).click();
  await expect(page.getByText("Comparado con lo planificado en la semana 1.")).toBeVisible();

  await page.getByRole("button", { name: "Aceptar" }).click();
  await expect(page.getByRole("heading", { name: "Tu semana 2 ya está lista" })).toBeVisible();
});
