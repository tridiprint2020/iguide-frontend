import { Link } from "react-router-dom";
import type { SeasonNotice } from "../../data/seasonNotices";
import { tx } from "../../i18n";
import "./SeasonNotices.css";

export default function SeasonNotices({ notices }: { notices: SeasonNotice[] }) {
  return notices.map(n => <aside key={n.id} className="season-notice" role="note">
    <strong>{n.icon} {tx(n.title)}</strong>
    <p>{tx(n.body)}</p>
    {n.link && <Link to={n.link.path}>{tx(n.link.label)} →</Link>}
  </aside>);
}
