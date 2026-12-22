// «Cultura divertida»: historias cortas que Nori cuenta al escanear el QR de una escultura.
// Cada dato está verificado; el tono es pícaro, nunca inventado.

export type CultureEffect = "chains-to-doves";

export type CultureStory = {
  id: string;
  title: string;
  place: string;
  /** Burbujas de Nori, en orden. Cortas: se leen frente a la escultura. */
  bubbles: string[];
  effect: CultureEffect;
  /** Burbuja en la que ocurre el efecto AR (índice). */
  effectAt: number;
  /** Fuentes que respaldan los datos (para revisión, no se muestran). */
  sources: string[];
};

export const cultureStories: CultureStory[] = [
  {
    id: "ramon-castilla",
    title: "Ramón Castilla",
    place: "Plaza Constitución · Huancayo",
    bubbles: [
      "¡Psst! Sí, tú. Soy Nori. ¿Ves esta escultura? Es Ramón Castilla, y en Huancayo se mandó con algo grande.",
      "El 3 de diciembre de 1854, aquí en Huancayo, decretó la abolición de la esclavitud en el Perú. Nada mal para un día de trabajo, ¿no?",
      "¡Mira! Las cadenas se rompen…",
      "Así que cuando pases por esta plaza, acuérdate: aquí miles de personas ganaron su libertad. ¿Una foto con nosotros?",
    ],
    effect: "chains-to-doves",
    effectAt: 2,
    sources: [
      "Tardieu, J.-P. (2004), «El decreto de Huancayo» — repositorio PUCP",
      "El Peruano: Plaza Constitución acoge monumentos a Ramón Castilla, quien decretó en la ciudad la abolición (3/12/1854)",
    ],
  },
];

export function findCultureStory(id: string | undefined): CultureStory | null {
  return cultureStories.find(story => story.id === id) ?? null;
}
