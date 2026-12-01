/* =====================================================================
   LA PEDA · «‹ Atrás»
   Un paso atrás en las pantallas de La Peda. La barra de navegación
   general (general.js) usa window.lpAtras para el botón Atrás y para el
   botón de regreso del celular.
   ===================================================================== */
(function () {
"use strict";
const lp = document.getElementById("lp-app");
if (!lp || typeof go !== "function") return;

function pantalla() { const s = lp.querySelector(".screen.active"); return s ? s.id : "intro"; }
const barra = lp.querySelector(".lp-bar");
if (barra) { barra.style.gap = "8px"; barra.insertAdjacentHTML("beforeend", `<button type="button" id="lpAtras" hidden>‹ Atrás</button>`); }
function pintarAtras() { const b = document.getElementById("lpAtras"); if (b) b.hidden = pantalla() === "players"; }
const irOriginal = window.go;
window.go = function () { const r = irOriginal.apply(this, arguments); pintarAtras(); return r; };

function atras() {
  const s = pantalla();
  if (s === "players") { location.hash = ""; return; }   /* La Peda ya empieza en «¿Quién juega?»: atrás = inicio */
  else if (s === "modes") go("players");
  else if (s === "game" || s === "resumen") go("modes");
  else go("players");
  try { if (navigator.vibrate) navigator.vibrate(10); } catch (e) {}
}
lp.addEventListener("click", e => { if (e.target.closest("#lpAtras")) atras(); });
pintarAtras();
window.lpAtras = atras;
})();
