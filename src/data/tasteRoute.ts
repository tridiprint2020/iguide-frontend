import type { TasteRoute } from "../engine/tasteRoute";

/** Locales y premios inventados para probar el juego. No se publican: PIN de ejemplo 1234. */
export const exampleTasteRoute: TasteRoute = {
  id: "ejemplo",
  title: "Ruta del Sabor",
  welcome: "Visita los 5 locales en el orden que quieras. En cada uno consumes, ganas tu sello y te llevas un premio. ¡Con los 5, viene el premio mayor!",
  stops: [
    { id: "ejemplo-1", title: "Local de ejemplo 1", address: "Centro de Huancayo", condition: "Un almuerzo", prize: "Un postre",
      pinHash: "f94dea2ad3b0ef10f103d10154aec9f292aacc629df08b310c169774f6c46834" },
    { id: "ejemplo-2", title: "Local de ejemplo 2", address: "Centro de Huancayo", condition: "Un café", prize: "Una galleta",
      pinHash: "b5d0be65d4df9826209e673a37e8928a2ba0265c0325c91f3ef9d818c2b6928d" },
    { id: "ejemplo-3", title: "Local de ejemplo 3", address: "Centro de Huancayo", condition: "Un plato de fondo", prize: "Un refresco",
      pinHash: "5dcd7097f781c6c586676a43a660fe2abd917ab32c3a1e198c634803f44af7ed" },
    { id: "ejemplo-4", title: "Local de ejemplo 4", address: "Centro de Huancayo", condition: "Un sándwich", prize: "Una infusión",
      pinHash: "d8b3148bf4b0255ed88bf9fe83556cfc57ed576ac1e69d136d01fcb3b06c6970" },
    { id: "ejemplo-5", title: "Local de ejemplo 5", address: "Centro de Huancayo", condition: "Un consumo desde S/ 20", prize: "Una sorpresa de la casa",
      pinHash: "f1326f78f3cae625fadb071b8a8d56e0a03bf915a45ce8c210082051fa0d1f23" },
  ],
  final: { prize: "Un almuerzo para dos", stopId: "ejemplo-1" },
};
