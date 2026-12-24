import type { LocalityTierId } from "../engine/localityIndexEngine";

/** Una medalla por nivel: las usan el marcador de Inicio y el camino del Perfil. */
export const localityMedals: Record<LocalityTierId, string> = {
  visitor: "🎒", curious: "🔎", explorer: "🧭", neighbor: "🏡", honorary: "💖",
};
