// /api/fotos — lista (GET), sube (POST) y borra (DELETE) fotos del muro.
// Cada foto vive 24 h en Redis y luego se borra sola.
import { DAY, ID_RE, db, leeJSON, ponJSON, tsDe, sha256, mismoTexto, json, opciones, esStaff, huellaIP, excedeLimite } from "./_lib/base.js";

const MAX_BYTES = 3_500_000; // una foto con marco pesa ~0.3–0.6 MB
const MAX_LISTA = 150;
const TIPOS = new Set(["selfie", "ruleta", "muro"]);
const IDX = "muro:ids";
type Meta = { nick: string; tipo: string; th: string };

export const OPTIONS = opciones;

export async function GET(req: Request) {
  const url = new URL(req.url);
  if (url.searchParams.has("staff")) return json({ staff: esStaff(req) });
  const now = Date.now(), r = db();
  await r.zremrangebyscore(IDX, 0, now - DAY);               // lo vencido sale de la lista
  const ids = ((await r.zrange(IDX, 0, MAX_LISTA - 1, { rev: true })) as string[]).map(String).filter((id) => ID_RE.test(id));
  const metas = ids.length ? await Promise.all(ids.map((id) => leeJSON<Meta>("muro:m:" + id))) : [];
  const fotos = ids.flatMap((id, i) => {
    const m = metas[i];
    if (!m) return [];
    const ts = tsDe(id);
    return [{ id, nick: m.nick || "Anónimo", tipo: m.tipo || "muro", ts, exp: ts + DAY, url: `/api/foto/${id}` }];
  });
  return json({ fotos, now });
}

export async function POST(req: Request) {
  if (!(req.headers.get("content-type") || "").startsWith("image/jpeg")) return json({ error: "Solo fotos JPG." }, 415);
  // Límite contra abusos: 10 fotos por hora por cel y 120 por hora por red (el Wi-Fi del lugar es compartido).
  const disp = (req.headers.get("x-device") || "").replace(/[^a-z0-9]/g, "").slice(0, 40) || "sin-disp";
  if (await excedeLimite("muro-disp/" + disp, 10, 3600000) || await excedeLimite("muro-ip/" + (await huellaIP(req)), 120, 3600000)) {
    return json({ error: "Subiste muchas fotos seguidas. Espera un rato." }, 429);
  }
  const token = req.headers.get("x-token") || "";
  if (!/^[a-f0-9]{32,128}$/.test(token)) return json({ error: "Falta la llave de borrado." }, 400);
  const buf = await req.arrayBuffer();
  if (!buf.byteLength || buf.byteLength > MAX_BYTES) return json({ error: "La foto pesa demasiado." }, 413);
  const head = new Uint8Array(buf, 0, 3);
  if (head[0] !== 0xff || head[1] !== 0xd8 || head[2] !== 0xff) return json({ error: "Solo fotos JPG." }, 415);
  let nick = "";
  try { nick = decodeURIComponent(req.headers.get("x-nick") || ""); } catch { nick = ""; }
  nick = nick.replace(/[\u0000-\u001f\u007f<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 15) || "Anónimo";
  const tipoDado = req.headers.get("x-tipo") || "";
  const tipo = TIPOS.has(tipoDado) ? tipoDado : "muro";
  const ts = Date.now();
  const id = `${ts}-${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`;
  const r = db();
  // Solo guardamos el hash de la llave: ni el servidor puede usarla para borrar.
  await r.set("muro:f:" + id, Buffer.from(buf).toString("base64"), { px: DAY });
  await ponJSON("muro:m:" + id, { nick, tipo, th: await sha256(token) }, DAY);
  await r.zadd(IDX, { score: ts, member: id });
  return json({ id, ts, exp: ts + DAY, url: `/api/foto/${id}` }, 201);
}

export async function DELETE(req: Request) {
  const id = new URL(req.url).searchParams.get("id") || "";
  if (!ID_RE.test(id)) return json({ error: "Foto inválida." }, 400);
  const meta = await leeJSON<Meta>("muro:m:" + id);
  if (!meta) return json({ ok: true });
  const token = req.headers.get("x-token") || "";
  const esDueno = token.length > 0 && !!meta.th && mismoTexto(await sha256(token), meta.th);
  if (!esDueno && !esStaff(req)) return json({ error: "Esta foto no es tuya." }, 403);
  const r = db();
  await r.del("muro:f:" + id, "muro:m:" + id);
  await r.zrem(IDX, id);
  return json({ ok: true });
}
