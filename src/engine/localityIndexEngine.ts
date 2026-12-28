import { catalog, originalPlace } from "../data/catalog";
import type { Experience } from "../types/experience";
import type { UserProfile } from "../types/user/user";
import { getMissionPoints } from "./missionPoints";
import { isTierIndex, localityGoals, pointsToward, TIER_RULES, type LocalityTierId, type LocalityWorlds } from "./localityTiers";

export type { LocalityTierId } from "./localityTiers";
export type LocalityTier = { id: LocalityTierId; label: string; minimumXp: number };
export type LocalityProgress = {
  currentTier: LocalityTier; nextTier: LocalityTier | null; tierIndex: number;
  tierProgressPercent: number;
  /** Puntos para gastar: los que muestra el marcador. */
  currentXp: number;
  /** Lo que falta para el siguiente nivel y cuánto debe venir de cada mundo. */
  remainingXp: number; missing: LocalityWorlds;
};

const TABLE = new Set(["restaurant", "cafe", "bar", "nightclub", "food_route"]);

export function localityWorlds(places: readonly Experience[]): LocalityWorlds {
  const sum = { table: 0, discovery: 0 };
  for (const place of places) sum[TABLE.has(place.type) ? "table" : "discovery"] += getMissionPoints(place);
  return sum;
}

export function getAllLocalityTiers(places: readonly Experience[] = catalog): LocalityTier[] {
  const goals = localityGoals(localityWorlds(places.filter(place => place.isActive !== false)));
  return TIER_RULES.map((rule, i) => ({ id: rule.id, label: rule.label, minimumXp: goals[i].points }));
}
export function tierAt(index: number): { id: LocalityTierId; label: string } { return TIER_RULES[isTierIndex(index) ? index : 0]; }

type LocalityProfile = Pick<UserProfile, "experience"> & Partial<Pick<UserProfile, "visitedExperiences" | "localityTier">>;

export function getLocalityProgress(profile: LocalityProfile, places: readonly Experience[] = catalog): LocalityProgress {
  const active = places.filter(place => place.isActive !== false);
  const goals = localityGoals(localityWorlds(active));
  const tiers = getAllLocalityTiers(active);
  const byId = new Map(places.map(place => [place.experienceId, place]));
  // Un lugar que ya se retiró sigue contando para quien lo visitó.
  const earned = localityWorlds([...new Set(profile.visitedExperiences ?? [])].flatMap(id => byId.get(id) ?? originalPlace(id) ?? []));

  let reached = 0;
  goals.forEach((goal, i) => { if (goal.points > 0 && pointsToward(goal, earned) >= goal.points) reached = i; });
  // El nivel nunca baja, aunque se agreguen lugares y suban las metas.
  const tierIndex = Math.max(reached, isTierIndex(profile.localityTier) ? profile.localityTier : 0);
  const currentXp = Math.max(profile.experience, 0);
  const next = goals[tierIndex + 1];
  if (!next) return { currentTier: tiers[tierIndex], nextTier: null, tierIndex, tierProgressPercent: 100, currentXp, remainingXp: 0, missing: { table: 0, discovery: 0 } };

  const counted = pointsToward(next, earned), from = goals[tierIndex].points;
  return {
    currentTier: tiers[tierIndex], nextTier: tiers[tierIndex + 1], tierIndex, currentXp,
    tierProgressPercent: Math.min(99, Math.max(0, Math.round((counted - from) / Math.max(next.points - from, 1) * 100))),
    remainingXp: next.points - counted,
    missing: { table: Math.max(0, next.needs.table - earned.table), discovery: Math.max(0, next.needs.discovery - earned.discovery) },
  };
}
