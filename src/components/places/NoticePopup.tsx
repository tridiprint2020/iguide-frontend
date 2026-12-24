import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { X } from "lucide-react";
import { closeNotice, noticeKey, pendingNotices } from "../../data/seasonNotices";
import { tx } from "../../i18n";
import "./SeasonNotices.css";

/** Aviso flotante al abrir la app. Al cerrarlo no vuelve hasta mañana. */
export default function NoticePopup() {
  const [notices, setNotices] = useState(() => pendingNotices());
  const [closed, setClosed] = useState<string[]>([]);
  // En el celular la app suele quedar abierta: al volver a ella se revisa si hay algo nuevo.
  useEffect(() => {
    const check = () => {
      if (document.visibilityState !== "visible") return;
      setNotices(pendingNotices());
    };
    document.addEventListener("visibilitychange", check);
    return () => document.removeEventListener("visibilitychange", check);
  }, []);
  const today = new Date().toDateString();
  const notice = notices.find(n => !closed.includes(today + noticeKey(n)));
  if (!notice) return null;
  const close = () => { closeNotice(notice); setClosed(keys => [...keys, today + noticeKey(notice)]); };
  return <aside key={noticeKey(notice)} className="notice-popup" role="status">
    <button type="button" onClick={close} aria-label={tx("Cerrar aviso")}><X size={22} aria-hidden="true" /></button>
    <strong>{notice.icon} {tx(notice.title)}</strong>
    <p>{tx(notice.body)}</p>
    {notice.link && <Link to={notice.link.path} onClick={close}>{tx(notice.link.label)} →</Link>}
  </aside>;
}
