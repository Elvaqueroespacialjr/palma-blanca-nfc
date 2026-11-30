// Servidor de Palma Blanca en Vercel: utilidades compartidas (no es una ruta: empieza con «_»).
// Los datos se guardan en Redis (Upstash, conectado desde Vercel → Storage).
// Todo lo que vence (fotos del muro, contadores, eventos) se borra solo con su tiempo de vida.
import { Redis } from "@upstash/redis";

export const DAY = 24 * 60 * 60 * 1000;
export const ID_RE = /^\d{12,14}-[a-f0-9]{12}$/;

let _r: Redis | null = null;
export function db(): Redis {
  if (_r) return _r;
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || "";
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || "";
  if (!url || !token) throw new Error("Falta conectar Redis en Vercel (Storage).");
  _r = new Redis({ url, token, automaticDeserialization: false });
  return _r;
}

/** Lee un JSON guardado con ponJSON (null si no existe). */
export async function leeJSON<T = any>(k: string): Promise<T | null> {
  const v = await db().get<string>(k);
  if (v == null) return null;
  try { return JSON.parse(String(v)) as T; } catch { return null; }
}
export async function ponJSON(k: string, v: unknown, ttlMs?: number): Promise<void> {
  if (ttlMs) await db().set(k, JSON.stringify(v), { px: Math.max(1000, Math.round(ttlMs)) });
  else await db().set(k, JSON.stringify(v));
}

export const tsDe = (id: string) => Number(id.split("-")[0]) || 0;

export async function sha256(text: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

export function mismoTexto(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

// CORS: la app también se abre desde otros sitios (GitHub, Cloudflare de Mario, claude.ai).
// No usamos cookies; borrar o canjear exige llave o PIN, así que abrir el origen es seguro.
export const CORS: Record<string, string> = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, DELETE, OPTIONS",
  "access-control-allow-headers": "content-type, x-token, x-nick, x-tipo, x-staff-pin, x-device",
  "access-control-max-age": "86400",
};
export const json = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { "cache-control": "no-store", ...CORS } });
export const opciones = () => new Response(null, { status: 204, headers: CORS });

/** PIN del staff (variable STAFF_PIN en Vercel), comparado en el servidor. */
export function esStaff(req: Request): boolean {
  const pin = process.env.STAFF_PIN || "";
  const dado = req.headers.get("x-staff-pin") || "";
  return pin.length >= 8 && dado.length > 0 && mismoTexto(dado, pin);
}

/** IP de quien llama (Vercel la pone en x-real-ip / x-forwarded-for). */
export function ipDe(req: Request): string {
  return req.headers.get("x-real-ip") || (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "sin-ip";
}
/** Huella de la IP (nunca se guarda la IP tal cual). */
export async function huellaIP(req: Request): Promise<string> {
  return (await sha256("pb:" + ipDe(req))).slice(0, 24);
}

/** Firma de los códigos de botella premiada: PB-<TIPO>-<SERIE>-<FIRMA>. */
const ALFA = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export async function firmaPremio(tipo: string, serie: string): Promise<string> {
  const secreto = process.env.PREMIO_SECRET || "";
  if (secreto.length < 16) return "";
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secreto), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${tipo}-${serie}`)));
  return Array.from(sig.slice(0, 4), (b) => ALFA[b % ALFA.length]).join("");
}

/** Límite por ventana de tiempo: el contador se borra solo al terminar la ventana. */
export async function excedeLimite(clave: string, max: number, ventanaMs: number): Promise<boolean> {
  const k = `lim:${clave}:${Math.floor(Date.now() / ventanaMs)}`;
  const n = await db().incr(k);
  if (n === 1) await db().pexpire(k, ventanaMs + 60_000);
  return n > max;
}

export const leerJSON = async (req: Request, max = 20000): Promise<any> => {
  const t = await req.text();
  if (t.length > max) throw new Error("grande");
  return t ? JSON.parse(t) : {};
};
