// Prueba de la app del cliente (versión web del bundle de Expo) contra el servidor real.
// Uso (desde la raíz):
//   npm run build -w web
//   EXPO_PUBLIC_API_URL=http://127.0.0.1:3100 npx expo export --platform web --output-dir /tmp/mobile-web (en apps/mobile)
//   node apps/mobile/e2e/mobile-web.mjs /tmp/mobile-web
import { spawn, execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { chromium } from "playwright-core";

const webDir = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../../web");
// Con "--same-origin" se prueba la versión web que sirve el propio panel en /app.
const sameOrigin = process.argv[2] === "--same-origin";
const dist = path.resolve(sameOrigin ? "/nonexistent" : (process.argv[2] ?? "/tmp/mobile-web"));
const APP = sameOrigin ? "http://127.0.0.1:3100/app" : "http://127.0.0.1:8099";
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "nutri-mobile-e2e-"));
const env = { ...process.env, DATABASE_PATH: path.join(tmp, "db.sqlite"), SESSION_SECRET: "e2e-secret-e2e-secret-e2e-secret-1234", NODE_ENV: "production" };

execFileSync("npx", ["tsx", "scripts/seed.ts"], { cwd: webDir, env, stdio: "inherit" });
const nextBin = createRequire(path.join(webDir, "package.json")).resolve("next/dist/bin/next");
const server = spawn(process.execPath, [nextBin, "start", "-p", "3100"], { cwd: webDir, env, stdio: "ignore" });

