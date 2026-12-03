// Tras exportar la versión web, añade a index.html lo necesario para que el cliente
// pueda instalarla desde el navegador (iPhone y Android) como si fuera una app.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const dir = process.argv[2];
if (!dir) throw new Error("Uso: node scripts/pwa.mjs <carpeta-exportada>");
const file = join(dir, "index.html");
let html = readFileSync(file, "utf8");

for (const f of ["manifest.webmanifest", "sw.js", "icon-192.png", "icon-512.png", "apple-touch-icon.png"]) {
  if (!existsSync(join(dir, f))) throw new Error(`Falta ${f} en la exportación`);
}

if (!html.includes('rel="manifest"')) {
  const head = [
    '<link rel="manifest" href="/app/manifest.webmanifest">',
    '<meta name="theme-color" content="#059669">',
    '<link rel="apple-touch-icon" href="/app/apple-touch-icon.png">',
    '<meta name="apple-mobile-web-app-capable" content="yes">',
    '<meta name="mobile-web-app-capable" content="yes">',
    '<meta name="apple-mobile-web-app-title" content="NutriApp">',
    '<meta name="apple-mobile-web-app-status-bar-style" content="default">',
    '<meta name="description" content="Tu plan de alimentación, siempre contigo">',
  ].join("");
  const sw =
    '<script>if("serviceWorker" in navigator){addEventListener("load",function(){navigator.serviceWorker.register("/app/sw.js",{scope:"/app/"}).catch(function(){})})}</script>';
  html = html.replace("</head>", head + "</head>").replace("</body>", sw + "</body>");
  if (/<html[^>]*lang=/.test(html)) html = html.replace(/(<html[^>]*)lang="[^"]*"/, '$1lang="es"');
  else html = html.replace("<html", '<html lang="es"');
  html = html.replace(/<title>[^<]*<\/title>/, "<title>NutriApp</title>");
  writeFileSync(file, html);
}
console.log("PWA lista en", file);
