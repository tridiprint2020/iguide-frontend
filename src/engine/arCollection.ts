import { AR_MAXIMUM_DISTANCE_METERS } from "./arGeoEngine.ts";
import { guardians } from "../data/guardians.ts";
import { collectibleStickers } from "../data/collectibles.ts";

// El visor no escribe visitas ni XP. La misma misión alimenta el visor y la colección.
export const figures = [...guardians, ...collectibleStickers];
export function figureForMission(experienceId?: string) {
  return experienceId ? figures.find(item => item.experienceId === experienceId) : undefined;
}

// Distancia de aparición, independiente del radio de certificación.
export const ENCOUNTER_DISTANCE = AR_MAXIMUM_DISTANCE_METERS;
export function nearbyFigure(experienceId: string, meters: number, accuracy: number | null) {
  if (!Number.isFinite(meters) || meters < 0 || accuracy === null ||
      !Number.isFinite(accuracy) || accuracy < 0 || meters + accuracy > ENCOUNTER_DISTANCE) return undefined;
  return figureForMission(experienceId);
}
