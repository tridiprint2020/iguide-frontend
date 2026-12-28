import { isTierIndex, legacyTierIndex } from "../engine/localityTiers.ts";
import type {
  FavoriteReaction,
  UserFavorite,
  UserProfile,
} from "../types/user/user";

const STORAGE_KEY =
  "iguide_user_profile";

const FAVORITE_REACTIONS = new Set<FavoriteReaction>([
  "saved",
  "recommended",
  "loved",
  "must_try",
]);

function normalizeFavoriteReactions(
  favorite: UserFavorite
): FavoriteReaction[] {
  const storedReactions =
    Array.isArray(favorite.reactions)
      ? favorite.reactions
      : [favorite.reaction];

  const normalized = Array.from(
    new Set(
      storedReactions.filter(
        (reaction): reaction is FavoriteReaction =>
          FAVORITE_REACTIONS.has(reaction)
      )
    )
  );

  return normalized.length > 0
    ? normalized
    : ["saved"];
}

export function getFavoriteReactions(
  favorite: UserFavorite
): FavoriteReaction[] {
  return normalizeFavoriteReactions(favorite);
}

const defaultUser: UserProfile = {
  name: "Explorador",

  firstVisit: true,

  returnPointOnboardingComplete: false,

  travelMode: "couple",

  interests: [
    "photography",
    "adventure",
  ],

  level: 1,

  experience: 0,

  localityTier: 0,

  visitedExperiences: [],

  achievements: [],

  favorites: [],
};

function cloneDefaultUser(): UserProfile {
  return {
    ...defaultUser,

    interests: [
      ...defaultUser.interests,
    ],

    visitedExperiences: [],

    achievements: [],

    favorites: [],
  };
}

/**
 * Migra perfiles antiguos para que las nuevas
 * propiedades no rompan usuarios ya guardados.
 */
function normalizeUserProfile(
  rawProfile:
    | Partial<UserProfile>
    | null
    | undefined
): UserProfile {
  const fallback =
    cloneDefaultUser();

  if (!rawProfile) {
    return fallback;
  }

  return {
    ...fallback,
    ...rawProfile,

    // Perfiles anteriores a las metas automáticas: conservan el nivel que ya tenían.
    localityTier: isTierIndex(rawProfile.localityTier) ? rawProfile.localityTier
      : legacyTierIndex(Number(rawProfile.experience) || 0),

    /*
     * Los perfiles creados antes de este onboarding no deben recibir
     * retroactivamente una pregunta diseñada solo para usuarios nuevos.
     */
    returnPointOnboardingComplete:
      typeof rawProfile.returnPointOnboardingComplete === "boolean"
        ? rawProfile.returnPointOnboardingComplete
        : rawProfile.firstVisit === false,

    interests:
      Array.isArray(
        rawProfile.interests
      )
        ? rawProfile.interests
        : fallback.interests,

    visitedExperiences:
      Array.isArray(
        rawProfile.visitedExperiences
      )
        ? rawProfile.visitedExperiences
        : [],

    achievements:
      Array.isArray(
        rawProfile.achievements
      )
        ? rawProfile.achievements
        : [],

    favorites:
      Array.isArray(
        rawProfile.favorites
      )
        ? rawProfile.favorites.map(
            (favorite) => ({
              ...favorite,
              reactions:
                normalizeFavoriteReactions(
                  favorite
                ),
            })
          )
        : [],
  };
}

export function loadUserProfile():
  UserProfile {
  if (
    typeof window ===
    "undefined"
  ) {
    return cloneDefaultUser();
  }

  const storedData =
    localStorage.getItem(
      STORAGE_KEY
    );

  if (!storedData) {
    const initialProfile =
      cloneDefaultUser();

    saveUserProfile(
      initialProfile
    );

    return initialProfile;
  }

  try {
    const parsed =
      JSON.parse(
        storedData
      ) as Partial<UserProfile>;

    const normalized =
      normalizeUserProfile(
        parsed
      );

    /*
     * Persiste la migración sin emitir el evento de
     * actualización. loadUserProfile es una lectura y
     * disparar el evento aquí provocaría un ciclo cuando
     * los botones de favoritos vuelven a sincronizarse.
     */
    const normalizedData =
      JSON.stringify(normalized);

    if (normalizedData !== storedData) {
      localStorage.setItem(
        STORAGE_KEY,
        normalizedData
      );
    }

    return normalized;
  } catch (error) {
    console.error(
      "No se pudo leer el perfil I·GUIDE:",
      error
    );

    const fallback =
      cloneDefaultUser();

    saveUserProfile(
      fallback
    );

    return fallback;
  }
}

export function saveUserProfile(
  profile: UserProfile
): void {
  if (
    typeof window ===
    "undefined"
  ) {
    return;
  }

  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify(profile)
  );

  /*
   * Permite que otros componentes sincronicen
   * su interfaz al cambiar favoritos o XP.
   */
  window.dispatchEvent(
    new CustomEvent(
      "iguide-user-updated",
      {
        detail: profile,
      }
    )
  );
}

