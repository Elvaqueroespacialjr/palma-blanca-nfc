import { chromium } from "playwright";
import http from "node:http"; import fs from "node:fs"; import path from "node:path";
const root = path.resolve("../public"); const out = process.argv[2];
const types = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".png":"image/png", ".jpg":"image/jpeg", ".woff2":"font/woff2", ".webmanifest":"application/json" };
const srv = http.createServer((q, r) => { let f = path.join(root, decodeURIComponent(q.url.split("?")[0])); if (f.endsWith("/")) f += "index.html"; fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { "content-type": types[path.extname(f)] || "application/octet-stream" }); r.end(d); }); }).listen(5199);
const b = await chromium.launch({ channel: "chrome", headless: true });
for (const [w, h] of [[390, 844], [360, 740]]) {
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 2 }); await p.addInitScript(() => { try { localStorage.setItem("pb.edad", "1"); } catch (e) {} });
  const errs = []; p.on("pageerror", e => errs.push(e.message)); p.on("console", m => { if (m.type() === "error" && !/api|Failed to load/.test(m.text())) errs.push(m.text()); });
  await p.goto("http://localhost:5199/#peda"); await p.waitForTimeout(800);
  await p.evaluate(() => { players.length = 0; players.push("Ana", "Beto", "Caro"); guardarJugadores && guardarJugadores(); renderChips && renderChips(); go("modes"); });
  await p.waitForTimeout(500);
  const info = await p.evaluate(() => ({ modos: [...document.querySelectorAll("#lp #modes .mode .mname")].map(e => e.textContent), citas: document.body.innerText.match(/Cupido|Cita a Ciegas|Blind/gi), introBtn: !!document.querySelector(".bd-intro") }));
  await p.screenshot({ path: `${out}/modos-${w}.png` });
  await p.evaluate(() => window.lpAtras()); await p.waitForTimeout(300);
  const tras1 = await p.evaluate(() => document.querySelector("#lp .screen.active").id);
  await p.evaluate(() => window.lpAtras()); await p.waitForTimeout(300);
  const tras2 = await p.evaluate(() => document.querySelector("#lp .screen.active").id);
  await p.evaluate(() => go("modes")); await p.click("#lp .m-peda"); await p.waitForTimeout(500);
  const juego = await p.evaluate(() => document.querySelector("#lp .screen.active").id);
  await p.goto("http://localhost:5199/?modo=blinddate#blinddate"); await p.waitForTimeout(700);
  const enlace = await p.evaluate(() => ({ hash: location.hash, txt: (document.body.innerText.match(/Cita a Ciegas|Cupido/gi) || []).length }));
  console.log(w, JSON.stringify({ info, tras1, tras2, juego, enlace, errs }));
  await p.close();
}
await b.close(); srv.close();
