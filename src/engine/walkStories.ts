// «La ciudad te habla»: mientras caminas hacia una misión, aparece el nombre de
// un lugar recomendado que tienes cerca. Uno a la vez, sin repetir, sin agobiar.
import type { ArCoordinates } from "../types/ar";
import { calculateArBearingDegrees, calculateArDistanceMeters, getSignedAngleDifference } from "./arGeoEngine";

/** Solo lo que está a la vista desde la vereda. */
export const WALK_STORY_RADIUS_METERS = 40;
/** Pausa mínima entre dos avisos. */
export const WALK_STORY_COOLDOWN_MS = 45_000;
/** Lo que queda detrás de la persona no se anuncia. */
export const WALK_STORY_MAX_ANGLE_DEGREES = 100;

export type WalkStoryPlace = { experienceId: string; title: string; latitude: number; longitude: number };

export type WalkStory<T extends WalkStoryPlace> = {
  place: T;
  distanceMeters: number;
  side: "ahead" | "left" | "right" | null;
};

export type WalkStoryInput<T extends WalkStoryPlace> = {
  here: ArCoordinates;
  /** Rumbo de la caminata (GPS). Sin rumbo no se sabe qué está delante. */
  courseDegrees: number | null;
  /** Lugares recomendados, del más al menos afín a la persona. */
  candidates: readonly T[];
  shownIds: ReadonlySet<string>;
  /** Destino de la misión: no se anuncia, ya es el objetivo. */
  targetId?: string | null;
  lastShownAtMs: number | null;
  nowMs: number;
};

export function pickWalkStory<T extends WalkStoryPlace>(input: WalkStoryInput<T>): WalkStory<T> | null {
  const { here, courseDegrees, candidates, shownIds, targetId, lastShownAtMs, nowMs } = input;
  if ((here.accuracyMeters ?? 0) > WALK_STORY_RADIUS_METERS) return null;
  if (lastShownAtMs !== null && nowMs - lastShownAtMs < WALK_STORY_COOLDOWN_MS) return null;
  for (const place of candidates) {
    if (place.experienceId === targetId || shownIds.has(place.experienceId)) continue;
    const distanceMeters = calculateArDistanceMeters(here, place);
    if (!Number.isFinite(distanceMeters) || distanceMeters > WALK_STORY_RADIUS_METERS) continue;
    let side: WalkStory<T>["side"] = null;
    if (courseDegrees !== null && distanceMeters > 8) {
      const relative = getSignedAngleDifference(calculateArBearingDegrees(here, place), courseDegrees);
      if (Math.abs(relative) > WALK_STORY_MAX_ANGLE_DEGREES) continue;
      side = Math.abs(relative) <= 30 ? "ahead" : relative < 0 ? "left" : "right";
    }
    return { place, distanceMeters, side };
  }
  return null;
}
