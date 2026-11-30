// ¿Qué tan fácil es la app para alguien que la abre por primera vez?
// Recorre cada flujo desde el inicio, con un celular nuevo (sin nada guardado), y cuenta:
// toques, letras escritas, veces que hay que bajar (scroll), palabras en pantalla y lo que tarda la app.
// Uso: node usabilidad.mjs   (sirve ../public en un puerto local; las llamadas al servidor se simulan)
import { chromium, devices } from "playwright";
import http from "node:http"; import fs from "node:fs"; import path from "node:path";
const root = path.resolve("../public");
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".webmanifest": "application/json" };
const srv = http.createServer((q, r) => { let f = path.join(root, decodeURIComponent(q.url.split("?")[0])); if (f.endsWith("/")) f += "index.html"; fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { "content-type": types[path.extname(f)] || "application/octet-stream" }); r.end(d); }); }).listen(5198);
const URL0 = "http://localhost:5198/";
const b = await chromium.launch({ channel: process.env.PW_CHANNEL || "chrome", headless: true });
const CELS = { "iPhone SE": devices["iPhone SE"], "iPhone 13": devices["iPhone 13"], "Android chico 360": { ...devices["Galaxy S8"], viewport: { width: 360, height: 640 } } };

async function flujo(nombre, cel, pasos) {
  const { defaultBrowserType, ...d } = CELS[cel];
  const ctx = await b.newContext({ ...d, hasTouch: true, isMobile: true, serviceWorkers: "block", locale: "es-MX" });
  await ctx.addInitScript(() => { navigator.vibrate = () => true; navigator.share = async () => {}; });
  const p = await ctx.newPage(); const errs = []; p.on("pageerror", e => errs.push(e.message));
  await p.route("**/api/**", rt => rt.fulfill({ contentType: "application/json", body: rt.request().url().includes("fotos") ? '{"fotos":[]}' : '{"gano":false,"valido":false}' }));
  const M = { flujo: nombre, celular: cel, toques: 0, letras: 0, scrolls: 0, esperaApp_ms: 0, pantallas: [], pasos: [], errores: errs };
  const palabras = () => p.evaluate(() => { const t = []; document.querySelectorAll("body *").forEach(el => { if (el.children.length) return; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); if (!r.width || r.bottom < 0 || r.top > innerHeight || cs.visibility === "hidden" || cs.display === "none" || +cs.opacity === 0) return; t.push(el.textContent); }); return t.join(" ").split(/\s+/).filter(w => /[a-záéíóúñ0-9]/i.test(w)).length; });
  const pantalla = async (q) => M.pantallas.push({ que: q, palabras: await palabras() });
  const H = {
    p,
    async toca(sel, que) {
      const l = typeof sel === "string" ? p.locator(sel).first() : sel;
      await l.waitFor({ state: "visible", timeout: 10000 });
      const fuera = await l.evaluate(el => { const r = el.getBoundingClientRect(); return r.top < 0 || r.bottom > innerHeight; });
      if (fuera) { M.scrolls++; await l.scrollIntoViewIfNeeded(); }
      await l.tap(); M.toques++; M.pasos.push((fuera ? "↓ " : "") + que);
    },
    async escribe(sel, txt, que) { await H.toca(sel, que); await p.keyboard.type(txt); M.letras += txt.length; },
    async espera(sel, que) { const t = Date.now(); await p.locator(sel).first().waitFor({ state: "visible", timeout: 15000 }); const ms = Date.now() - t; M.esperaApp_ms += ms; M.pasos.push(`⏱ ${que} ${(ms / 1000).toFixed(1)} s`); },
    pantalla,
  };
  const t0 = Date.now();
  await p.goto(URL0); await p.waitForTimeout(800); await pantalla("Inicio (con aviso de edad)");
  await H.toca(".pb-edad-ov [data-e=si]", "Tengo 18 o más"); await p.waitForTimeout(300);
  try { await pasos(H); M.llego = true; } catch (e) { M.llego = false; M.falla = e.message.split("\n")[0]; }
  M.total_s = Math.round((Date.now() - t0) / 100) / 10;
  // Tiempo estimado para una persona: 1.2 s por toque (encontrar y tocar), 0.35 s por letra, 1 s por scroll, lectura a 4 palabras/s de lo nuevo en pantalla
  const lectura = M.pantallas.reduce((t, x) => t + x.palabras, 0) / 4;
  M.estimado_persona_s = Math.round(M.toques * 1.2 + M.letras * 0.35 + M.scrolls + M.esperaApp_ms / 1000 + lectura * 0.35);
  await ctx.close(); return M;
}

