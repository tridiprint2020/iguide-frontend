// Entiende nombres incompletos («mercado artesanías huamanmarca») y errores de tipeo («serranta»).
// No inventa: si la coincidencia tiene un error, Hospes pregunta «¿Quisiste decir…?».

export const plainWords = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "")
  .replace(/[`'’]/g, "").replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter(Boolean);

const filler = new Set("de del la el los las y a al en mr un una the of".split(" "));
/** Palabras que se repiten entre locales o en preguntas comunes: solas no identifican un lugar. */
const generic = new Set(("hotel restaurante restaurant campestre mercado artesanias artesano barro museo parque casa cafe fiesta " +
  "ruta taberna plaza house music paseo calle real sitio santuario arqueologico lounge bakery wanka huancayo valle nevado " +
  "discoteca autentico italiano gelato vicente catedral detras torre chupaca").split(" "));

/** Distancia de edición con intercambio de letras vecinas («huacnayo» cuenta como un solo error). */
export function typoDistance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    const cost = a[i - 1] === b[j - 1] ? 0 : 1;
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[a.length][b.length];
}
const allowed = (length: number) => (length >= 8 ? 2 : length >= 6 ? 1 : 0);
const near = (typed: string, word: string) => {
  const limit = Math.min(allowed(word.length), typed.length >= 5 ? 2 : 0);
  return limit > 0 && Math.abs(typed.length - word.length) <= limit && typoDistance(typed, word) <= limit;
};

export type NamedPlace<T> = { place: T; typo: boolean; strong: boolean };

/**
 * Busca el lugar nombrado. «strong»: varias palabras del nombre, incluida una propia del lugar.
 * Si dos lugares empatan, no elige ninguno.
 */
export function findNamedPlace<T extends { title: string }>(question: string, places: T[]): NamedPlace<T> | null {
  const typed = plainWords(question).filter(w => !filler.has(w));
  const names = places.map(place => ({ place, words: [...new Set(plainWords(place.title).filter(w => !filler.has(w)))] }));
  const uses = new Map<string, number>();
  for (const n of names) for (const w of n.words) uses.set(w, (uses.get(w) ?? 0) + 1);
  const own = (w: string) => uses.get(w) === 1 && !generic.has(w) && /[a-z]{4}/.test(w);
  const found = names.map(({ place, words }) => {
    let score = 0, total = 0, hits = 0, ownHit = false, typo = false;
    for (const word of words) {
      const weight = own(word) ? 2 : 1;
      total += weight;
      const exact = typed.includes(word);
      // «taj majal»: una palabra de 5 letras admite un error solo si otra palabra del nombre está bien.
      const helped = !exact && word.length === 5 && words.some(w => w !== word && typed.includes(w)) && typed.some(t => t.length >= 4 && typoDistance(t, word) === 1);
      if (!exact && !helped && !typed.some(t => near(t, word))) continue;
      score += weight; hits++; ownHit ||= own(word); typo ||= !exact;
    }
    return { place, typo, ownHit, score, strong: hits >= 2 && (score === total || (ownHit && score / total >= 0.6)) };
  }).filter(x => x.ownHit || x.strong).sort((a, b) => Number(b.strong) - Number(a.strong) || Number(a.typo) - Number(b.typo) || b.score - a.score);
  const [best, second] = found;
  if (!best || (second && second.strong === best.strong && second.typo === best.typo && second.score === best.score)) return null;
  return { place: best.place, typo: best.typo, strong: best.strong };
}

/** Corrige palabras desconocidas con el vocabulario de la guía. Devuelve null si no hay nada que corregir. */
export function correctQuestion(question: string, vocabulary: Set<string>): string | null {
  let changed = false;
  const words = plainWords(question).map(word => {
    if (word.length < 5 || vocabulary.has(word)) return word;
    let best = "", distance = 3;
    for (const known of vocabulary) {
      if (known[0] !== word[0] || !near(word, known)) continue;
      const d = typoDistance(word, known);
      if (d < distance) { best = known; distance = d; }
    }
    if (!best) return word;
    changed = true;
    return best;
  });
  return changed ? words.join(" ") : null;
}

const days = "lunes martes miercoles jueves viernes sabado domingo".split(" ");
/** «los juebes» → «los jueves». Solo días: nadie nota la corrección y la respuesta sale bien. */
export const fixDays = (question: string) => question.replace(/[\p{L}]+/gu, word => {
  const [w] = plainWords(word);
  if (!w || w.length < 5 || days.includes(w)) return word;
  return days.find(d => d[0] === w[0] && d.at(-1) === w.at(-1) && d.length >= 6 && typoDistance(d, w) === 1) ?? word;
});
