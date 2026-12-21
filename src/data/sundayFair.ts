/**
 * Feria Dominical de Huancayo, sobre la Av. Huancavelica.
 * Puntos marcados por Chris (fundador) en Google Maps el 19 dic 2026.
 * Horario: confirmado en campo por Chris el 20 dic 2026 (domingos 7:00–18:30).
 * Antes se usaba el de MINCETUR, ficha 793 (6:00–18:00).
 * La feria de fierros viejos que sigue por la línea del tren solo se nombra; no se dibuja.
 */
export type LatLng = [number, number];

export const sundayFair = {
  name: ["Feria Dominical", "Sunday Fair"] as const,
  // Inicio: Huancavelica y Breña. Fin: Huancavelica y Ferrocarril (~1,2 km en línea recta).
  start: [-12.070869269845307, -75.21436442947997] as LatLng | null,
  end: [-12.080290758619821, -75.2087591156025] as LatLng,
  opensAt: 7 * 60,
  closesAt: 18 * 60 + 30,
  note: [
    "Domingos de 7:00 a 18:30 por la Av. Huancavelica: tejidos, cerámica, mates burilados y comida. Al terminar, por la línea del tren sigue la feria de fierros viejos y cosas de segunda. Cuida tus cosas.",
    "Sundays 7:00–18:30 along Av. Huancavelica: textiles, ceramics, carved gourds and food. Where it ends, a flea market of old hardware and second-hand goods continues along the railway. Keep an eye on your belongings.",
  ] as const,
};

/** Día de la semana en Huancayo (0 = domingo), sin depender de la zona horaria del teléfono. */
export function limaWeekday(now: Date) {
  const day = new Intl.DateTimeFormat("en-US", { timeZone: "America/Lima", weekday: "short" }).format(now);
  return ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(day);
}

/** La línea se dibuja solo los domingos y solo si ya hay inicio y fin marcados. */
export function sundayFairLine(now: Date): LatLng[] | null {
  if (limaWeekday(now) !== 0 || !sundayFair.start) return null;
  return [sundayFair.start, sundayFair.end];
}
