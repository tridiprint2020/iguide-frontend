import type { Interest } from "../interest";

export type FavoriteReaction =
  | "saved"
  | "recommended"
  | "loved"
  | "must_try";

export interface UserFavorite {
  experienceId: string;
  reaction: FavoriteReaction;
  reactions: FavoriteReaction[];
  createdAt: number;
  updatedAt: number;
}

export interface UserProfile {
  name: string;

  firstVisit: boolean;

  returnPointOnboardingComplete: boolean;

  travelMode:
    | "solo"
    | "couple"
    | "family"
    | "friends";

  interests: Interest[];

  level: number;

  experience: number;

  /** Nivel más alto alcanzado en el Localómetro. Solo sube. */
  localityTier?: number;

  visitedExperiences: string[];

  achievements: string[];

  favorites: UserFavorite[];
}
