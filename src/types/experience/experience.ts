import type { Difficulty } from "../difficulty";
import type { Interest } from "../interest"; // 🏛️ Importación del tipo base de intereses de la aplicación

export type ExperienceType =

  | "expedition" | "restaurant" | "cafe" | "bar" | "nightclub"
  | "hotel" | "museum" | "festival" | "craft" | "event"
  | "food_route";

export type PlaceCategory =
  | ExperienceType
  | "icecream_shop"
  | "gallery_cafe"
  | "art_experience";

export type ListingStatus =
  | "editorial"
  | "pilot_partner"
  | "sponsored"
  | "access_point";

export type VenueSubtype =

  | "icecream" | "snack" | "fastfood" | "buffet" | "pub"
  | "karaoke" | "peña" | "roofbar" | "cocktail" | "craftbeer" | "pizza";

export type ExperienceEnvironment =
  | "indoor"
  | "outdoor"
  | "mixed";

export type WeatherSensitivity =
  | "low"
  | "medium"
  | "high";

export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export type PaymentMethod =
  | "cash"
  | "yape"
  | "card";

export type MealServiceSlot =
  | "breakfast"
  | "lunch"
  | "snack"
  | "dinner";

export interface WeeklyOpeningPeriod {
  days: Weekday[];
  opensAt: string;
  closesAt: string;
}

export interface WeeklyOpeningSchedule extends WeeklyOpeningPeriod {
  /** Turnos de otros días de la semana con un horario distinto. */
  additionalPeriods?: WeeklyOpeningPeriod[];
  closedOnHolidays?: boolean;
  closesWhenSoldOut?: boolean;
}

export interface OperationalVerification {
  /** Fecha ISO completa o parcial según la precisión declarada. */
  verifiedAt: string;
  precision: "day" | "month" | "year";
  evidenceSource: string;
}

export type AnnualDateBoundary =
  | { month: number; day: number }
  | { month: number; endOfMonth: true };

export type FestivalTiming =
  | {
      kind: "fixed";
      opensAt: string;
      closesAt: string;
    }
  | { kind: "all-day" }
  | { kind: "variable"; note: string };

export interface AnnualFestivalSchedule {
  recursAnnually: true;
  start: AnnualDateBoundary;
  end: AnnualDateBoundary;
  timing: FestivalTiming;
  locationScope:
    | "fixed"
    | "route"
    | "citywide"
    | "route-and-citywide";
  locationDescription: string;
  rainPolicy:
    | "continues"
    | "changes"
    | "cancels"
    | "unconfirmed";
}

export interface AffinityScores {
  firstTimeVisitor: number;
  family: number;
  couples: number;
  backpacker: number;
  photography: number;
  gastronomy: number;
  adventure: number;
  nightlife: number;
}

// 🏛️ Base primigenia de datos integrada aquí para eliminar la importación circular
/** Carta o promoción del mes de un cliente. Se retira sola al terminar «until». */
export interface MonthlyOffer {
  kind: "menu" | "promo";
  title: string;
  detail?: string;
  /** Último día en que vale, AAAA-MM-DD (hora de Perú). */
  until: string;
  /** Enlace https a la carta, si el local tiene una. */
  link?: string;
}

export interface BaseExperience {
  experienceId: string;
  slug: string;
  title: string;
  city: string;
  address?: string;
  image: string;
  description: string;
  latitude: number;
  longitude: number;
  link?: string;
  programLinks?: { platform: "Facebook" | "Instagram"; url: string }[];
  tags: string[];
  rating?: number;
  certificationRadiusMeters?: number;
  arrivalLatitude?: number;
  arrivalLongitude?: number;
  manualCertificationRadiusMeters?: number;
  environment?: ExperienceEnvironment;
  weatherSensitivity?: WeatherSensitivity;
  avoidWhenWet?: boolean;
  terrain?: "urban" | "paved" | "trail" | "clay" | "mountain";

  /**
   * La categoría del lugar y su relación comercial son datos
   * independientes. Si placeCategory no está definido, la UI usa type.
   */
  placeCategory?: PlaceCategory;
  listingStatus?: ListingStatus;
  /** WhatsApp del local, solo cifras con código de país (51…). Se muestra a clientes y aliados. */
  whatsapp?: string;
  monthlyOffer?: MonthlyOffer;
  operationalVerification?: OperationalVerification;
  
  // 🚀 EVOLUCIÓN ARQUITECTÓNICA: Cualquier experiencia puede responder a múltiples perfiles o intereses
  interests?: Interest[]; 
}

