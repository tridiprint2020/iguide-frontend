import { deletePhoto, storePhotoBlob } from "./mediaStorage.ts";

// Fotos libres con un guardián, fuera de una misión. Tienen su propia lista: no crean visitas, puntos ni recorridos.
export type GuardianPhotoEntry = { id: string; figure: string; photo: string; timestamp: number };
const KEY = "iguide_guardian_photos";

export function loadGuardianPhotos(): GuardianPhotoEntry[] {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    if (!Array.isArray(list)) return [];
    return (list as GuardianPhotoEntry[]).filter(e => e && typeof e.id === "string" &&
      typeof e.figure === "string" && typeof e.photo === "string" && Number.isFinite(e.timestamp));
  } catch { return []; }
}

type Media = { store: (photo: Blob) => Promise<string>; remove: (reference: string) => Promise<void> };
const media: Media = { store: storePhotoBlob, remove: deletePhoto };

// Con «previous», la foto corregida reemplaza a la anterior en vez de sumar una copia.
export async function keepGuardianPhoto(photo: Blob, figure: string, previous?: GuardianPhotoEntry, files = media) {
  const reference = await files.store(photo);
  const entry: GuardianPhotoEntry = previous ? { ...previous, photo: reference }
    : { id: crypto.randomUUID(), figure, photo: reference, timestamp: Date.now() };
  try {
    localStorage.setItem(KEY, JSON.stringify([entry, ...loadGuardianPhotos().filter(e => e.id !== entry.id)]));
  } catch (error) {
    await files.remove(reference).catch(() => undefined);
    throw error;
  }
  if (previous) await files.remove(previous.photo).catch(() => undefined);
  return entry;
}

export async function removeGuardianPhoto(entry: GuardianPhotoEntry, files = media) {
  localStorage.setItem(KEY, JSON.stringify(loadGuardianPhotos().filter(e => e.id !== entry.id)));
  await files.remove(entry.photo).catch(() => undefined);
}
