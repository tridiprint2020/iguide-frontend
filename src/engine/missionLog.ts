import { catalog } from "../data/catalog";
import type { Experience } from "../types/experience";
import type { MemoryCardData } from "../types/memoryCard";
import type { ExpeditionTrack, TimelineItem } from "../types/tracking/tracking";
import { MemoryCardEngine } from "./memoryCardEngine";
import { getJourneyStats, getTimelineRouteGaps, loadAllTrackSessions, loadTrack, type JourneyStats } from "./trackingEngine";
import { getAppLanguage } from "../i18n";

export type MissionStatus = "arrived" | "active" | "unfinished";

export interface Mission {
  key: string;
  experience: Experience;
  track: ExpeditionTrack;
  status: MissionStatus;
  stats: JourneyStats;
  /** Lo que se cuenta: salida, recuerdos, abandono y llegada (sin cada paso del GPS). */
  moments: TimelineItem[];
  hasUnmeasuredPart: boolean;
}

/** Una misión pasada termina en su último punto guardado, no en la hora de hoy. */
export function missionStats(track: ExpeditionTrack, status: MissionStatus): JourneyStats {
  const stats = getJourneyStats(track.timeline, track.startedAt);
  if (status === "active" || track.timeline.some(item => item.type === "finish")) return stats;
  const end = track.completedAt ?? track.timeline.at(-1)?.timestamp ?? track.startedAt;
  const start = track.timeline.find(item => item.type === "start")?.timestamp ?? track.startedAt;
  return { ...stats, durationSeconds: Math.max(0, Math.floor((end - start) / 1000)) };
}

export function missionStatus(track: ExpeditionTrack, isCurrent: boolean): MissionStatus {
  if (track.completedAt || track.timeline.some(item => item.type === "finish")) return "arrived";
  return isCurrent && track.timeline.at(-1)?.type !== "abort" ? "active" : "unfinished";
}

export function loadMissions(experiences: Experience[] = catalog): Mission[] {
  return experiences.flatMap(experience => {
    const current = loadTrack(experience.experienceId)?.sessionId;
    return loadAllTrackSessions(experience.experienceId).filter(track => track.timeline.length > 0).map(track => {
      const status = missionStatus(track, track.sessionId === current);
      return {
        key: `${experience.experienceId}:${track.sessionId}`, experience, track, status,
        stats: missionStats(track, status),
        moments: track.timeline.filter(item => item.type !== "walk" && item.type !== "resume"),
        hasUnmeasuredPart: getTimelineRouteGaps(track.timeline).length > 0,
      };
    });
  }).sort((a, b) => b.track.startedAt - a.track.startedAt);
}

export function missionCard({ experience, track, stats }: Mission): MemoryCardData {
  return {
    ...MemoryCardEngine.build(experience, track),
    stats,
    date: new Date(track.startedAt).toLocaleDateString(getAppLanguage() === "en" ? "en-US" : "es-PE"),
  };
}
