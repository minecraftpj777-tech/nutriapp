// Prueba de extremo a extremo: arranca la app compilada, recorre el panel y la API móvil.
// Uso: npm run build && node e2e/smoke.mjs   (necesita Google Chrome instalado)
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const PORT = 3100;
const BASE = `http://127.0.0.1:${PORT}`;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "nutri-e2e-"));
const server = spawn(process.execPath, [createRequire(import.meta.url).resolve("next/dist/bin/next"), "start", "-p", String(PORT)], {
  env: { ...process.env, DATABASE_PATH: path.join(dir, "e2e.db"), NODE_ENV: "production", SESSION_SECRET: "e2e-secret-e2e-secret-e2e-secret-1234" },
  stdio: ["ignore", "pipe", "pipe"],
});
let serverLog = "";
server.stdout.on("data", (d) => (serverLog += d));
server.stderr.on("data", (d) => (serverLog += d));

async function waitUp() {
  for (let i = 0; i < 60; i++) {
    try {
      await fetch(BASE + "/login");
      return;
    } catch {
      await new Promise((r) => setTimeout(r, 500));
    }
  }
  throw new Error("El servidor no arrancó:\n" + serverLog);
}

async function api(method, url, body, token) {
  const r = await fetch(BASE + url, {
    method,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: r.status, data: await r.json().catch(() => null) };
}

const step = (s) => console.log("✓", s);
let browser;
try {
  await waitUp();
  browser = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? "/usr/bin/google-chrome", args: ["--no-sandbox"] });
  const page = await browser.newPage();
  page.setDefaultTimeout(10000);

  await page.goto(BASE + "/registro");
  await page.fill('input[name="name"]', "Ana Nutri");
  await page.fill('input[name="email"]', "ana@test.es");
  await page.fill('input[name="password"]', "secreta123");
  await page.click("button:has-text('Crear cuenta')");
  await page.waitForURL("**/panel");
  await page.getByText("Hola, Ana").first().waitFor();
  step("registro de nutricionista y panel");

  await page.goto(BASE + "/pacientes/nuevo");
  await page.fill('input[name="name"]', "Pedro Prueba");
  await page.selectOption('select[name="sex"]', "hombre");
  await page.fill('input[name="birthDate"]', "1996-01-01");
  await page.fill('input[name="heightCm"]', "180");
  await page.selectOption('select[name="activityLevel"]', "moderado");
  await page.click("button:has-text('Crear paciente')");
  await page.waitForURL(/\/pacientes\/\d+$/);
  const patientUrl = page.url();
  const code = (await page.locator(".font-mono").textContent()).trim();
  assert.match(code, /^[A-Z2-9]{8}$/);
  step("alta de paciente con código " + code);

  await page.goto(patientUrl + "?tab=mediciones");
  await page.fill('input[name="weightKg"]', "80");
  await page.click("button:has-text('Guardar')");
  await page.getByText("Medición guardada").first().waitFor();
  step("medición guardada");

  await page.goto(patientUrl);
  // Mifflin: 10*80 + 6.25*180 - 5*edad + 5, actividad x1.55
  const age = new Date().getFullYear() - 1996 - (new Date() < new Date(new Date().getFullYear(), 0, 1) ? 1 : 0);
  const rest = Math.round(10 * 80 + 6.25 * 180 - 5 * age + 5);
  await page.getByRole("cell", { name: String(rest), exact: true }).waitFor();
  step(`cálculo de energía en reposo (${rest} kcal)`);

  await page.goto(patientUrl + "?tab=planes");
  await page.fill('input[name="targetKcal"]', "2000");
  await page.click("button:has-text('Crear y editar')");
  await page.waitForURL(/\/planes\/\d+$/);
  await page.selectOption('select[name="mealType"]', "comida");
  await page.fill('input[placeholder="Busca un alimento…"]', "arroz blanco");
  await page.click("button:has-text('Arroz blanco, crudo')");
  await page.fill('input[name="grams"]', "100");
  await page.click("button:has-text('Añadir')");
  await page.getByText("Arroz blanco, crudo añadido").first().waitFor();
  await page.getByText("354 kcal").first().waitFor();
  await page.click("button:has-text('Activar en la app')");
  await page.getByText("Activo en la app del cliente").first().waitFor();
  step("plan creado, alimento añadido (354 kcal) y activado");

  // Generador automático en un plan nuevo
  await page.goto(patientUrl + "?tab=planes");
  await page.fill('input[name="title"]', "Plan generado");
  await page.click("button:has-text('Crear y editar')");
  await page.waitForURL(/\/planes\/\d+$/);
  const genUrl = page.url();
  await page.fill('input[name="targetKcal"]', "2000");
  await page.check('input[name="vegetariano"]');
  await page.click("button:has-text('Generar')");
  await page.getByText("Vaciar plan para volver a generarlo").first().waitFor();
  const kcalText = await page.locator("text=Energía del día").locator("xpath=..").textContent();
  const kcal = Number(kcalText.match(/(\d+) kcal/)[1]);
  assert.ok(Math.abs(kcal - 2000) <= 100, "kcal generadas " + kcal);
  for (const meat of ["Pechuga de pollo", "Merluza", "Salmón", "Jamón", "Ternera", "Atún"]) {
    assert.equal(await page.getByRole("cell", { name: new RegExp(meat) }).count(), 0, "vegetariano sin " + meat);
  }
  // editar cantidad
  const firstGrams = page.locator('input[name="grams"][aria-label^="Gramos de"]').first();
  await firstGrams.fill("123");
  await page.locator("button[title='Guardar cantidad']").first().click();
  await page.waitForFunction(() => document.querySelector('input[aria-label^="Gramos de"]')?.value === "123");
  step(`generador automático vegetariano (${kcal} kcal) y edición de cantidades`);

  // Analíticas
  await page.goto(patientUrl + "?tab=analiticas");
  await page.selectOption('select[name="marker"]', "glucosa");
  await page.fill('input[name="value"]', "110");
  await page.click("button:has-text('Guardar')");
  await page.getByText("Glucosa en ayunas guardado").first().waitFor();
  await page.getByText("(alto)").first().waitFor();
  step("analítica registrada y marcada fuera de rango");

  // Ajustes, cobro y factura
  await page.goto(BASE + "/ajustes");
  await page.fill('input[name="taxId"]', "12345678z");
  await page.fill('input[name="vatPct"]', "21");
  await page.fill('textarea[name="address"]', "Calle Mayor 1, Madrid");
  await page.click("button:has-text('Guardar')");
  await page.getByText("Ajustes guardados").first().waitFor();
  await page.goto(patientUrl + "?tab=pagos");
  await page.fill('input[name="concept"]', "Bono 4 consultas");
  await page.fill('input[name="amount"]', "150,00");
  await page.fill('input[name="sessions"]', "4");
  await page.click("button:has-text('Guardar')");
  const year = new Date().getFullYear();
  await page.getByText(`Factura ${year}-0001`).first().waitFor();
  await page.getByText("Le quedan").first().waitFor();
  await page.goto(patientUrl + "?tab=pagos");
  await page.click(`a:has-text('${year}-0001')`);
  await page.getByText("NIF: 12345678Z").first().waitFor();
  await page.getByText("181,50 €").first().waitFor(); // 150 + 21 %
  await page.goto(BASE + "/facturacion");
  await page.getByText(`${year}-0001`).first().waitFor();
  step("cobro de bono con IVA y factura numerada");

  // Cita online con enlace de vídeo
  await page.goto(BASE + "/agenda");
  const tomorrow = new Date(Date.now() + 864e5).toISOString().slice(0, 10);
  await page.fill('input[name="date"]', tomorrow);
  await page.selectOption('select[name="kind"]', "online");
  await page.click("button:has-text('Guardar')");
  await page.getByText("Cita creada").first().waitFor();
  const video = await page.locator("a:has-text('abrir vídeo')").first().getAttribute("href");
  assert.match(video, /^https:\/\/meet\.jit\.si\/NutriApp-[0-9a-f]{18}$/);
  step("cita online con enlace de videollamada");

  // API móvil
  assert.equal((await api("GET", "/api/mobile/plan")).status, 401);
  const bad = await api("POST", "/api/mobile/register", { code: "ZZZZZZZZ", email: "x@x.es", password: "12345678" });
  assert.equal(bad.status, 404);
  const reg = await api("POST", "/api/mobile/register", { code, email: "pedro@test.es", password: "pedro1234" });
  assert.equal(reg.status, 201, JSON.stringify(reg.data));
  const again = await api("POST", "/api/mobile/register", { code, email: "otro@test.es", password: "pedro1234" });
  assert.equal(again.status, 404, "el código solo sirve una vez");
  const login = await api("POST", "/api/mobile/login", { email: "pedro@test.es", password: "pedro1234" });
  assert.equal(login.status, 200);
  const token = login.data.token;
  const plan = await api("GET", "/api/mobile/plan", null, token);
  assert.equal(plan.data.day.kcal, 354);
  assert.equal(plan.data.meals[0].id, "comida");
  assert.deepEqual(plan.data.shopping, [{ foodId: plan.data.shopping[0].foodId, name: "Arroz blanco, crudo", grams: 700 }]);
  step("cliente registrado con el código y recibe su plan");

  assert.equal((await api("POST", "/api/mobile/measurements", { weightKg: 79.5 }, token)).status, 201);
  assert.equal((await api("POST", "/api/mobile/measurements", { weightKg: 5 }, token)).status, 400);
  assert.equal((await api("POST", "/api/mobile/logs", { kind: "agua", value: 250 }, token)).status, 201);
  assert.equal((await api("POST", "/api/mobile/logs", { kind: "comida", mealType: "cena", note: "Tortilla y ensalada" }, token)).status, 201);
  assert.equal((await api("GET", "/api/mobile/logs", null, token)).data.logs.length, 2);
  assert.equal((await api("POST", "/api/mobile/questionnaire", { answers: { motivo: "Perder peso" } }, token)).status, 400);
  const profile = { sex: "hombre", birthDate: "12/04/1990", weightKg: "80,4", heightCm: 180, activityLevel: "moderado", goal: "perder_peso", restrictions: ["sin_lactosa"], allergies: "Kiwi" };
  const noProfile = await api("POST", "/api/mobile/questionnaire", { consent: true, answers: { motivo: "Perder peso" } }, token);
  assert.equal(noProfile.status, 400);
  assert.equal(noProfile.data.error, "Indica tu sexo");
  const sent = await api("POST", "/api/mobile/questionnaire", { consent: true, answers: { motivo: "Perder peso" }, profile }, token);
  assert.equal(sent.status, 201, JSON.stringify(sent.data));
  assert.equal(sent.data.planCreated, false, "ya tenía un plan de su nutricionista: no se crea otro");
  const meEnergy = (await api("GET", "/api/mobile/me", null, token)).data.energy;
  assert.ok(meEnergy && meEnergy.targetKcal === sent.data.energy.targetKcal && meEnergy.targetKcal > 1500, JSON.stringify(meEnergy));
  const q = (await api("GET", "/api/mobile/questionnaire", null, token)).data;
  assert.equal(q.profile.birthDate, "12/04/1990");
  assert.equal(q.profile.weightKg, 80.4);
  assert.equal(q.profile.goal, "perder_peso");
  assert.equal((await api("POST", "/api/mobile/messages", { content: "Hola Ana" }, token)).status, 201);
  assert.equal((await api("GET", "/api/mobile/me", null, token)).data.questionnaireDone, true);
  const appts = (await api("GET", "/api/mobile/appointments", null, token)).data.appointments;
  assert.equal(appts.length, 1);
  assert.equal(appts[0].videoUrl, video);
  const labs = (await api("GET", "/api/mobile/labs", null, token)).data.labs;
  assert.equal(labs[0].last.flag, "alto");
  assert.ok(Array.isArray(plan.data.meals[0].items[0].swaps));
  step("registros, peso, cuestionario, citas con vídeo y analíticas desde la app");

  await page.goto(BASE + "/mensajes");
  await page.getByText("Pedro Prueba").first().waitFor();
  await page.goto(patientUrl + "?tab=chat");
  await page.getByText("Hola Ana").first().waitFor();
  await page.fill('textarea[name="content"]', "Hola Pedro, ¡bien hecho!");
  await page.click("button:has-text('Enviar')");
  await page.getByText("Enviado").first().waitFor();
  const msgs = await api("GET", "/api/mobile/messages", null, token);
  assert.equal(msgs.data.messages.at(-1).content, "Hola Pedro, ¡bien hecho!");
  await page.goto(patientUrl + "?tab=cuestionario");
  await page.getByText("Perder peso").first().waitFor();
  await page.getByText("Sin lactosa").first().waitFor();
  await page.goto(patientUrl + "?tab=datos");
  assert.equal(await page.inputValue('input[name="heightCm"]'), "180");
  await page.goto(patientUrl + "?tab=registros");
  await page.getByText("Tortilla y ensalada").first().waitFor();
  step("chat en ambos sentidos, cuestionario y registros visibles en el panel");

  // Aislamiento entre nutricionistas
  const page2 = await (await browser.newContext()).newPage();
  await page2.goto(BASE + "/registro");
  await page2.fill('input[name="name"]', "Otra Nutri");
  await page2.fill('input[name="email"]', "otra@test.es");
  await page2.fill('input[name="password"]', "secreta123");
  await page2.click("button:has-text('Crear cuenta')");
  await page2.waitForURL("**/panel");
  const res = await page2.goto(patientUrl);
  assert.equal(res.status(), 404);
  step("otra nutricionista no puede ver pacientes ajenos");

  const anon = await (await browser.newContext()).newPage();
  await anon.goto(BASE + "/pacientes");
  assert.ok(anon.url().endsWith("/login"));
  step("sin sesión se redirige al login");

  console.log("\nTodas las pruebas de extremo a extremo han pasado.");
} catch (e) {
  console.error("FALLO:", e);
  console.error(serverLog.slice(-3000));
  process.exitCode = 1;
} finally {
  await browser?.close();
  server.kill();
  fs.rmSync(dir, { recursive: true, force: true });
}
