/**
 * Sugerencias para tiempos libres que todavía no tienen pin verificado,
 * por eso no entran al planificador como paradas. Fuente citada en cada una.
 */
export interface FreeTimeSuggestion {
  id: string;
  /** 0 = domingo. */
  weekday: number;
  opensAt: number;
  closesAt: number;
  text: [es: string, en: string];
  source: string;
}

export const freeTimeSuggestions: FreeTimeSuggestion[] = [
  {
    id: "feria-dominical",
    weekday: 0,
    opensAt: 6 * 60,
    closesAt: 18 * 60,
    text: [
      "Es domingo: la Feria Dominical se arma en la Av. Huancavelica, desde el Jr. Cusco, de 6:00 a 18:00. Tejidos, cerámica y mates burilados; entrada libre. Cuida tus cosas.",
      "It is Sunday: the Feria Dominical runs along Av. Huancavelica, starting at Jr. Cusco, from 6:00 to 18:00. Textiles, ceramics and carved gourds; free entry. Keep an eye on your belongings.",
    ],
    source: "https://consultasenlinea.mincetur.gob.pe/fichaInventario/index.aspx?cod_Ficha=793",
  },
];

/** Sugerencias abiertas al menos una hora dentro del tiempo libre. */
export function suggestionsFor(selectedDate: string, startMinutes: number, endMinutes: number) {
  const match = selectedDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return [];
  const weekday = new Date(Date.UTC(+match[1], +match[2] - 1, +match[3])).getUTCDay();
  return freeTimeSuggestions.filter(s =>
    s.weekday === weekday &&
    Math.min(endMinutes, s.closesAt) - Math.max(startMinutes, s.opensAt) >= 60);
}
