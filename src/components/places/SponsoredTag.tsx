import { tx } from "../../i18n";
import type { Experience } from "../../types/experience";
import "./ClientExtras.css";

/** Quien paga se identifica siempre, con la misma palabra, en listas y ficha. */
export default function SponsoredTag({ place }: { place: Pick<Experience, "listingStatus"> }) {
  return place.listingStatus === "sponsored" ? <small className="sponsored-tag">{tx("Patrocinado")}</small> : null;
}
