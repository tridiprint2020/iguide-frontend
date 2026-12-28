/**
 * Metas del Localómetro. Nadie las ajusta a mano: salen de los puntos que ofrece la región.
 * - Región pequeña: la meta es un porcentaje de lo que hay, así siempre se puede alcanzar.
 * - Región grande: la meta se detiene en un tope de esfuerzo. Con mil lugares cuesta lo mismo que con cien.
 */
export type LocalityTierId = "visitor" | "curious" | "explorer" | "neighbor" | "honorary";
type TierRule = { id: LocalityTierId; label: string; share: number; cap: number };
export const TIER_RULES: readonly TierRule[] = [
  { id: "visitor", label: "Visitante", share: 0, cap: 0 },
  { id: "curious", label: "Curioso", share: .03, cap: 200 },
  { id: "explorer", label: "Explorador", share: .09, cap: 600 },
  { id: "neighbor", label: "Vecino", share: .37, cap: 2500 },
  { id: "honorary", label: "Local de corazón", share: .66, cap: 4500 },
];
/** Parte de las dos metas más altas que debe venir de cada mundo: comer y salir, y cultura y naturaleza. */
export const VARIETY_SHARE = .15;
/** Nunca se exige más de esta parte de lo que la región ofrece en un mundo. */
const VARIETY_LIMIT = .6;

export type LocalityWorlds = { table: number; discovery: number };
export type LocalityGoal = { points: number; needs: LocalityWorlds };

export function localityGoals(offer: LocalityWorlds): LocalityGoal[] {
  const total = offer.table + offer.discovery;
  let previous = 0;
  return TIER_RULES.map((rule, index) => {
    if (!index) return { points: 0, needs: { table: 0, discovery: 0 } };
    // Con muy pocos lugares la meta nunca pasa de lo que hay.
    const points = previous = Math.min(total, Math.max(previous + 50, Math.min(rule.cap, Math.round(total * rule.share / 50) * 50)));
    // La variedad se pide solo en los dos niveles altos: Vecino y Local de corazón.
    const need = (available: number) => index < 3 ? 0 : Math.round(Math.min(points * VARIETY_SHARE, available * VARIETY_LIMIT));
    return { points, needs: { table: need(offer.table), discovery: need(offer.discovery) } };
  });
}

/** Lo que cuenta para una meta: lo de un mundo no puede tapar lo que falta en el otro. */
export function pointsToward(goal: LocalityGoal, earned: LocalityWorlds): number {
  const table = Math.min(earned.table, goal.points - goal.needs.discovery);
  const discovery = Math.min(earned.discovery, goal.points - goal.needs.table);
  return Math.min(goal.points, table + discovery);
}

/** Nivel con la escala fija anterior al 28/12/2026: quien ya lo ganó lo conserva. */
export function legacyTierIndex(xp: number): number {
  return [2500, 1500, 600, 200].reduce((found, minimum, i) => found || (xp >= minimum ? 4 - i : 0), 0);
}
export const isTierIndex = (value: unknown): value is number => Number.isInteger(value) && Number(value) >= 0 && Number(value) < TIER_RULES.length;
