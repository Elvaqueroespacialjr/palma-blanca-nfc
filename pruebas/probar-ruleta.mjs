// Prueba de la ruleta del Modo Antro: 25 giros, mínimos por categoría, sin repetir, y SHOT GRATIS forzado (solo en la prueba).
import { chromium } from "playwright";
import http from "node:http"; import fs from "node:fs"; import path from "node:path";
const root = path.resolve("../public"); const out = process.argv[2] || ".";
const types = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".png":"image/png", ".jpg":"image/jpeg", ".woff2":"font/woff2", ".webmanifest":"application/json" };
const srv = http.createServer((q, r) => { let f = path.join(root, decodeURIComponent(q.url.split("?")[0])); if (f.endsWith("/")) f += "index.html"; fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { "content-type": types[path.extname(f)] || "application/octet-stream" }); r.end(d); }); }).listen(5198);
const b = await chromium.launch({ channel: "chrome", headless: true });
const fallas = [];
for (const [w, h, giros] of [[390, 844, 25], [360, 740, 10]]) {
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 2 });
  await p.addInitScript(() => { try { localStorage.setItem("pb.edad", "1"); } catch (e) {} });
  const errs = []; p.on("pageerror", e => errs.push(e.message)); p.on("console", m => { if (m.type() === "error" && !/Failed to load|404/.test(m.text())) errs.push(m.text()); });
  let forzar = false, folios = 0;
  await p.route("**/api/regalo**", async rt => {
    const u = new URL(rt.request().url());
    if (u.searchParams.get("accion") === "girar") { if (forzar) { forzar = false; folios++; return rt.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify({ gano: true, folio: "PB-7K3XQ", ts: Date.now(), tipo: "shot" }) }); } return rt.fulfill({ contentType: "application/json", body: '{"gano":false}' }); }
    return rt.fulfill({ contentType: "application/json", body: '{"valido":true,"reclamado":false}' });
  });
  await p.route("**/api/eventos**", rt => rt.fulfill({ contentType: "application/json", body: "{}" }));
  await p.goto("http://localhost:5198/#antro"); await p.waitForTimeout(900);
  if (await p.locator("#tm #si").isVisible().catch(() => false)) await p.click("#tm #si");
  await p.waitForTimeout(600);
  const sinFoto = p.locator("button", { hasText: "Entrar sin foto" }); if (await sinFoto.first().isVisible().catch(() => false)) await sinFoto.first().click();
  await p.waitForSelector("#tm #girar", { timeout: 8000 });
  await p.screenshot({ path: `${out}/ruleta-${w}.png` });
  const leer = () => p.evaluate(() => {
    const mapa = {}; (window.RULETA.opciones || []).forEach(o => { mapa[(o.corto || o.texto).toLocaleUpperCase("es-MX")] = o; });
    return [...document.querySelectorAll("#rueda2 text")].map(t => { const k = [...t.querySelectorAll("tspan")].map(s => s.textContent).join(" "); const o = mapa[k]; return o ? { t: o.texto, c: o.categoria } : { t: "??" + k, c: "?" }; });
  });
  let previo = null;
  for (let i = 0; i < giros; i++) {
    await p.evaluate(() => { window.RULETA.minutosEntreShots = 0; });
    await p.click("#tm #girar");
    if (i === 0) { await p.waitForTimeout(160); await p.screenshot({ path: `${out}/ruleta-barajeo-${w}.png` }); }
    await p.waitForSelector("#tm .rl-res", { timeout: 9000 });
    const set = await leer();
    const res = await p.evaluate(() => ({ txt: document.querySelector("#tm .rl-res-txt").textContent, cat: document.querySelector("#tm .rl-res-cat").textContent, btns: [...document.querySelectorAll("#tm .rl-res-acc .btn")].map(x => [x.textContent, Math.round(x.getBoundingClientRect().width)]) }));
    const ns = set.filter(o => o.c === "shots").length, nm = set.filter(o => o.c === "otras mesas").length;
    const enRueda = set.some(o => o.t.toLocaleUpperCase("es-MX") === res.txt);
    const malo = [];
    if (set.length !== 8) malo.push("espacios " + set.length);
    if (set.some(o => o.c === "?")) malo.push("texto desconocido");
    if (new Set(set.map(o => o.t)).size !== set.length) malo.push("repetida en la ruleta");
    if (ns < 3) malo.push("shots " + ns); if (nm < 2) malo.push("otras mesas " + nm);
    if (previo && set.some(o => o.t === previo)) malo.push("salió la anterior en la ruleta");
    if (previo && res.txt === previo.toLocaleUpperCase("es-MX")) malo.push("repitió resultado");
    if (!enRueda) malo.push("resultado no está en la ruleta");
    const esperados = res.cat === "SHOTS" ? ["¡HECHO!", "GIRAR OTRA VEZ"] : ["¡HECHO!", "SHOT", "GIRAR OTRA VEZ"];
    if (JSON.stringify(res.btns.map(x => x[0])) !== JSON.stringify(esperados)) malo.push("botones " + res.btns.map(x => x[0]));
    if (new Set(res.btns.map(x => x[1])).size !== 1) malo.push("botones de distinto ancho");
    console.log(`${w} giro ${String(i + 1).padStart(2)}: shots ${ns} · otras mesas ${nm} · salió «${res.txt}» (${res.cat})${malo.length ? "  FALLA: " + malo.join(", ") : "  ok"}`);
    if (malo.length) fallas.push(`${w} giro ${i + 1}: ${malo.join(", ")}`);
    await p.waitForTimeout(350);
    if (w === 390 && res.cat === "SHOTS" && !fs.existsSync(`${out}/resultado-shots.png`)) await p.screenshot({ path: `${out}/resultado-shots.png` });
    if (w === 390 && res.cat === "OTRAS MESAS" && !fs.existsSync(`${out}/resultado-mesas.png`)) await p.screenshot({ path: `${out}/resultado-mesas.png` });
    previo = set.find(o => o.t.toLocaleUpperCase("es-MX") === res.txt)?.t;
    await p.click("#tm .rl-res [data-r=ok]"); await p.waitForTimeout(150);
  }
  // Texto de cabeza: ningún texto de la mitad izquierda queda al revés con la ruleta quieta en 0°
  const cabeza = await p.evaluate(() => [...document.querySelectorAll("#rueda2 text")].filter(t => { const m = t.getAttribute("transform"); const a = parseFloat(m.match(/rotate\(([-\d.]+)/)[1]) + 90; return a > 180 && !/rotate\(180/.test(m); }).length);
  if (cabeza) fallas.push(`${w}: ${cabeza} textos de cabeza`);
  // SHOT GRATIS forzado solo en esta prueba
  forzar = true; await p.evaluate(() => { window.RULETA.minutosEntreShots = 0; });
  await p.click("#tm #girar"); await p.waitForSelector("#tm .rl-oro", { timeout: 9000 }); await p.waitForTimeout(1200);
  const premio = await p.evaluate(() => ({ t: document.querySelector("#tm .rl-oro .rl-res-txt").textContent, cod: document.querySelector("#tm .rt-folio b").textContent, fecha: document.querySelector("#tm .rt-fila").textContent }));
  if (w === 390) await p.screenshot({ path: `${out}/shot-gratis.png` });
  await p.reload(); await p.waitForTimeout(1200);
  if (!(await p.locator("#tm #girar").isVisible().catch(() => false))) { const s2 = p.locator("button", { hasText: "Entrar sin foto" }); if (await s2.first().isVisible().catch(() => false)) await s2.first().click(); await p.waitForSelector("#tm #girar", { timeout: 8000 }).catch(() => {}); }
  const tras = await p.evaluate(() => ({ guardados: JSON.parse(localStorage.getItem("tomala_pb_v1")).regalos.length, pend: [...document.querySelectorAll("#tm .regalo-pend")].map(x => x.textContent) }));
  if (tras.guardados !== 1 || folios !== 1) fallas.push(`${w}: el código se repitió (${tras.guardados} guardados, ${folios} pedidos)`);
  const emojis = await p.evaluate(() => /\p{Extended_Pictographic}/u.test(document.querySelector("#tm").innerText));
  if (emojis) fallas.push(`${w}: hay emojis en la ruleta`);
  console.log(w, "premio:", JSON.stringify(premio), "tras recargar:", JSON.stringify(tras), "errores:", JSON.stringify(errs));
  if (errs.length) fallas.push(`${w}: errores ${errs.join(" | ")}`);
  await p.close();
}
await b.close(); srv.close();
console.log(fallas.length ? "FALLAS:\n" + fallas.join("\n") : "TODO BIEN");
