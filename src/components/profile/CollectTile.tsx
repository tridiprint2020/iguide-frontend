import type { CSSProperties } from "react";
import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { tx } from "../../i18n";
import "./CollectTile.css";

const FACES: Record<string, string> = {
  atoq: "🦊", picaflor: "🐦", condor: "🦅", taruka: "🦌", "mate-burilado": "🏺", "telar-wanka": "🧶",
};

/** Entrada a los coleccionables, hermana del marcador de XP: se ven todos, y se encienden al ganarlos. */
export default function CollectTile({ items }: { items: { id: string; collected: boolean }[] }) {
  const won = items.filter(item => item.collected).length;
  const invite = won === 0 ? tx("¡Sal a buscarlos!") : won === items.length ? tx("¡Los tienes todos!")
    : items.length - won === 1 ? tx("¡Te falta 1!") : tx("¡Te faltan {{n}}!", { n: items.length - won });
  return <Link to="/guardianes" className="collect-tile" aria-label={`${tx("Coleccionables")}: ${won}/${items.length}. ${invite}`}>
    <span className="collect-tile__medal" aria-hidden="true" style={{ "--ring": `${items.length ? won / items.length * 100 : 0}%` } as CSSProperties}>
      <span>🦊</span>
    </span>
    <span className="collect-tile__text" aria-hidden="true">
      <span className="collect-tile__title"><b>{tx("Coleccionables")}</b><strong>{won}/{items.length}</strong></span>
      <small>{invite}</small>
      <span className="collect-tile__row">
        {items.map(item => <i key={item.id} className={item.collected ? "is-won" : undefined}>{FACES[item.id] ?? "⭐"}</i>)}
      </span>
    </span>
    <ChevronRight size={24} aria-hidden="true" />
  </Link>;
}
