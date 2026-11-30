// /api/eventos — datos anónimos de uso (aperturas, giros, fotos, premios). Sin nombres ni teléfonos.
// POST guarda un lote. GET ?dias=7 con PIN del staff regresa el conteo por día y tipo.
// Cada día se guarda en una lista que se borra sola a los 90 días.
import { db, esStaff, excedeLimite, huellaIP, json, opciones } from "./_lib/base.js";

const PERMITIDOS = ["tipo", "detalle", "sobrio", "src", "device", "ts"];
const VIDA_MS = 91 * 864e5;

export const OPTIONS = opciones;

export async function POST(req: Request) {
  const t = await req.text();
  if (!t || t.length > 50000) return json({ ok: false }, 400);
  if (await excedeLimite("ev/" + (await huellaIP(req)), 600, 60 * 60 * 1000)) return json({ ok: false }, 429);
  let lote: any[] = [];
  try { lote = JSON.parse(t); } catch { return json({ ok: false }, 400); }
  if (!Array.isArray(lote)) return json({ ok: false }, 400);
  const limpio = lote.slice(0, 200).map((e) => Object.fromEntries(PERMITIDOS.filter((k) => k in (e || {})).map((k) => [k, String(e[k]).slice(0, 120)])));
  const k = `ev:${new Date().toISOString().slice(0, 10)}`, r = db();
  await r.rpush(k, JSON.stringify(limpio));
  await r.pexpire(k, VIDA_MS);
  return json({ ok: true });
}

export async function GET(req: Request) {
  if (!esStaff(req)) return json({ error: "PIN incorrecto." }, 403);
  const dias = Math.min(31, Math.max(1, Number(new URL(req.url).searchParams.get("dias")) || 7));
  const out: Record<string, Record<string, number>> = {};
  for (let i = 0; i < dias; i++) {
    const dia = new Date(Date.now() - i * 864e5).toISOString().slice(0, 10);
    const lotes = (await db().lrange(`ev:${dia}`, 0, -1)) as string[];
    const c: Record<string, number> = {};
    lotes.forEach((raw) => {
      let l: any = []; try { l = JSON.parse(String(raw)); } catch { l = []; }
      (Array.isArray(l) ? l : []).forEach((e: any) => {
        c[e.tipo] = (c[e.tipo] || 0) + 1;
        // Certificados de bartender: también por drink ("certificado:Palmita")
        if (e.tipo === "certificado" && e.detalle) { const k = "certificado:" + String(e.detalle).slice(0, 40); c[k] = (c[k] || 0) + 1; }
      });
    });
    out[dia] = c;
  }
  return json({ dias: out });
}
