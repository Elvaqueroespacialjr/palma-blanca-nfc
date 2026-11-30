/* =====================================================================
   PALMA BLANCA · RULETA DEL MODO ANTRO
   ---------------------------------------------------------------------
   Aquí cambias lo que sale en la ruleta. No hace falta tocar nada más.

   Cada opción:
     texto      Lo que se ve en grande cuando sale.
     corto      Lo que se ve escrito en la ruleta (corto, cabe en el espacio).
                Si lo dejas vacío, se usa el texto.
     categoria  "shots" u "otras mesas".
     peso       Qué tan seguido entra a la ruleta (1 = normal, 2 = el doble,
                0.5 = la mitad, 0 = nunca).
     alcohol    true si implica tomar. Con «Hoy no tomo», o si ya tomó un
                shot hace poco, la ruleta no se detiene en estas.

   Reglas que la app cumple sola:
     - 8 espacios por giro, escogidos al azar antes de cada giro.
     - Mínimo 3 de "shots" y 2 de "otras mesas" en cada ruleta.
     - Nunca sale la misma opción del giro anterior.
   ===================================================================== */

window.RULETA = {

  espacios: 8,
  minimos: { "shots": 3, "otras mesas": 2 },

  /* Puntos al darle «¡HECHO!» (solo la primera vez que sale cada opción). */
  puntos: { "shots": 10, "otras mesas": 20 },

  /* Minutos entre shots para la misma persona. Mientras tanto la ruleta
     solo se detiene en opciones sin alcohol. */
  minutosEntreShots: 15,

  /* SHOT GRATIS: no es un espacio de la ruleta. En cada giro hay 1 en 500 de
     ganarlo, sin importar dónde se detenga. Lo sortea el SERVIDOR y él crea
     el código, así nadie puede sacarlo recargando la página.
     La probabilidad se cambia en Netlify con la variable REGALO_PROB
     (0.002 = 1 en 500). Aquí solo van los textos. */
  premio: {
    titulo: "¡SHOT GRATIS!",
    texto: "ENSÉÑALE ESTA PANTALLA A TU MESERO",
    sinAlcohol: { titulo: "¡DRINK SIN ALCOHOL GRATIS!", texto: "ENSÉÑALE ESTA PANTALLA A TU MESERO" }
  },

  opciones: [
    /* ---------- SHOTS ---------- */
    { texto: "Date un shot",                            corto: "DATE UN SHOT",       categoria: "shots", peso: 1, alcohol: true },
    { texto: "Shot de 5 segundos",                      corto: "SHOT 5 SEG",         categoria: "shots", peso: 1, alcohol: true },
    { texto: "Shot de 3 segundos",                      corto: "SHOT 3 SEG",         categoria: "shots", peso: 1, alcohol: true },
    { texto: "Fondo",                                   corto: "FONDO",              categoria: "shots", peso: 1, alcohol: true },
    { texto: "Shot para el de tu derecha",              corto: "SHOT DERECHA",       categoria: "shots", peso: 1, alcohol: true },
    { texto: "Shot para el de tu izquierda",            corto: "SHOT IZQUIERDA",     categoria: "shots", peso: 1, alcohol: true },
    { texto: "Shot para quien cumpla años más pronto",  corto: "CUMPLE MÁS PRONTO",  categoria: "shots", peso: 1, alcohol: true },
    { texto: "Todos los hombres toman",                 corto: "HOMBRES TOMAN",      categoria: "shots", peso: 1, alcohol: true },
    { texto: "Todas las mujeres toman",                 corto: "MUJERES TOMAN",      categoria: "shots", peso: 1, alcohol: true },
    { texto: "Toda la mesa toma",                       corto: "TODA LA MESA",       categoria: "shots", peso: 1, alcohol: true },
    { texto: "Elige a alguien para que tome contigo",   corto: "ELIGE QUIÉN TOMA",   categoria: "shots", peso: 1, alcohol: true },

    /* ---------- OTRAS MESAS ---------- */
    { texto: "Shot con alguien de la mesa de al lado",          corto: "SHOT MESA DE AL LADO", categoria: "otras mesas", peso: 1, alcohol: true },
    { texto: "Foto con la mesa de al lado",                     corto: "FOTO MESA DE AL LADO", categoria: "otras mesas", peso: 1, alcohol: false },
    { texto: "Shot con alguien que no conoces",                 corto: "SHOT CON DESCONOCIDO", categoria: "otras mesas", peso: 1, alcohol: true },
    { texto: "Pregúntale su nombre a alguien de otra mesa",     corto: "PREGUNTA SU NOMBRE",   categoria: "otras mesas", peso: 1, alcohol: false },
    { texto: "Invita a alguien de otra mesa a girar tu ruleta", corto: "QUE OTRO GIRE",        categoria: "otras mesas", peso: 1, alcohol: false },
    { texto: "Haz que alguien de otra mesa adivine tu nombre",  corto: "ADIVINA MI NOMBRE",    categoria: "otras mesas", peso: 1, alcohol: false },
    { texto: "Intercambia un shot con otra mesa",               corto: "INTERCAMBIA SHOT",     categoria: "otras mesas", peso: 1, alcohol: true },
    { texto: "Pídele a alguien de otra mesa que elija tu reto", corto: "QUE ELIJAN TU RETO",   categoria: "otras mesas", peso: 1, alcohol: false },
    { texto: "Pregúntale a alguien de dónde es",                corto: "¿DE DÓNDE ERES?",      categoria: "otras mesas", peso: 1, alcohol: false },
    { texto: "Invítale un shot de Palma Blanca a alguien nuevo", corto: "INVITA UN SHOT",      categoria: "otras mesas", peso: 1, alcohol: true },
    { texto: "Consigue el Instagram de alguien de otra mesa",   corto: "CONSIGUE SU INSTA",    categoria: "otras mesas", peso: 1, alcohol: false }
  ]
};
