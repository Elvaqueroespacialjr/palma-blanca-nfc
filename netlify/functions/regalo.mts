// /api/regalo — el regalo de la casilla dorada del Modo Antro.
// POST ?accion=girar   El SERVIDOR sortea si este giro gana el regalo (1 de cada 500) y, solo si gana,
//                      crea el ticket (folio, fecha y hora del servidor). El cel ya no puede pedir un ticket directo.
// GET  ?folio=         Dice si el folio es válido y si ya se entregó.
// POST ?folio=&accion=reclamar   Lo marca como entregado. Necesita el PIN del staff (encabezado x-staff-pin).
import type { Config, Context } from "@netlify/functions";
import { premios, esStaff, huellaIP, excedeLimite, leerJSON, json, CORS, DAY } from "../lib/muro.mts";

/* Probabilidad de ganar en cada giro. Para cambiarla, pon la variable REGALO_PROB en Netlify (por ejemplo 0.002 = 1 de cada 500). */
const PROB = (() => { const p = Number(Netlify.env.get("REGALO_PROB") ?? 0.002); return p >= 0 && p <= 1 ? p : 0.002; })();
const TICKETS_POR_RED = 10;          // tickets máximos por red (Wi-Fi o datos) cada 12 h
const GIROS_POR_RED_HORA = 1500;     // giros máximos por red cada hora (frena a quien gire con un programa)

const FOLIO_RE = /^PB-[A-Z0-9]{5}$/;
const ALFA = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const nuevoFolio = () => { const r = new Uint8Array(5); crypto.getRandomValues(r); return "PB-" + Array.from(r, (n) => ALFA[n % ALFA.length]).join(""); };
const azar = () => { const r = new Uint32Array(1); crypto.getRandomValues(r); return r[0] / 2 ** 32; };
const DISP_RE = /^[a-z0-9]{6,40}$/;

export default async (req: Request, context: Context) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  const s = premios(), url = new URL(req.url);
  const folio = (url.searchParams.get("folio") || "").toUpperCase();
  const accion = url.searchParams.get("accion") || "";

  if (req.method === "GET") {
    if (!FOLIO_RE.test(folio)) return json({ valido: false });
    const r = (await s.get(`regalo/${folio}`, { type: "json" })) as any;
    return json(r ? { valido: true, folio, ts: r.ts, tipo: r.tipo, reclamado: !!r.reclamado, reclamadoTs: r.reclamadoTs || null } : { valido: false });
  }

  if (req.method === "POST" && accion === "reclamar") {
    if (!FOLIO_RE.test(folio)) return json({ error: "Petición inválida." }, 400);
    if (!esStaff(req)) return json({ error: "PIN incorrecto." }, 403);
    const r = (await s.get(`regalo/${folio}`, { type: "json" })) as any;
    if (!r) return json({ valido: false }, 404);
    if (!r.reclamado) { r.reclamado = true; r.reclamadoTs = Date.now(); await s.setJSON(`regalo/${folio}`, r); }
    return json({ valido: true, folio, reclamado: true, reclamadoTs: r.reclamadoTs });
  }

  if (req.method === "POST" && accion === "girar") {
    let body: any = {};
    try { body = await leerJSON(req, 2000); } catch { return json({ error: "Petición inválida." }, 400); }
    const disp = String(body.dispositivo || "");
    const tipo = body.tipo === "sinalcohol" ? "sinalcohol" : "shot";
    if (!DISP_RE.test(disp)) return json({ error: "Petición inválida." }, 400);
    const red = await huellaIP(context.ip);
    // Girar muy rápido o miles de veces desde la misma red no suma oportunidades.
    if (await excedeLimite("giro-red/" + red, GIROS_POR_RED_HORA, 3_600_000)) return json({ gano: false });
    if (azar() >= PROB) return json({ gano: false });
    // Ganó el sorteo, pero solo hay un regalo por cel cada 12 h y un tope por red.
    const previo = (await s.get(`regalo-disp/${disp}`, { type: "json" })) as any;
    if (previo && Date.now() - previo.ts < DAY / 2) return json({ gano: false });
    if (await excedeLimite("regalo-ip/" + red, TICKETS_POR_RED, DAY / 2)) return json({ gano: false });
    const f = nuevoFolio(), ts = Date.now();
    await s.setJSON(`regalo/${f}`, { ts, tipo, disp, reclamado: false });
    await s.setJSON(`regalo-disp/${disp}`, { ts, folio: f });
    return json({ gano: true, folio: f, ts, tipo }, 201);
  }

  return json({ error: "Petición inválida." }, 400);
};

export const config: Config = { path: "/api/regalo", method: ["GET", "POST", "OPTIONS"] };
