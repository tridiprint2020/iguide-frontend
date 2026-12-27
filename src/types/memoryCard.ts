import type {
  Interest,
} from "./interest";

import type {
  TimelineItem,
} from "./tracking/tracking";

import type {
  JourneyStats,
} from "../engine/trackingEngine";

import type {
  ListingStatus,
  PlaceCategory,
} from "./experience/experience";

/**
 * Datos necesarios para construir, mostrar,
 * compartir y descargar una MemoryCard I·GUIDE.
 */
export interface MemoryCardData {
  /**
   * Permite guardar reacciones y favoritos
   * sobre la experiencia original.
   */
  experienceId?: string;

  title: string;
  placeCategory?: PlaceCategory;
  listingStatus?: ListingStatus;
  placeLabel: string;
  city: string;
  date: string;

  photo?: string;
  /** Otras fotos de la misma misión: salen en miniatura junto a la principal. */
  extraPhotos?: string[];
  note?: string;

  lat?: number;
  lng?: number;

  center?: [
    number,
    number,
  ];

  path?: Array<
    [
      number,
      number,
    ]
  >;

  waypoints?: TimelineItem[];

  primaryInterest?: Interest;

  stats: JourneyStats;

  mapBackground?: {
    center: [
      number,
      number,
    ];

    path: Array<
      [
        number,
        number,
      ]
    >;

    memories: TimelineItem[];
  };
}
