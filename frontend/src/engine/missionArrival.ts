import type { Experience } from "../types/experience/experience";
import { calculateArDistanceMeters } from "./arGeoEngine.ts";

export const MISSION_ARRIVAL_RADIUS_METERS = 20;
const MAX_FIX_AGE_MS = 10_000;
// Evita rechazar el borde exacto por el redondeo de la conversión entre grados y metros.
const ARRIVAL_LIMIT_METERS = MISSION_ARRIVAL_RADIUS_METERS + 1e-8;

type Destination = Pick<Experience, "latitude" | "longitude" | "arrivalLatitude" | "arrivalLongitude">;
type Coordinates = { latitude: number; longitude: number };

function validCoordinates({ latitude, longitude }: Coordinates) {
  return Number.isFinite(latitude) && Math.abs(latitude) <= 90 &&
    Number.isFinite(longitude) && Math.abs(longitude) <= 180;
}

export function getMissionArrivalPoint(destination: Destination): Coordinates {
  const { arrivalLatitude, arrivalLongitude } = destination;
  if (arrivalLatitude != null && arrivalLongitude != null) {
    const entrance = { latitude: arrivalLatitude, longitude: arrivalLongitude };
    if (validCoordinates(entrance)) return entrance;
  }
  return { latitude: destination.latitude, longitude: destination.longitude };
}

export function isCurrentArrivalFix(timestamp: number, now = Date.now()) {
  return Number.isFinite(timestamp) && timestamp > 0 && timestamp <= now && now - timestamp <= MAX_FIX_AGE_MS;
}

export function assessMissionArrival(destination: Destination, location: Coordinates, accuracy: number | undefined) {
  const target = getMissionArrivalPoint(destination);
  if (!validCoordinates(target) || !validCoordinates(location)) return "gps";
  const distance = calculateArDistanceMeters(location, target);
  if (distance > ARRIVAL_LIMIT_METERS) return "distance";
  // El margen horizontal comunicado por el teléfono también debe caber dentro de los 20 m.
  if (accuracy === undefined || !Number.isFinite(accuracy) || accuracy < 0 ||
      distance + accuracy > ARRIVAL_LIMIT_METERS) return "gps";
  return "inside";
}
