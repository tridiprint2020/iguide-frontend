import { MessageCircle } from "lucide-react";
import { whatsappLink } from "../../engine/clientPerks";
import { tx } from "../../i18n";
import type { Experience } from "../../types/experience";
import "./ClientExtras.css";

/** Extras de la ficha de un cliente. Sin datos del local no se muestra nada. */
export default function ClientExtras({ place }: { place: Experience }) {
  const chat = whatsappLink(place, tx("Hola, vi {{place}} en I·GUIDE y quisiera más información.", { place: place.title }));
  return <>
    {chat && <a className="client-whatsapp" href={chat} target="_blank" rel="noopener noreferrer">
      <MessageCircle size={20} aria-hidden="true" />{tx("Escribir por WhatsApp")}
    </a>}
  </>;
}
