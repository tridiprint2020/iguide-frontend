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
  {
    id: "feria-navidena-2026", from: "2026-12-23", until: "2027-01-01",
    icon: "🎄", title: "Feria navideña en la Calle Real",
    body: "Hasta el 1 de enero el paseo es feria navideña y hay mucha gente. Ve con calma, cuida tus pertenencias y calcula más tiempo para caminar.",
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
export const noticeById = (id: string, now = new Date()) => seasonNotices.find(n => n.id === id && live(n, now));
