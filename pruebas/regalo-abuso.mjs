// ¿Cuántos regalos puede sacar una misma persona? Se prueba contra el servidor de PRUEBA (nunca producción).
// Uso: BASE_URL=http://localhost:8899 STAFF_PIN=<pin de prueba> node regalo-abuso.mjs
import { writeFileSync, mkdirSync } from "node:fs";
const BASE = process.env.BASE_URL || "http://localhost:8888";
if (!/localhost|127\.0\.0\.1/.test(BASE)) { console.error("Solo contra un servidor local de prueba."); process.exit(1); }
const disp = () => Array.from({ length: 16 }, () => "abcdefghijklmnopqrstuvwxyz0123456789"[Math.floor(Math.random() * 36)]).join("");
const post = async (q, body, headers = {}) => { const r = await fetch(BASE + "/api/regalo" + q, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: body ? JSON.stringify(body) : undefined }); return { status: r.status, ...(await r.json().catch(() => ({}))) }; };
const R = {};
// 1) Pedir el ticket directo, sin girar (como antes): ya no debe dar ticket
const d = await post("", { dispositivo: disp(), tipo: "shot" });
R.ticket_sin_girar = { status: d.status, dio_folio: !!d.folio };
// 2) Mismo cel girando 300 veces: como mucho 1 regalo cada 12 h
const yo = disp(); let mios = 0;
for (let i = 0; i < 300; i++) if ((await post("?accion=girar", { dispositivo: yo, tipo: "shot" })).gano) mios++;
R.mismo_cel_300_giros = { regalos: mios };
// 3) Borrando datos (identificador nuevo en cada giro), misma red, 2000 giros: tope de tickets por red
let nuevos = 0, folio = "";
for (let i = 0; i < 2000; i++) { const g = await post("?accion=girar", { dispositivo: disp(), tipo: "shot" }); if (g.gano) { nuevos++; folio = folio || g.folio; } }
R.datos_borrados_2000_giros = { regalos: nuevos };
// 4) Marcar como entregado sin PIN, con PIN equivocado y con el PIN del staff
if (folio) {
  R.entregar_sin_pin = (await post(`?folio=${folio}&accion=reclamar`)).status;
  R.entregar_pin_malo = (await post(`?folio=${folio}&accion=reclamar`, null, { "x-staff-pin": "no-es-el-pin" })).status;
  if (process.env.STAFF_PIN) R.entregar_con_pin = (await post(`?folio=${folio}&accion=reclamar`, null, { "x-staff-pin": process.env.STAFF_PIN })).status;
}
mkdirSync(new URL("./salida/", import.meta.url), { recursive: true });
writeFileSync(new URL("./salida/regalo-abuso.json", import.meta.url), JSON.stringify(R, null, 1));
console.log(JSON.stringify(R, null, 1));
