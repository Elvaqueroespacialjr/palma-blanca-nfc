// /api/premio — botellas premiadas. GET verifica un código; POST (con PIN del staff) lo canjea.
// Código: PB-<BL|CV|DS>-<serie de 4 dígitos>-<firma de 4>. La firma solo la puede generar
// quien tiene PREMIO_SECRET, así que no se pueden inventar códigos.
import { db, leeJSON, firmaPremio, esStaff, mismoTexto, json, opciones } from "./_lib/base.js";

const RE = /^PB-(BL|CV|DS)-(\d{4})-([A-Z0-9]{4})$/;

async function validar(raw: string) {
  const code = String(raw || "").trim().toUpperCase();
  const m = code.match(RE);
  if (!m) return null;
  const firma = await firmaPremio(m[1], m[2]);
  if (!firma || !mismoTexto(firma, m[3])) return null;
  return { code, tipo: m[1] };
}

export const OPTIONS = opciones;

export async function GET(req: Request) {
  const p = await validar(new URL(req.url).searchParams.get("code") || "");
  if (!p) return json({ valido: false });
  const previo = await leeJSON<{ ts: number }>(`canje:${p.code}`);
  return json({ valido: true, tipo: p.tipo, canjeado: !!previo, canjeadoTs: previo?.ts || null });
}

export async function POST(req: Request) {
  const p = await validar(new URL(req.url).searchParams.get("code") || "");
  if (!p) return json({ valido: false });
  if (!esStaff(req)) return json({ error: "PIN incorrecto." }, 403);
  const ts = Date.now();
  // NX: solo se marca si nadie lo había canjeado (aunque lleguen dos al mismo tiempo).
  const ok = await db().set(`canje:${p.code}`, JSON.stringify({ ts }), { nx: true });
  if (!ok) {
    const previo = await leeJSON<{ ts: number }>(`canje:${p.code}`);
    return json({ valido: true, canjeado: true, canjeadoTs: previo?.ts || null, yaEstaba: true }, 409);
  }
  return json({ valido: true, canjeado: true, canjeadoTs: ts });
}
