import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Check, Share2, Trash2, UserPlus } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import qrcode from "qrcode-generator";
import { localityMedals } from "../data/localityMedals";
import { loadUserProfile, saveUserProfile } from "../data/user";
import { addFriend, friendUrl, loadFriends, myFriendId, readFriendHash, removeFriend, type Friend } from "../engine/friends";
import { getLocalityProgress, tierAt } from "../engine/localityIndexEngine";
import { legacyTierIndex } from "../engine/localityTiers";
import { getAppLanguage, tx } from "../i18n";
import "./FriendsPage.css";

function QrImage({ text, label }: { text: string; label: string }) {
  const { path, size } = useMemo(() => {
    const code = qrcode(0, "M");
    code.addData(text); code.make();
    const count = code.getModuleCount();
    let d = "";
    for (let y = 0; y < count; y++) for (let x = 0; x < count; x++) if (code.isDark(y, x)) d += `M${x + 4} ${y + 4}h1v1h-1z`;
    return { path: d, size: count + 8 };
  }, [text]);
  return <svg className="friends-qr" viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label} shapeRendering="crispEdges">
    <rect width={size} height={size} fill="#fff" /><path d={path} fill="#0a0a14" />
  </svg>;
}

/** Un solo QR: abre la app a quien no la tiene y suma como amigo a quien ya la usa. */
export default function FriendsPage() {
  const { hash } = useLocation();
  const navigate = useNavigate();
  const [profile, setProfile] = useState(loadUserProfile);
  const [draft, setDraft] = useState("");
  const [myId] = useState(myFriendId);
  const [friends, setFriends] = useState(loadFriends);
  const [added, setAdded] = useState("");
  const [feedback, setFeedback] = useState("");
  const scanned = useMemo(() => readFriendHash(hash), [hash]);
  const incoming = scanned && scanned.id !== myId ? scanned : null;
  const name = profile.name?.trim() || tx("Explorador");
  const myTier = getLocalityProgress(profile).tierIndex;
  const link = friendUrl(window.location.origin, myId, name, profile.experience, myTier);
  const day = new Intl.DateTimeFormat(getAppLanguage() === "en" ? "en-US" : "es-PE", { day: "numeric", month: "short" });

  // Quien entra por un QR todavía se llama «Explorador»: su nombre es lo que verán sus amigos.
  const unnamed = !profile.name?.trim() || profile.name.trim() === "Explorador";

  useEffect(() => { document.title = `${tx("Mi QR")} · I·GUIDE`; window.scrollTo(0, 0); }, []);

  function saveName() {
    const next = { ...loadUserProfile(), name: draft.trim().slice(0, 24) };
    if (!next.name) return;
    saveUserProfile(next); setProfile(next);
  }

  function accept(friend: Friend) {
    if (!addFriend(friend)) return setFeedback(tx("No se pudo guardar en este celular."));
    setFriends(loadFriends()); setAdded(friend.name); setFeedback("");
    navigate("/amigos", { replace: true });
  }
  async function share() {
    const text = tx("Explora el Valle del Mantaro conmigo en I·GUIDE. Entra aquí y seamos amigos:");
    try {
      if (navigator.share) await navigator.share({ title: "I·GUIDE", text, url: link });
      else { await navigator.clipboard.writeText(`${text} ${link}`); setFeedback(tx("Enlace copiado.")); }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) setFeedback(tx("No se pudo compartir. Muestra el QR."));
    }
  }

  // Tú y tus amigos en el mismo Localómetro.
  const board = [{ id: myId, name, xp: profile.experience, tier: myTier, seenAt: 0 }, ...friends].sort((a, b) => b.xp - a.xp);
  const tierOf = (person: { xp: number; tier?: number }) => tierAt(person.tier ?? legacyTierIndex(person.xp));
  const medal = (person: { xp: number; tier?: number }) => localityMedals[tierOf(person).id];

  return (
    <main className="friends">
      <nav className="friends-top"><Link to="/perfil"><ArrowLeft size={18} aria-hidden="true" />{tx("Perfil")}</Link></nav>
      {incoming && <section className="friends-hello">
        <span className="friends-medal" aria-hidden="true">{medal(incoming)}</span>
        <h1>{tx("{{name}} te invita a I·GUIDE", { name: incoming.name })}</h1>
        <p>{tx("Su Localómetro marca {{tier}}. ¿Y el tuyo?", { tier: tx(tierOf(incoming).label) })}</p>
        <button type="button" className="friends-main" onClick={() => accept(incoming)}><UserPlus size={20} aria-hidden="true" />{tx("Agregar a {{name}}", { name: incoming.name })}</button>
        <Link to="/" className="friends-second">{tx("Entrar a explorar")}</Link>
      </section>}

      {!incoming && <section className="friends-card">
        <h1>{added ? tx("¡Listo! Ahora que {{name}} escanee el tuyo", { name: added }) : tx("Mi QR")}</h1>
        {added && <p className="friends-ok" role="status"><Check size={18} aria-hidden="true" />{tx("{{name}} ya está entre tus amigos.", { name: added })}</p>}
        {unnamed && <form className="friends-who" onSubmit={event => { event.preventDefault(); saveName(); }}>
          <label>{tx("¿Cómo te llamas?")}<input value={draft} maxLength={24} autoComplete="given-name" onChange={event => setDraft(event.target.value)} /></label>
          <button type="submit" disabled={!draft.trim()}>{tx("Guardar")}</button>
        </form>}
        <QrImage text={link} label={tx("QR de {{name}} para entrar a I·GUIDE", { name })} />
        <strong className="friends-name"><span aria-hidden="true">{localityMedals[tierAt(myTier).id]}</span> {name} · {tx(tierAt(myTier).label)}</strong>
        <p>{tx("Que lo escaneen con la cámara del celular: entran a la app y se hacen amigos.")}</p>
        <button type="button" className="friends-main" onClick={() => void share()}><Share2 size={19} aria-hidden="true" />{tx("Enviar mi enlace")}</button>
        {added && <Link to="/" className="friends-second">{tx("Entrar a explorar")}</Link>}
      </section>}
      {feedback && <p className="friends-feedback" role="status">{feedback}</p>}

      {friends.length > 0 && <section className="friends-list">
        <h2>{tx("Entre amigos")}</h2>
        <ol>{board.map(person => <li key={person.id} aria-current={person.id === myId || undefined}>
          <span className="friends-medal" aria-hidden="true">{medal(person)}</span>
          <span><b>{person.id === myId ? tx("Tú") : person.name}</b>
            <small>{tx(tierOf(person).label)} · {person.xp} XP{person.id !== myId && ` · ${day.format(person.seenAt)}`}</small></span>
          {person.id !== myId && <button type="button" aria-label={tx("Quitar a {{name}}", { name: person.name })}
            onClick={() => { removeFriend(person.id); setFriends(loadFriends()); }}><Trash2 size={18} aria-hidden="true" /></button>}
        </li>)}</ol>
        <p>{tx("Para actualizar el nivel de un amigo, vuelve a escanear su QR.")}</p>
      </section>}
      <p className="friends-privacy">{tx("El QR muestra solo tu nombre y tu nivel. Tu lista de amigos se queda en este celular.")}</p>
    </main>
  );
}