const NOMBRES = ["Ana", "Beto", "Caro"];
const FLUJOS = {
  "Drinks · drink del día hasta ver la receta": async H => {
    await H.toca("#v-home [data-go=drinks]", "Drinks"); await H.pantalla("Drinks");
    await H.toca("#spinBtn", "Girar ✨"); await H.espera("#resRecipe", "giro del drink");
    await H.toca("#resRecipe", "Ver receta"); await H.p.waitForTimeout(600); await H.pantalla("Receta");
  },
  "Drinks · quiz ¿Qué drink eres?": async H => {
    await H.toca("#v-home [data-go=drinks]", "Drinks");
    await H.toca("#quizOpen", "Hacer el quiz"); await H.pantalla("Quiz pregunta 1");
    for (let i = 0; i < 4; i++) { await H.toca("[data-qo]", `Respuesta ${i + 1}`); await H.p.waitForTimeout(350); }
    await H.espera(".qz-res", "resultado del quiz"); await H.pantalla("Resultado del quiz");
  },
  "La Peda · hasta la primera carta (3 amigos)": async H => {
    await H.toca("#v-home [data-go=peda]", "La Peda"); await H.pantalla("La Peda portada");
    if (await H.p.locator("#intro .btn").isVisible().catch(() => false)) await H.toca(`#intro .btn`, "Empezar");
    await H.pantalla("¿Quién juega?");
    for (const n of NOMBRES) { await H.escribe("#nameInput", n, `Escribir ${n}`); await H.toca(`#players .addbar button`, "+"); }
    await H.toca("#toModes", "Elegir modo"); await H.pantalla("Modos");
    await H.toca(".mode.m-pre", "Modo Pre"); await H.espera("#cardTxt", "primera carta"); await H.pantalla("Primera carta");
  },
  "Modo Antro · hasta el primer giro": async H => {
    await H.toca("#v-home [data-go=antro]", "Modo Antro"); await H.p.waitForTimeout(800); await H.pantalla("Entrada al Antro");
    const sinFoto = H.p.getByRole("button", { name: "Entrar sin foto" });
    if (await sinFoto.isVisible().catch(() => false)) await H.toca(sinFoto, "Entrar sin foto");
    await H.pantalla("La ruleta");
    await H.toca("#tm #girar", "Girar"); await H.espera("#tm .ov.rl-res", "giro de la ruleta"); await H.pantalla("Resultado de la ruleta");
  },
  "¿A ver qué te toca? · ruleta de juegos hasta empezar a jugar": async H => {
    await H.toca("#v-home [data-go=quien]", "¿A ver qué te toca?"); await H.p.waitForTimeout(600); await H.pantalla("Ruleta de juegos");
    if (!(await H.p.locator("#jgPlay").isVisible())) { await H.toca("#jgMachine", "Girar la ruleta de juegos"); }
    await H.espera("#jgPlay", "giro de juegos"); await H.pantalla("Juego elegido");
    await H.toca("#jgPlay", "Jugar"); await H.p.waitForTimeout(500);
    if (await H.p.locator("#jnNom").isVisible().catch(() => false)) {
      await H.pantalla("Jugadores");
      for (const n of NOMBRES) { await H.escribe("#jnNom", n, `Escribir ${n}`); await H.toca('[data-j="add"]', "Agregar"); }
      await H.toca('[data-j="ok"]', "Empezar juego");
    }
    await H.p.waitForTimeout(600); await H.pantalla("Juego");
  },
};
// Cada juego por separado (desde «Elegir juego»), con 3 jugadores
const juegos = await (async () => { const ctx = await b.newContext(); const p = await ctx.newPage(); await p.goto(URL0); const g = await p.evaluate(() => (window.JUEGOS_DATA?.juegos || window.JG_DATA?.juegos || []).map(x => x.nombre)); await ctx.close(); return g; })();

const R = [];
for (const cel of Object.keys(CELS)) {
  for (const [n, f] of Object.entries(FLUJOS)) { const m = await flujo(n, cel, f); R.push(m); console.log(cel, "·", n, "→", m.llego ? "llegó" : "NO LLEGÓ " + m.falla, `${m.toques} toques, ${m.letras} letras, ${m.scrolls} scroll, app ${(m.esperaApp_ms / 1000).toFixed(1)} s`); }
}
const GJ = [];
const nombresJuegos = juegos.length ? juegos : ["El Dedo", "La Bomba", "El Rey", "Duelo de Reflejos", "3 en 5 segundos", "Gira la Botella", "¿Quién soy?", "Yo Nunca Nunca", "¿Quién es más probable?", "El Impostor"];
for (const j of nombresJuegos) {
  const m = await flujo("Juego: " + j, "iPhone 13", async H => {
    await H.toca("#v-home [data-go=quien]", "¿A ver qué te toca?"); await H.p.waitForTimeout(600);
    if (!(await H.p.locator("#jgMenuBtn").isVisible())) { await H.toca("#jgMachine", "Girar"); await H.espera("#jgMenuBtn", "giro"); }
    await H.toca("#jgMenuBtn", "Elegir juego"); await H.toca(H.p.locator("#jgMenu [data-gi]", { hasText: j }), j); await H.p.waitForTimeout(500);
    if (await H.p.locator("#jnNom").isVisible().catch(() => false)) { for (const n of NOMBRES) { await H.escribe("#jnNom", n, `Escribir ${n}`); await H.toca('[data-j="add"]', "Agregar"); } await H.toca('[data-j="ok"]', "Empezar"); }
    await H.p.waitForTimeout(600); await H.pantalla("Juego listo");
  });
  GJ.push(m); console.log("juego", j, m.llego ? "" : "NO LLEGÓ " + m.falla, `${m.toques} toques`);
}
fs.mkdirSync("salida", { recursive: true });
fs.writeFileSync("salida/usabilidad.json", JSON.stringify({ flujos: R, juegos: GJ }, null, 1));
await b.close(); srv.close();
