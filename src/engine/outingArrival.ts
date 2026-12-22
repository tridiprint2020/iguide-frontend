import { assessMissionArrival } from "./missionArrival.ts";
import type { Outing } from "./outings";
import type { Experience } from "../types/experience";
import type { ExpeditionTrack } from "../types/tracking/tracking";

export function hasOutingArrival(
  destination: Experience,
  track: ExpeditionTrack | null,
  outing: Pick<Outing, "starts" | "expires">,
): boolean {
  if (!track || track.experienceId !== destination.experienceId) return false;
  const start = Date.parse(outing.starts);
  const end = Date.parse(outing.expires);
  return track.timeline.some(item =>
    item.type === "finish" &&
    item.timestamp >= start && item.timestamp < end &&
    item.accuracyMeters !== undefined &&
    assessMissionArrival(destination, { latitude: item.lat, longitude: item.lng }, item.accuracyMeters) === "inside",
  );
}
