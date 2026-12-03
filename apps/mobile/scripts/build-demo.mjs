// Crea la demostración de la app del cliente en UN solo archivo HTML, que funciona sin servidor
// (por ejemplo, para enseñarla con un enlace). Empieza vacía: la base de alimentos y las preguntas
// se sacan del servidor real y el plan se calcula en el navegador con los datos que da el cliente.
//
// Uso (desde la raíz, con el panel ya compilado: npm run build -w web):
//   node apps/mobile/scripts/build-demo.mjs [salida.html]
import { execFileSync, spawn } from "node:child_process";
import { createRequire } from "node:module";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const mobileDir = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const webDir = path.resolve(mobileDir, "../web");
const out = path.resolve(process.argv[2] ?? path.join(mobileDir, "dist-demo/index.html"));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "nutri-demo-"));
const PORT = 3211;
const API = `http://127.0.0.1:${PORT}/api/mobile`;

// 1. Datos de ejemplo tal como los devuelve el servidor real
const env = { ...process.env, DATABASE_PATH: path.join(tmp, "db.sqlite"), SESSION_SECRET: "demo-secret-demo-secret-demo-secret-12", NODE_ENV: "production" };
execFileSync("npx", ["tsx", "scripts/seed.ts"], { cwd: webDir, env, stdio: "ignore" });
const nextBin = createRequire(path.join(webDir, "package.json")).resolve("next/dist/bin/next");
const server = spawn(process.execPath, [nextBin, "start", "-p", String(PORT)], { cwd: webDir, env, stdio: "ignore" });
let snapshot;
try {
  for (let i = 0; i < 60; i++) {
    try {
      await fetch(`http://127.0.0.1:${PORT}/login`);
      break;
    } catch {
      await new Promise((r) => setTimeout(r, 500));
    }
  }
  const { token } = await (
    await fetch(`${API}/login`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: "cliente@nutriapp.es", password: "demo1234" }) })
  ).json();
  const get = async (p) => {
    const r = await fetch(API + p, { headers: { Authorization: `Bearer ${token}` } });
    if (!r.ok) throw new Error(`${p}: ${r.status}`);
    return r.json();
  };
  const q = await get("/questionnaire");
  // Base de alimentos común (la misma con la que el servidor genera los planes)
  const Database = createRequire(path.join(webDir, "package.json"))("better-sqlite3");
  const sqlite = new Database(env.DATABASE_PATH, { readonly: true });
  const foods = sqlite
    .prepare("select id, name, category, kcal, protein, carbs, fat, fiber from foods where nutritionist_id is null order by id")
    .all();
  sqlite.close();
  if (foods.length < 30) throw new Error("Faltan alimentos en la base");
  snapshot = { foods, questions: q.questions, consentText: q.consentText };
} finally {
  server.kill();
  fs.rmSync(tmp, { recursive: true, force: true });
}
console.log(`✓ base de alimentos (${snapshot.foods.length}) y preguntas`);

// 2. Versión web en modo demostración (un solo archivo JS)
const dist = fs.mkdtempSync(path.join(os.tmpdir(), "nutri-demo-web-"));
execFileSync("npx", ["expo", "export", "--platform", "web", "--output-dir", dist, "--clear"], {
  cwd: mobileDir,
  env: { ...process.env, EXPO_OFFLINE: "1", EXPO_PUBLIC_DEMO: "1", EXPO_BASE_URL: "" },
  stdio: "ignore",
});
const jsDir = path.join(dist, "_expo/static/js/web");
const bundles = fs.readdirSync(jsDir).filter((f) => f.endsWith(".js"));
if (bundles.length !== 1) throw new Error("Se esperaba un único archivo JS y hay " + bundles.length);
let js = fs.readFileSync(path.join(jsDir, bundles[0]), "utf8");
console.log("✓ versión web exportada");

// 3. Fuentes e imágenes dentro del propio archivo
const types = { ".png": "image/png", ".ttf": "font/ttf", ".jpg": "image/jpeg" };
js = js.replace(/"(\/assets\/[^"]+)"/g, (m, p) => {
  const file = path.join(dist, decodeURIComponent(p));
  if (!fs.existsSync(file)) return m;
  return JSON.stringify(`data:${types[path.extname(file)] ?? "application/octet-stream"};base64,${fs.readFileSync(file).toString("base64")}`);
});
if (js.includes('"/_expo/')) throw new Error("Quedan pantallas que se cargan aparte");

let html = fs.readFileSync(path.join(dist, "index.html"), "utf8");
html = html.replace(/<script src="[^"]+" defer><\/script>/, "");
html = html.replace(/<link rel="icon"[^>]*>/, "");
html = html.replace(/<title>[^<]*<\/title>/, "<title>NutriApp: demo</title>");
html = html.replace("<html", '<html lang="es"').replace(/<html lang="es"([^>]*) lang="[^"]*"/, '<html lang="es"$1');
const safe = (s) => s.replace(/<\/script/gi, "<\\/script").replace(/<!--/g, "<\\!--");
const head =
  `<script>window.__NUTRI_DEMO__=${safe(JSON.stringify(snapshot))};` +
  // La app usa rutas como /compra; la demostración empieza siempre en la portada.
  `try{history.replaceState(null,"","/")}catch(e){}</script>`;
// Con función para que los "$&" y "$'" del código no se tomen como patrones de reemplazo
html = html.replace("</head>", () => head + "</head>").replace("</body>", () => `<script>${safe(js)}</script></body>`);
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, html);
fs.rmSync(dist, { recursive: true, force: true });
console.log(`✓ demostración lista: ${out} (${(html.length / 1e6).toFixed(1)} MB)`);
