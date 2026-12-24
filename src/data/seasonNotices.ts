// Avisos con fecha de vencimiento: aparecen y se quitan solos. Datos del Fundador.
export type SeasonNotice = {
  id: string;
  /** Primer y último día en que se muestra (inclusive), AAAA-MM-DD. */
  from: string; until: string;
  icon: string; title: string; body: string;
  link?: { label: string; path: string };
  /** Fichas donde sale; sin lista, sale en Inicio. */
  places?: string[];
};

export const seasonNotices: SeasonNotice[] = [
  // La feria va en dos tandas: mismo id, fechas que no se cruzan.
  {
    id: "feria-navidena-2026", from: "2026-12-23", until: "2026-12-25",
    icon: "🎄", title: "Feria navideña en la Calle Real",
    body: "Hasta el 25 de diciembre y otra vez del 30 de diciembre al 1 de enero, en el centro, hasta el jirón Huánuco. Horario referencial: 10 a. m. a 8 p. m. Ese tramo se cierra a los autos y hay mucha gente: ve con calma y cuida tus pertenencias.",
    places: ["EXP-0005", "CRA-0005"],
  },
  {
    id: "feria-navidena-2026", from: "2026-12-26", until: "2026-12-29",
    icon: "🎄", title: "La feria navideña vuelve el 30",
    body: "Del 26 al 29 de diciembre la feria descansa. Vuelve a la Calle Real del 30 de diciembre al 1 de enero. Horario referencial: 10 a. m. a 8 p. m.",
    places: ["EXP-0005", "CRA-0005"],
  },
  {
    id: "feria-navidena-2026", from: "2026-12-30", until: "2027-01-01",
    icon: "🎄", title: "Feria navideña en la Calle Real",
    body: "Hasta el 1 de enero, en el centro, hasta el jirón Huánuco. Horario referencial: 10 a. m. a 8 p. m. Ese tramo se cierra a los autos y hay mucha gente: ve con calma y cuida tus pertenencias.",
    places: ["EXP-0005", "CRA-0005"],
  },
  {
    id: "trafico-fiestas-2026", from: "2026-12-23", until: "2027-01-01",
    icon: "🚕", title: "Más tráfico por fiestas",
    body: "En estos días los taxis y buses tardan más. Sal con tiempo y, en el centro, camina si puedes.",
    link: { label: "Ver la feria navideña", path: "/expedition/paseo-calle-real" },
  },
];

const day = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const live = (n: SeasonNotice, now: Date) => n.from <= day(now) && day(now) <= n.until;

export const noticesForPlace = (experienceId: string, now = new Date()) =>
  seasonNotices.filter(n => live(n, now) && n.places?.includes(experienceId));
export const noticesForHome = (now = new Date()) => seasonNotices.filter(n => live(n, now) && !n.places);
/**
 * Aviso flotante de Inicio: cada aviso sale una vez al día, hasta que la persona lo cierra.
 * Uno nuevo (otro id u otra fecha de inicio) sale el mismo día aunque ya se haya cerrado otro.
 */
const SEEN_KEY = "iguide.avisosCerrados";
export const noticeKey = (n: SeasonNotice) => n.id + "@" + n.from;
function closedToday(now: Date): string[] {
  try {
    const saved = JSON.parse(localStorage.getItem(SEEN_KEY) ?? "null");
    return saved?.day === day(now) && Array.isArray(saved.keys) ? saved.keys : [];
  } catch { return []; }
}
export const pendingNotices = (now = new Date()) =>
  noticesForHome(now).filter(n => !closedToday(now).includes(noticeKey(n)));
export function closeNotice(n: SeasonNotice, now = new Date()) {
  try { localStorage.setItem(SEEN_KEY, JSON.stringify({ day: day(now), keys: [...closedToday(now), noticeKey(n)] })); }
  catch { /* Sin almacenamiento, el aviso solo se cierra en esta visita. */ }
}
export const noticeById = (id: string, now = new Date()) => seasonNotices.find(n => n.id === id && live(n, now));