export function completeExpedition(
  experienceId: string,
  xpReward: number = 100
): UserProfile {
  const profile =
    loadUserProfile();

  if (
    !profile.visitedExperiences.includes(
      experienceId
    )
  ) {
    profile.visitedExperiences = [
      ...profile.visitedExperiences,
      experienceId,
    ];

    profile.experience +=
      xpReward;

    const nextLevel =
      Math.floor(
        profile.experience / 300
      ) + 1;

    if (
      nextLevel >
      profile.level
    ) {
      profile.level =
        nextLevel;

      const achievementId =
        `level_${nextLevel}`;

      if (
        !profile.achievements.includes(
          achievementId
        )
      ) {
        profile.achievements = [
          ...profile.achievements,
          achievementId,
        ];
      }
    }

    saveUserProfile(
      profile
    );
  }

  return profile;
}

export function getFavorite(
  experienceId: string
): UserFavorite | null {
  const profile =
    loadUserProfile();

  return (
    profile.favorites.find(
      (favorite) =>
        favorite.experienceId ===
        experienceId
    ) ?? null
  );
}

export function isFavorite(
  experienceId: string
): boolean {
  return Boolean(
    getFavorite(
      experienceId
    )
  );
}

/**
 * Primer toque:
 * guarda el lugar.
 *
 * Segundo toque:
 * lo retira de favoritos.
 */
export function toggleFavorite(
  experienceId: string
): UserProfile {
  const profile =
    loadUserProfile();

  const existing =
    profile.favorites.find(
      (favorite) =>
        favorite.experienceId ===
        experienceId
    );

  if (existing) {
    profile.favorites =
      profile.favorites.filter(
        (favorite) =>
          favorite.experienceId !==
          experienceId
      );
  } else {
    const now =
      Date.now();

    profile.favorites = [
      ...profile.favorites,
      {
        experienceId,
        reaction: "saved",
        reactions: ["saved"],
        createdAt: now,
        updatedAt: now,
      },
    ];
  }

  saveUserProfile(
    profile
  );

  return profile;
}

/**
 * Agrega una valoración positiva sin borrar las anteriores.
 * Si aún no estaba guardado, lo crea.
 */
export function setFavoriteReaction(
  experienceId: string,
  reaction: FavoriteReaction
): UserProfile {
  return updateFavoriteReaction(experienceId, reaction, "add");
}

/** Segundo toque: quita solo esa valoración, nunca el lugar guardado. */
export function toggleFavoriteReaction(
  experienceId: string,
  reaction: Exclude<FavoriteReaction, "saved">
): UserProfile {
  return updateFavoriteReaction(experienceId, reaction, "toggle");
}

function updateFavoriteReaction(
  experienceId: string,
  reaction: FavoriteReaction,
  mode: "add" | "toggle"
): UserProfile {
  const profile =
    loadUserProfile();

  const now =
    Date.now();

  const existing =
    profile.favorites.find(
      (favorite) =>
        favorite.experienceId ===
        experienceId
    );

  if (existing) {
    const current = getFavoriteReactions(existing);
    const removing = mode === "toggle" && current.includes(reaction);
    const reactions: FavoriteReaction[] = current.filter(
      (item) => item !== "saved" && !(removing && item === reaction)
    );
    if (!removing && !reactions.includes(reaction)) {
      reactions.push(reaction);
    }
    if (reactions.length === 0) reactions.push("saved");

    // Mantener el campo singular de los perfiles anteriores en sincronía.
    let primary = reaction;
    if (removing) {
      primary = reactions.includes(existing.reaction)
        ? existing.reaction
        : reactions[reactions.length - 1];
    }

    profile.favorites =
      profile.favorites.map(
        (favorite) =>
          favorite.experienceId ===
          experienceId
            ? {
                ...favorite,
                reaction: primary,
                reactions,
                updatedAt: now,
              }
            : favorite
      );
  } else {
    profile.favorites = [
      ...profile.favorites,
      {
        experienceId,
        reaction,
        reactions: [reaction],
        createdAt: now,
        updatedAt: now,
      },
    ];
  }

  saveUserProfile(
    profile
  );

  return profile;
}

export function removeFavorite(
  experienceId: string
): UserProfile {
  const profile =
    loadUserProfile();

  profile.favorites =
    profile.favorites.filter(
      (favorite) =>
        favorite.experienceId !==
        experienceId
    );

  saveUserProfile(
    profile
  );

  return profile;
}

export function resetUserProfile():
  UserProfile {
  const profile =
    cloneDefaultUser();

  saveUserProfile(
    profile
  );

  return profile;
}

/** Guarda el nivel alcanzado; nunca guarda uno menor. */
export function rememberLocalityTier(tierIndex: number): void {
  const profile = loadUserProfile();
  if (isTierIndex(tierIndex) && tierIndex > (profile.localityTier ?? 0)) saveUserProfile({ ...profile, localityTier: tierIndex });
}