const types = { ".js": "text/javascript", ".html": "text/html", ".ico": "image/x-icon", ".png": "image/png", ".ttf": "font/ttf", ".json": "application/json" };
const statics = http.createServer((req, res) => {
  let f = path.join(dist, decodeURIComponent(new URL(req.url, "http://x").pathname));
  if (!f.startsWith(dist) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(dist, "index.html");
  res.writeHead(200, { "Content-Type": types[path.extname(f)] ?? "application/octet-stream" });
  fs.createReadStream(f).pipe(res);
});
if (!sameOrigin) statics.listen(8099);

const step = (s) => console.log("✓", s);
let browser;
try {
  for (let i = 0; i < 60; i++) {
    try { await fetch("http://127.0.0.1:3100/login"); break; } catch { await new Promise((r) => setTimeout(r, 500)); }
  }
  browser = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? "/usr/bin/google-chrome", args: ["--no-sandbox"] });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));

  await page.goto(APP + "/");
  await page.getByText("Crear cuenta con mi código").first().waitFor();
  await page.getByPlaceholder("ABCD2345").waitFor({ state: "detached" });
  const inputs = page.locator("input");
  await inputs.nth(0).fill("cliente@nutriapp.es");
  await inputs.nth(1).fill("demo1234");
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.getByText("Antes de empezar").first().waitFor();
  // Sus datos ya los tenía la nutricionista: aparecen rellenos
  await page.getByPlaceholder("31/12/1990").and(page.locator('[value="12/04/1990"]')).waitFor();
  step("login del cliente y paso al cuestionario inicial");

  await page.getByRole("button", { name: "Crear mi plan" }).click();
  await page.getByText("tienes que aceptar").first().waitFor();
  await page.getByRole("checkbox").last().click();
  await page.getByRole("button", { name: "Crear mi plan" }).click();
  await page.getByText("Plan semana 1").first().waitFor();
  await page.getByText("Hola, Carlos").first().waitFor();
  await page.getByText("Tus calorías del día · Perder peso").first().waitFor();
  await page.getByText("Próxima cita").first().waitFor();
  await page.getByText("Entrar a la videollamada").first().waitFor();
  await page.getByText("Cambiar por…").first().click();
  await page.getByText(/• .+: \d+ g/).first().waitFor();
  step("cuestionario con consentimiento; plan con cambios equivalentes y cita con videollamada");

  await page.goto(APP + "/compra");
  await page.getByText("Aceite de oliva virgen extra").first().waitFor();
  await page.getByText("175 g").first().waitFor(); // (15 + 10) g x 7 días
  step("lista de la compra semanal (aceite 175 g)");

  await page.goto(APP + "/diario");
  await page.getByText("+ 250 ml").click();
  await page.getByText("0,25 de 2 L").first().waitFor();
  step("registro de agua");

  await page.goto(APP + "/progreso");
  await page.getByText("84,3 kg").first().waitFor();
  await page.getByPlaceholder("Ej.: 72,5").fill("83,9");
  await page.getByRole("button", { name: "Guardar peso" }).click();
  await page.getByText("83,9 kg").first().waitFor();
  await page.getByText("Mis analíticas").first().waitFor();
  await page.getByText("212 mg/dL").first().waitFor();
  step("progreso de peso, registro desde casa y analíticas");

  await page.goto(APP + "/chat");
  await page.getByText("¿puedo cambiar la merluza por salmón?").first().waitFor();
  await page.getByPlaceholder("Escribe un mensaje…").fill("Mensaje de prueba desde la app");
  await page.getByRole("button", { name: "Enviar" }).click();
  await page.getByText("Mensaje de prueba desde la app").first().waitFor();
  step("chat con la nutricionista");

  await page.goto(APP + "/cuenta");
  await page.getByText("Tu nutricionista: Laura Gómez").first().waitFor();
  await page.getByText("Entrar a la videollamada").first().waitFor();
  await page.getByRole("button", { name: "Cerrar sesión" }).click();
  await page.getByText("Crear cuenta con mi código").first().waitFor();
  step("cuenta y cierre de sesión");

  // Cliente nuevo sin plan: rellena sus datos y la app le prepara un plan inicial con sus calorías
  await page.getByText("Crear cuenta con mi código").first().click();
  await page.getByPlaceholder("ABCD2345").fill("DEMO6789");
  await page.locator("input").nth(1).fill("marta@test.es");
  await page.locator("input").nth(2).fill("marta12345");
  await page.getByRole("button", { name: "Crear cuenta" }).click();
  await page.getByText("Tus datos").first().waitFor();
  await page.getByPlaceholder("31/12/1990").fill("");
  await page.getByPlaceholder("70,5").fill("64");
  await page.getByPlaceholder("170").fill("164");
  await page.getByRole("radio", { name: "Mujer" }).click();
  await page.getByRole("radio", { name: "Ligero (1-3 días/semana)" }).click();
  await page.getByRole("radio", { name: "Perder peso" }).click();
  await page.getByRole("checkbox", { name: "Vegetariano" }).click();
  await page.getByRole("checkbox").last().click(); // consentimiento
  await page.getByRole("button", { name: "Crear mi plan" }).click();
  await page.getByText("Escribe tu fecha de nacimiento así: 31/12/1990").first().waitFor();
  await page.getByPlaceholder("31/12/1990").fill("03/09/1995");
  await page.getByRole("button", { name: "Crear mi plan" }).click();
  await page.getByText("Plan inicial").first().waitFor();
  const now = new Date();
  const age = now.getFullYear() - 1995 - (now.getMonth() < 8 || (now.getMonth() === 8 && now.getDate() < 3) ? 1 : 0);
  const kcal = Math.round(((10 * 64 + 6.25 * 164 - 5 * age - 161) * 1.375 * 0.85) / 10) * 10;
  await page.getByText(new RegExp(`^${String(kcal).replace(/(\d)(\d{3})$/, "$1\\.?$2")} kcal$`)).first().waitFor();
  const meat = await page.getByText(/Pollo|Ternera|Merluza|Salmón|Atún|Jamón|Pavo|Lomo/).count();
  if (meat > 0) throw new Error("El plan vegetariano lleva carne o pescado");
  await page.goto(APP + "/progreso");
  await page.getByText("64 kg").first().waitFor();
  step("cliente nuevo: rellena sus datos y recibe un plan vegetariano con sus calorías");
  await page.goto(APP + "/cuenta");
  await page.getByRole("button", { name: "Cerrar sesión" }).click();
  await page.getByText("Crear cuenta con mi código").first().waitFor();

  if (sameOrigin) {
    // Instalable desde el navegador (PWA): manifiesto, iconos, service worker y aviso de instalación.
    const res = await fetch(APP + "/manifest.webmanifest");
    const manifest = await res.json();
    if (!res.ok || manifest.start_url !== "/app/" || manifest.display !== "standalone") throw new Error("Manifiesto incorrecto");
    for (const icon of manifest.icons) {
      const r = await fetch("http://127.0.0.1:3100" + icon.src);
      if (!r.ok || !r.headers.get("content-type")?.includes("image/png")) throw new Error("Falta el icono " + icon.src);
    }
    const sw = await fetch(APP + "/sw.js");
    if (!sw.ok || !sw.headers.get("content-type")?.includes("javascript")) throw new Error("Service worker no servido");
    await page.goto(APP + "/");
    await page.waitForFunction(async () => {
      const regs = await navigator.serviceWorker.getRegistrations();
      return regs.some((r) => r.scope.endsWith("/app/") && r.active?.state === "activated");
    });
    await page.getByText("Tenla siempre a mano").first().waitFor();
    step("se puede instalar desde el navegador (manifiesto, iconos, service worker y aviso)");
  }

  if (errors.length) throw new Error("Errores en la página: " + errors.join(" | "));
  console.log("\nTodas las pruebas de la app móvil han pasado.");
} catch (e) {
  console.error("FALLO:", e);
  process.exitCode = 1;
} finally {
  await browser?.close();
  server.kill();
  if (!sameOrigin) statics.close();
  fs.rmSync(tmp, { recursive: true, force: true });
}
