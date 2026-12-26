import type { BaseExperience } from "../types/experience";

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
