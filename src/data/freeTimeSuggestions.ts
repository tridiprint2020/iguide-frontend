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
    opensAt: 7 * 60,
    closesAt: 18 * 60 + 30,
    text: [
      "Es domingo: la Feria Dominical ocupa la Av. Huancavelica, de Breña hasta Ferrocarril, de 7:00 a 18:30. Tejidos, cerámica y mates burilados; entrada libre. Desde Ferrocarril sigue la feria de fierros viejos y cosas de segunda. Cuida tus cosas.",
      "It is Sunday: the Feria Dominical fills Av. Huancavelica from Breña to Ferrocarril, 7:00–18:30. Textiles, ceramics and carved gourds; free entry. From Ferrocarril a flea market of old hardware and second-hand goods continues. Keep an eye on your belongings.",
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
