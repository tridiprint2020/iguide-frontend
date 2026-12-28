import { region } from "../data/region";
import { stampRoutes } from "../data/stampRoutes";
import type { Experience } from "../types/experience";

/**
 * Escala única de puntos (27 dic 2026). Cada misión suma puntos de esfuerzo y cae en un nivel.
 * Pagar nunca da más puntos: «Patrocinado» no entra en la cuenta.
 */
export type MissionGrade = "stroll" | "discovery" | "adventure" | "challenge";
export const MISSION_GRADES: { id: MissionGrade; label: string; stars: number; points: number; example: string }[] = [
  { id: "stroll", label: "Paseo", stars: 1, points: 50, example: "Un café, un restaurante o un bar de la ciudad" },
  { id: "discovery", label: "Descubrimiento", stars: 2, points: 100, example: "Un museo, una artesanía o comer fuera de la ciudad" },
  { id: "adventure", label: "Aventura", stars: 3, points: 200, example: "Torre Torre, una fiesta o una ruta completa" },
  { id: "challenge", label: "Gran reto", stars: 4, points: 500, example: "El nevado Huaytapallana" },
];
/** Los hoteles se pueden visitar y guardar, pero no son misiones: no dan puntos ni cuentan en el avance. */
export function countsAsMission(place: Experience): boolean {
  return place.type !== "hotel";
}

const CULTURE = new Set(["expedition", "museum", "craft", "festival", "food_route", "event"]);

function kmFromPlaza({ latitude, longitude }: Pick<Experience, "latitude" | "longitude">): number {
  const rad = Math.PI / 180;
  const x = (longitude - region.center.longitude) * rad * Math.cos(region.center.latitude * rad);
  return 6371 * Math.hypot(x, (latitude - region.center.latitude) * rad);
}

/** Lejanía + esfuerzo físico + terreno + cultura + ocasión especial. */
export function missionEffort(place: Experience): number {
  const culture = CULTURE.has(place.type);
  const km = kmFromPlaza(place);
  // En locales de comida o diversión, ir lejos suma una sola vez.
  const distance = km < 4 ? 0 : km < 15 || !culture ? 1 : 2;
  const difficulty = "difficulty" in place ? place.difficulty : "easy";
  const physical = difficulty === "high" ? 3 : difficulty === "medium" ? 1 : 0;
  const terrain = place.terrain === "clay" || place.terrain === "mountain" ? 1 : 0;
  const special = place.type === "festival" || stampRoutes.some(route => route.experienceSlug === place.slug && route.missionXp) ? 1 : 0;
  return distance + physical + terrain + Number(culture) + special;
}

export function getMissionGrade(place: Experience) {
  if (!countsAsMission(place)) return null;
  const effort = missionEffort(place);
  // «Gran reto» es una salida que se organiza con anticipación o de dificultad alta, no solo un lugar lejano.
  const demanding = place.type === "expedition" && Boolean(place.advancePlanning || place.difficulty === "high");
  return MISSION_GRADES[effort >= 4 && demanding ? 3 : effort >= 2 ? 2 : effort];
}
export function getMissionPoints(place: Experience): number {
  return getMissionGrade(place)?.points ?? 0;
}

/** Avance «visitados / total» de Inicio y Perfil. */
export function missionProgress(places: readonly Experience[], visitedIds: readonly string[]) {
  const missions = places.filter(place => place.isActive !== false && countsAsMission(place));
  const visited = new Set(visitedIds);
  return { visited: missions.filter(place => visited.has(place.experienceId)).length, total: missions.length };
}
