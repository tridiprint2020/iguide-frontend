// «Cultura divertida»: historias cortas que Nori cuenta al escanear el QR de una escultura.
// Cada dato está verificado; el tono es pícaro, nunca inventado.

export type CultureEffect = "chains-to-doves";

export type CultureStory = {
  id: string;
  title: string;
  place: string;
  /** Foto del lugar, de fondo. */
  photo?: string;
  /** Burbujas de Nori, en orden. Cortas: se leen frente a la escultura. */
  bubbles: string[];
  effect: CultureEffect;
  /** Burbuja en la que ocurre el efecto AR (índice). */
  effectAt: number;
  /** Fuentes que respaldan los datos (para revisión, no se muestran). */
  sources: string[];
  /** Siguiente paso sugerido al terminar la historia. */
  next?: { label: string; path: string };
};

export const cultureStories: CultureStory[] = [
  {
    id: "ramon-castilla",
    title: "Ramón Castilla",
    place: "Plaza Constitución · Huancayo",
    photo: "/images/ramon-castilla.webp",
    bubbles: [
      "¡Psst! Sí, tú. Soy Nori. ¿Ves esta escultura? Es Ramón Castilla, y en Huancayo se mandó con algo grande.",
      "El 3 de diciembre de 1854, aquí en Huancayo, firmó el decreto que abolió la esclavitud en el Perú.",
      "Ojo: mucho antes, las personas esclavizadas ya habían luchado por su libertad. ¡Mira cómo se rompen las cadenas!",
      "Cuando pases por esta plaza, acuérdate: desde Huancayo se decretó la libertad de miles de personas. ¿Seguimos caminando?",
    ],
    effect: "chains-to-doves",
    effectAt: 2,
    sources: [
      "Tardieu, J.-P. (2004), «El decreto de Huancayo» — repositorio PUCP",
      "El Peruano: Plaza Constitución acoge monumentos a Ramón Castilla, quien decretó en la ciudad la abolición (3/12/1854)",
      "Ministerio de Cultura · Derechos de la población afroperuana, p. 14",
    ],
    next: { label: "Seguir hasta Huamanmarca", path: "/expedition/paseo-calle-real" },
  },
];

export function findCultureStory(id: string | undefined): CultureStory | null {
  return cultureStories.find(story => story.id === id) ?? null;
}
