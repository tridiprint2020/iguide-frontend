import { MessageCircle } from "lucide-react";
import { currentOffer, whatsappLink } from "../../engine/clientPerks";
import { getAppLanguage, tx } from "../../i18n";
import type { Experience } from "../../types/experience";
import "./ClientExtras.css";

/** Extras de la ficha de un cliente. Sin datos del local no se muestra nada. */
export default function ClientExtras({ place }: { place: Experience }) {
  const chat = whatsappLink(place, tx("Hola, vi {{place}} en I·GUIDE y quisiera más información.", { place: place.title }));
  const offer = currentOffer(place);
  const until = offer && new Date(offer.until + "T12:00:00-05:00").toLocaleDateString(getAppLanguage() === "en" ? "en-US" : "es-PE",
    { timeZone: "America/Lima", day: "numeric", month: "long" });
  return <>
    {offer && <section className="client-offer">
      <small>{offer.kind === "menu" ? tx("Carta del mes") : tx("Promoción del mes")}</small>
      <strong>{offer.title}</strong>
      {offer.detail && <p>{offer.detail}</p>}
      <p className="client-offer__until">{tx("Válido hasta el {{date}}", { date: until ?? "" })}</p>
      {offer.link?.startsWith("https://") && <a href={offer.link} target="_blank" rel="noopener noreferrer">{tx("Ver la carta")} →</a>}
    </section>}
    {chat && <a className="client-whatsapp" href={chat} target="_blank" rel="noopener noreferrer">
      <MessageCircle size={20} aria-hidden="true" />{tx("Escribir por WhatsApp")}
    </a>}
  </>;
}
