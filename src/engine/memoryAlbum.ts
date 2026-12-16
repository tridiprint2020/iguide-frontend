import { catalog } from "../data/catalog";
import { loadAllTrackSessions } from "./trackingEngine";
import type { Experience } from "../types/experience";
import type { ExpeditionTrack, TimelineItem } from "../types/tracking/tracking";

export interface AlbumEntry {
  key: string;
  experience: Experience;
  track: ExpeditionTrack;
  item: TimelineItem;
}

export function loadMemoryAlbum(experiences: Experience[] = catalog): AlbumEntry[] {
  const entries: AlbumEntry[] = [];
  for (const experience of experiences) {
    for (const track of loadAllTrackSessions(experience.experienceId)) {
      for (const item of track.timeline) {
        if (item.type !== "memory") continue;
        const key = JSON.stringify([experience.experienceId, track.sessionId, item.id]);
        entries.push({ key, experience, track, item });
      }
    }
  }
  return entries.sort((left, right) => right.item.timestamp - left.item.timestamp);
}
