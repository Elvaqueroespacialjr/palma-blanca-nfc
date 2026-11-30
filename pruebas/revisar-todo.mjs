// Revisión general de la app en celular: recorre todas las secciones y busca
// errores, cosas que se salen de la pantalla, imágenes rotas y botones muy chicos.
// Uso: node revisar-todo.mjs [carpeta-capturas]
import { chromium } from "playwright";
import http from "node:http"; import fs from "node:fs"; import path from "node:path";
const root = path.resolve("../public"); const out = process.argv[2] || "salida/revision"; fs.mkdirSync(out, { recursive: true });
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".jpg": "image/jpeg", ".woff2": "font/woff2", ".webmanifest": "application/json" };
const srv = http.createServer((q, r) => { let f = path.join(root, decodeURIComponent(q.url.split("?")[0])); if (f.endsWith("/")) f += "index.html"; fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { "content-type": types[path.extname(f)] || "application/octet-stream" }); r.end(d); }); }).listen(5197);
const URL0 = "http://localhost:5197/";
const hallazgos = [];
const b = await chromium.launch({ channel: "chrome", headless: true });
for (const [w, h] of [[390, 844], [360, 740]]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: "es-MX" });
  const p = await ctx.newPage();
  const errs = []; p.on("pageerror", e => errs.push(e.message)); p.on("console", m => { if (m.type() === "error" && !/Failed to load resource|vibrate/i.test(m.text())) errs.push(m.text()); });
  const rotos = []; p.on("response", r => { const u = r.url(); if (r.status() >= 400 && u.startsWith(URL0) && !u.includes("/api/")) rotos.push(r.status() + " " + u.replace(URL0, "")); });
  await p.route("**/api/**", rt => rt.fulfill({ contentType: "application/json", body: rt.request().url().includes("fotos") ? '{"fotos":[]}' : '{"gano":false,"valido":false}' }));
  await p.addInitScript(() => { try { localStorage.setItem("pb.edad", "1"); localStorage.setItem("lp_jugadores", JSON.stringify(["Ana", "Beto", "Caro"])); } catch (e) {} });
  const revisar = async (nombre) => {
    await p.waitForTimeout(450);
    const m = await p.evaluate(() => {
      const W = innerWidth, fuera = [], chicos = [], imgs = [];
      document.querySelectorAll("body *").forEach(el => {
        const cs = getComputedStyle(el); if (cs.display === "none" || cs.visibility === "hidden" || !el.offsetParent && cs.position !== "fixed") return;
        const r = el.getBoundingClientRect(); if (!r.width || !r.height) return;
        if (r.right > W + 2 && cs.position !== "fixed" && !el.closest("[style*='overflow'],.lp-bar")) { const anc = el.closest("*"); let clip = false; for (let a = el.parentElement; a; a = a.parentElement) { const o = getComputedStyle(a).overflowX; if (o === "hidden" || o === "auto" || o === "scroll") { clip = true; break; } } if (!clip) fuera.push((el.id ? "#" + el.id : el.tagName.toLowerCase() + "." + [...el.classList].join(".")) + " " + Math.round(r.right)); }
        if (el.matches("button,a[href],[role=button],input,select") && r.top < innerHeight * 3 && (r.height < 32 || r.width < 32) && !el.closest(".pb-nav")) chicos.push((el.textContent || el.getAttribute("aria-label") || el.tagName).trim().slice(0, 30) + ` ${Math.round(r.width)}x${Math.round(r.height)}`);
        if (el.tagName === "IMG" && el.complete && !el.naturalWidth) imgs.push(el.getAttribute("src"));
      });
      return { scroll: document.documentElement.scrollWidth > W + 1 ? document.documentElement.scrollWidth : 0, fuera: [...new Set(fuera)].slice(0, 6), chicos: [...new Set(chicos)].slice(0, 8), imgs };
    });
    await p.screenshot({ path: `${out}/${w}-${nombre}.png` });
    const f = [];
    if (m.scroll) f.push(`la página se mueve de lado (${m.scroll}px)`);
    if (m.fuera.length) f.push("se sale: " + m.fuera.join(", "));
    if (m.imgs.length) f.push("imágenes rotas: " + m.imgs.join(", "));
    if (m.chicos.length) f.push("botones chicos: " + m.chicos.join(" | "));
    if (errs.length) { f.push("errores: " + errs.join(" | ")); errs.length = 0; }
    if (rotos.length) { f.push("archivos que faltan: " + [...new Set(rotos)].join(", ")); rotos.length = 0; }
    console.log(`${w} ${nombre}: ${f.length ? f.join(" ;; ") : "ok"}`);
    if (f.length) hallazgos.push({ tam: w, pantalla: nombre, f });
  };
  const ir = async (hash) => { await p.goto(URL0 + "#" + hash); await p.waitForTimeout(700); };
  const tocar = async (sel) => { const l = p.locator(sel).first(); if (await l.isVisible().catch(() => false)) { await l.click({ timeout: 4000 }).catch(() => {}); return true; } return false; };

  await ir(""); await revisar("inicio");
  await ir("drinks"); await revisar("drinks");
  if (await tocar("text=Ver receta")) await revisar("drinks-receta");
  await p.keyboard.press("Escape");
  await ir("drinks"); if (await tocar("text=/quiz|Encuentra tu drink|test/i")) await revisar("drinks-quiz");
  await ir("peda"); await revisar("peda-inicio");
  await p.evaluate(() => { try { go("players"); } catch (e) {} }); await revisar("peda-jugadores");
  await p.evaluate(() => { try { go("modes"); } catch (e) {} }); await revisar("peda-modos");
  await tocar("#lp .m-peda"); await revisar("peda-juego");
  await ir("quien"); await revisar("juegos");
  await ir("antro"); await tocar("#tm #si"); await p.waitForTimeout(500);
  await tocar("text=Entrar sin foto"); await revisar("antro-ruleta");
  for (const v of ["retos", "muro", "inicio", "mesas", "trivia", "barra", "botella"]) { await p.evaluate(v => { const b = document.querySelector(`#v-antro [data-go="${v}"], #tm [data-go="${v}"]`); if (b) b.click(); }, v); await revisar("antro-" + v); }
  await ir("estadisticas"); await revisar("estadisticas");
  await ir(""); await p.evaluate(() => { const a = document.querySelector("[data-privacidad]"); if (a) a.click(); }); await revisar("privacidad");
  await ctx.close();
}
await b.close(); srv.close();
fs.writeFileSync(`${out}/hallazgos.json`, JSON.stringify(hallazgos, null, 2));
console.log(hallazgos.length ? `\n${hallazgos.length} pantallas con detalles` : "\nTODO BIEN");
