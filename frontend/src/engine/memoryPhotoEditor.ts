import {
  deletePhoto,
  loadEditablePhoto,
  isStoredPhotoReference,
  storePhotoBlob,
} from "./mediaStorage";
import {
  transformPhotoBlob,
  type PhotoTransformation,
} from "./photoProcessing";
import {
  updateMemoryPhoto,
  isTrackPhotoInUse,
} from "./trackingEngine";
import type {
  ExpeditionTrack,
} from "../types/tracking/tracking";
import { tx } from "../i18n";

export async function replaceMemoryPhotoBlob(
  experienceId: string,
  memoryId: string,
  previousPhotoReference: string | undefined,
  nextPhotoBlob: Blob,
  sessionId?: string,
  replacesOriginal = false
): Promise<ExpeditionTrack> {
  const nextReference = await storePhotoBlob(nextPhotoBlob);
  let updated: ExpeditionTrack | null;
  try {
    updated = updateMemoryPhoto(experienceId, memoryId, nextReference, {
      sessionId, expectedPhoto: previousPhotoReference, replacesOriginal,
    });
    if (!updated) throw new Error(tx("El recuerdo cambió. Vuelve a abrirlo para editar su foto."));
  } catch (error) {
    await deletePhoto(nextReference).catch(() => undefined);
    throw error;
  }

  if (previousPhotoReference && isStoredPhotoReference(previousPhotoReference) && !isTrackPhotoInUse(previousPhotoReference)) {
    await deletePhoto(previousPhotoReference).catch(() => undefined);
  }
  return updated;
}

export async function transformMemoryPhoto(
  experienceId: string,
  memoryId: string,
  photoReference: string,
  transformation: PhotoTransformation
): Promise<ExpeditionTrack> {
  const originalBlob = await loadEditablePhoto(photoReference);

  if (!originalBlob) {
    throw new Error(tx("No se encontró la fotografía guardada."));
  }

  const transformedBlob = await transformPhotoBlob(
    originalBlob,
    transformation
  );
  return replaceMemoryPhotoBlob(
    experienceId,
    memoryId,
    photoReference,
    transformedBlob
  );
}
