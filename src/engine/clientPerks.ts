import type { BaseExperience, MonthlyOffer } from "../types/experience";

type Place = Pick<BaseExperience, "listingStatus" | "title"> & { whatsapp?: string };

/**
 * Lo que recibe un cliente en su ficha. Los aliados del piloto lo prueban gratis.
 * Hospes nunca lee este archivo: pagar da visibilidad, no una recomendación.
 */
export const hasClientPerks = (place: Pick<BaseExperience, "listingStatus">) =>
  place.listingStatus === "sponsored" || place.listingStatus === "pilot_partner";

/** Abre el chat del local con un saludo que menciona I·GUIDE, para que sepa de dónde llegó. */
export function whatsappLink(place: Place, greeting: string): string | null {
  if (!hasClientPerks(place) || !/^[1-9]\d{7,14}$/.test(place.whatsapp ?? "")) return null;
  return `https://wa.me/${place.whatsapp}?text=${encodeURIComponent(greeting)}`;
}

export const MAX_CLIENT_PHOTOS = 5;

/** Fotos extra después de la portada: hasta 5 en total para clientes, solo la portada para los demás. */
export function extraPhotos(place: Pick<BaseExperience, "listingStatus"> & { coverImage?: string; gallery?: string[] }): string[] {
  if (!hasClientPerks(place) || !place.coverImage) return [];
  return [...new Set(place.gallery ?? [])].filter(src => src && src !== place.coverImage).slice(0, MAX_CLIENT_PHOTOS - 1);
}

/** La carta o promoción vigente. Vencida o con la fecha mal escrita, no se muestra. */
export function currentOffer(place: Pick<BaseExperience, "listingStatus" | "monthlyOffer">, now = new Date()): MonthlyOffer | null {
  const offer = place.monthlyOffer;
  if (!offer || !hasClientPerks(place) || !/^\d{4}-\d{2}-\d{2}$/.test(offer.until)) return null;
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Lima", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  return today <= offer.until ? offer : null;
}