// 🏛️ Contrato de publicación extendido exigido por los datasets
export interface PublishableExperience extends BaseExperience {
  coverImage: string;
  /** Encuadre de la foto incorporada, solo para la vista de detalle. */
  coverAspectRatio?: "16 / 9";
  /** Crédito obligatorio de una portada con licencia libre (Creative Commons). */
  coverCredit?: { author: string; sourceUrl: string; license: string; licenseUrl: string; cropped: boolean };
  gallery?: string[];
  isActive: boolean;
  lastUpdated?: string;
  /** Recomendación del Fundador: Hospes lo propone aunque quede lejos. */
  founderPick?: boolean;
  estimatedVisitMinutes?: number; 
}

// =======================================================================
// 🔮 SUBTIPOS DEL CATÁLOGO EXTENDIENDO DE PUBLISHABLEEXPERIENCE
// =======================================================================

export interface ExpeditionExperience extends PublishableExperience {
  type: "expedition";
  advancePlanning?: {
    minimumDaysAhead: number;
    departureFrom: string;
    departureUntil: string;
    evidenceSource: string;
  };
  distance: string;
  driveTime: string;
  walkTime: string;
  duration: string;
  difficulty: Difficulty;
  price: string;
  hospes: string;
  certificationRadiusMeters: number;
  affinity: AffinityScores; // Mantenido intacto para preservar compatibilidad legacy
}

export interface HuariqueProfile {
  /** Solo una ficha contrastada puede exponerse públicamente como huarique. */
  verified: true;
  reason: string;
  signatureDish?: string;
  hospesTip?: string;
  verifiedAt: string;
  evidenceSource: string;
}

// Un solo grupo para restaurante/café/bar/nightclub, con subtype para el matiz
export interface VenueExperience extends PublishableExperience {
  type: "restaurant" | "cafe" | "bar" | "nightclub";
  subtype?: VenueSubtype;
  cuisine?: string;
  priceRange?: "budget" | "mid" | "premium";
  openingHours?: string;
  admissionFee?: number;
  /** El local cobra entrada, aunque el importe todavía pueda variar. */
  admissionRequired?: boolean;
  hasDelivery?: boolean;
  menuHighlights?: string[];
  averagePricePen?: number;
  hospesTip?: string;
  weeklySchedule?: WeeklyOpeningSchedule;
  mealSlots?: MealServiceSlot[];
  paymentMethods?: PaymentMethod[];
  reservationRequired?: boolean;
  /** Huarique es una cualidad editorial del local, no un nuevo tipo. */
  huarique?: HuariqueProfile;
}

export interface FoodRouteExperience extends PublishableExperience {
  type: "food_route";
  vendorModel: "collective";
  priceFromPen: number;
  weeklySchedule: WeeklyOpeningSchedule;
  mealSlots: MealServiceSlot[];
  paymentMethods?: PaymentMethod[];
  menuHighlights?: string[];
  huarique: HuariqueProfile;
}

export interface HotelExperience extends PublishableExperience {
  type: "hotel";
  priceRange?: "budget" | "mid" | "premium";
  checkIn?: string;
  checkOut?: string;
  /**
   * Clasificación hotelera confirmada mediante una fuente oficial.
   * Su ausencia significa que la interfaz no debe mostrar estrellas.
   */
  officialStars?: 1 | 2 | 3 | 4 | 5;
  /**
   * Campo heredado de los hoteles demo. No acredita una clasificación
   * oficial y no debe utilizarse en la presentación pública.
   */
  stars?: number;
  amenities?: string[];
  roomTypes?: string[];
}

export interface MuseumExperience extends PublishableExperience {
  type: "museum";
  /** Ausente cuando la tarifa no está confirmada; cero significa gratuita. */
  admissionFee?: number;
  openingHours: string;   
  /** Turnos por día; manda sobre openingHours cuando existe. */
  weeklySchedule?: WeeklyOpeningSchedule;
  guidedTours: boolean;   
  exhibitions: string[];  
}

export interface FestivalExperience extends PublishableExperience {
  type: "festival";
  category: "religious" | "cultural" | "music";
  date: string; 
  organizer: string;
  ticketUrl?: string;
  admissionFee: number;   
  annualSchedule?: AnnualFestivalSchedule;
}

export interface EventExperience extends PublishableExperience {
  type: "event";
  category: "religious" | "cultural" | "music";
  date: string; 
  organizer: string;
  ticketUrl?: string;
  admissionFee: number;   
  annualSchedule?: AnnualFestivalSchedule;
}

export interface CraftExperience extends PublishableExperience {
  type: "craft";
  specialty: string;
  openingHours: string;
}

// =======================================================================
// 🤖 HELPERS Y UNIÓN GLOBAL DISCRIMINADA
// =======================================================================

export type Experience =
  | ExpeditionExperience
  | VenueExperience
  | HotelExperience
  | MuseumExperience
  | FestivalExperience
  | CraftExperience
  | EventExperience
  | FoodRouteExperience;

export function isExpedition(
  experience: Experience
): experience is ExpeditionExperience {
  return experience.type === "expedition";
}
