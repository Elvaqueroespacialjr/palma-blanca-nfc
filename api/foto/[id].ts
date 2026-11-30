// /api/foto/:id — sirve la imagen de una foto del muro mientras siga viva.
import { DAY, ID_RE, db, tsDe, CORS } from "../_lib/base.js";

export async function GET(req: Request) {
  const id = decodeURIComponent(new URL(req.url).pathname.split("/").pop() || "");
  if (!ID_RE.test(id)) return new Response("No encontrada", { status: 404 });
  const restante = tsDe(id) + DAY - Date.now();
  if (restante <= 0) return new Response("Esta foto ya se borró", { status: 404, headers: { "cache-control": "no-store" } });
  const b64 = await db().get<string>("muro:f:" + id);
  if (b64 == null) return new Response("No encontrada", { status: 404, headers: { "cache-control": "no-store" } });
  // Caché solo en el cel de quien la ve (nunca en la CDN) y nunca más allá de su vida.
  const maxAge = Math.max(0, Math.min(600, Math.floor(restante / 1000)));
  return new Response(Buffer.from(String(b64), "base64"), {
    headers: {
      "content-type": "image/jpeg",
      "cache-control": `private, max-age=${maxAge}`,
      "cdn-cache-control": "no-store",
      "x-content-type-options": "nosniff",
      ...CORS,
    },
  });
}
