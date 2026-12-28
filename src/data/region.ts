/**
 * La región que muestra la app. El saludo y el lema salen de aquí:
 * en el Cusco, por ejemplo, el nombre sería «Valle Sagrado de los Incas».
 * index.html y public/og-iguide-valle.jpg llevan el mismo nombre y se cambian a la vez.
 */
export const region = {
  name: "Valle del Mantaro",
  /** Plaza desde donde se mide la lejanía de cada misión (missionPoints.ts). */
  center: { latitude: -12.06797, longitude: -75.21007 },
} as const;
