import type { TimelineItem } from "../types/tracking/tracking";

export const MAX_EXTRA_PHOTOS = 4;
const MAX_NOTES_LENGTH = 100;

/** Las demás fotos de la misión para la misma tarjeta, repartidas desde la primera hasta la última. */
export function extraCardPhotos(timeline: TimelineItem[], mainPhoto?: string): string[] {
  const photos = [...new Set(timeline.flatMap(item => item.type === "memory" && item.photo ? [item.photo] : []))]
    .filter(photo => photo !== mainPhoto);
  if (photos.length <= MAX_EXTRA_PHOTOS) return photos;
  return Array.from({ length: MAX_EXTRA_PHOTOS }, (_, i) => photos[Math.round(i * (photos.length - 1) / (MAX_EXTRA_PHOTOS - 1))]);
}

/** Une las notas de la misión, dando preferencia a las últimas, sin llenar la foto de texto. */
export function joinNotes(notes: (string | undefined)[]): string {
  const clean = [...new Set(notes.map(note => note?.trim() ?? "").filter(Boolean))];
  let text = clean.pop() ?? "";
  while (clean.length) {
    const next = `${clean.pop()} · ${text}`;
    if (next.length > MAX_NOTES_LENGTH) break;
    text = next;
  }
  return text;
}

export function memoryNotes(timeline: TimelineItem[]): string[] {
  return timeline.flatMap(item => item.type === "memory" && item.note ? [item.note] : []);
}
