import { useEffect, useRef, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { pilotConfigured } from "../engine/pilotApi";
import { REVIEW_PAGE_SIZE, travelerReviews as api, type PublicReview, type ReviewSummary } from "../engine/travelerReviews";
import "./PlaceReviews.css";

const reviewsEnabled = pilotConfigured && import.meta.env?.VITE_PLACE_REVIEWS_ENABLED === "true";

export function PlaceReviews({ place }: { place: string }) {
  const { i18n } = useTranslation();
  const en = i18n.resolvedLanguage?.startsWith("en");
  const t = (es: string, english: string) => en ? english : es;
  const locale = en ? "en" : "es-PE";
  const [totals, setTotals] = useState<ReviewSummary[] | null>(null);
  const [rows, setRows] = useState<PublicReview[]>([]);
  const [loadError, setLoadError] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [more, setMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const offset = useRef(0);
  const feedEpoch = useRef(0);
  const mounted = useRef(true);
  const [editor, setEditor] = useState<"closed" | "login" | "loading" | "edit">("closed");
  const [stars, setStars] = useState(0);
  const [visited, setVisited] = useState<boolean | null>(null);
  const [alias, setAlias] = useState("");
  const [body, setBody] = useState("");
  const [version, setVersion] = useState<string | null>(null);
  const [hidden, setHidden] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const writing = useRef(false);

  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => {
    if (!reviewsEnabled) return;
    const controller = new AbortController();
    const epoch = ++feedEpoch.current;
    Promise.all([api.totals(place, controller.signal), api.list(place, 0, controller.signal)])
      .then(([summary, entries]) => {
        if (!controller.signal.aborted && epoch === feedEpoch.current) {
          setTotals(summary); setRows(entries); setMore(entries.length === REVIEW_PAGE_SIZE);
          offset.current = entries.length; setLoadError(false); setLoadingMore(false);
        }
      }).catch(() => { if (!controller.signal.aborted) { setLoadError(true); setLoadingMore(false); } });
    return () => controller.abort();
  }, [place, refresh]);

  if (!reviewsEnabled) return null;
  const refreshFeed = () => setRefresh(previous => previous + 1);
  async function nextPage() {
    const current = feedEpoch.current;
    setLoadingMore(true);
    try {
      const next = await api.list(place, offset.current);
      if (!mounted.current || current !== feedEpoch.current) return;
      setRows(previous => [...previous, ...next.filter(item => !previous.some(row => row.id === item.id))]);
      offset.current += next.length; setMore(next.length === REVIEW_PAGE_SIZE); setLoadError(false);
    } catch { if (mounted.current && current === feedEpoch.current) setLoadError(true); }
    finally { if (mounted.current && current === feedEpoch.current) setLoadingMore(false); }
  }
  async function loadOwn(keepDraft = false) {
    if (!api.signedIn()) { setEditor("edit"); return; }
    setEditor("loading");
    const row = await api.mine(place);
    if (!mounted.current) return;
    if (!keepDraft) {
      setStars(row?.stars ?? 0); setVisited(row?.visited ?? null); setAlias(row?.alias ?? ""); setBody(row?.body ?? "");
    } else {
      setMessage(row ? t("Ya tienes una opinión. Guarda los cambios si quieres reemplazarla con este borrador.", "You already have a review. Save changes to replace it with this draft.") : t("Ya puedes publicar tu opinión.", "You can now publish your review."));
    }
    setVersion(row?.updated_at ?? null); setHidden(row?.hidden ?? false); setEditor("edit");
  }
  async function act(operation: () => Promise<void>) {
    if (writing.current) return;
    writing.current = true; setBusy(true); setMessage("");
    try { await operation(); }
    catch (error) {
      if (!mounted.current) return;
      const code = error instanceof Error ? error.message : "";
      if (!api.signedIn()) setEditor("login");
      setMessage(code === "conflict" ? t("Tu opinión cambió en otro dispositivo. Vuelve a abrir Mi opinión para leer la última versión.", "Your review changed on another device. Reopen My review to see the latest version.")
        : code === "login" || code === "session" ? t("Revisa el correo y la contraseña de tu cuenta del piloto.", "Check your pilot account email and password.")
        : t("No pudimos confirmar la operación. Revisa tu conexión e inténtalo de nuevo.", "We could not confirm the result. Check your connection and try again."));
    } finally { writing.current = false; if (mounted.current) setBusy(false); }
  }
  function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    void act(async () => {
      await api.signIn(String(values.get("email") ?? ""), String(values.get("password") ?? ""));
      form.reset(); if (mounted.current) await loadOwn(stars > 0 && visited !== null);
    });
  }
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (visited === null || !stars) return;
    if (!api.signedIn()) { setMessage(""); setEditor("login"); return; }
    const draft = { stars, visited, alias, body };
    void act(async () => {
      const updated = await api.save(place, draft, version);
      if (!mounted.current) return;
      setVersion(updated); setMessage(t("Opinión guardada.", "Review saved.")); refreshFeed();
    });
  }
  function withdraw() {
    if (!version || !window.confirm(t("¿Retirar tu calificación y tu reseña?", "Remove your rating and review?"))) return;
    void act(async () => {
      await api.remove(place, version);
      if (!mounted.current) return;
      await loadOwn(); refreshFeed(); setMessage(t("Opinión retirada.", "Review removed."));
    });
  }
  return <section className="place-reviews" aria-label={t("Opiniones de viajeros", "Traveler reviews")}>
    <header><h2>{t("Opiniones de viajeros", "Traveler reviews")}</h2>
      <button type="button" className="review-action" disabled={busy} onClick={() => void act(() => loadOwn())}>{t("Mi opinión", "My review")}</button></header>
    {loadError && <p role="status">{t("No se pudieron cargar las opiniones.", "Reviews could not be loaded.")} <button type="button" onClick={refreshFeed}>{t("Reintentar", "Retry")}</button></p>}
    {totals === null && !loadError && <p aria-live="polite">{t("Consultando opiniones…", "Loading reviews…")}</p>}
    {totals && (totals.length === 0 ? <p>{t("Este lugar aún no tiene calificaciones.", "This place has no ratings yet.")}</p> :
      <div className="review-scores">{[true,false].map(v => {
        const score = totals.find(item => item.visited === v);
        return <div key={String(v)}><strong>{v ? t("Quienes ya fueron","People who visited") : t("Interés antes de ir","Interest before visiting")}</strong>
          <span>{score ? Number(score.average).toLocaleString(locale, {minimumFractionDigits:1, maximumFractionDigits:1}) + "/5 · " + score.votes + (Number(score.votes) === 1 ? t(" voto"," vote") : t(" votos"," votes")) : t("Sin votos","No votes")}</span></div>;
      })}</div>)}
    {editor === "login" && <form onSubmit={login}><p>{t("Entra con tu cuenta del piloto para publicar.", "Sign in with your pilot account to publish.")}</p>
      <label>{t("Correo","Email")}<input type="email" name="email" autoComplete="username" required /></label>
      <label>{t("Contraseña","Password")}<input type="password" name="password" autoComplete="current-password" required /></label>
      <button disabled={busy}>{t("Entrar","Sign in")}</button></form>}
    {editor === "loading" && busy && <p>{t("Cargando tu opinión…","Loading your review…")}</p>}
    {editor === "edit" && <form onSubmit={save}><fieldset disabled={busy}><legend>{t("¿Ya visitaste este lugar?", "Have you visited this place?")}</legend>
      <div className="review-choice">{[true,false].map(v => <label key={String(v)}><input type="radio" name="visited" required checked={visited === v} onChange={() => setVisited(v)} />{v ? t("Ya lo visité","I’ve been") : t("Aún no he ido","Not yet")}</label>)}</div></fieldset>
      <fieldset disabled={busy}><legend>{visited === false ? t("¿Cuánto te gustaría conocerlo?", "How much would you like to visit?") : visited ? t("¿Cuánto te gustó?", "How much did you like it?") : t("Tu calificación", "Your rating")}</legend>
        <div className="review-stars">{[1,2,3,4,5].map(n => <label key={n}><input type="radio" name="stars" required checked={stars === n} onChange={() => setStars(n)} aria-label={n + t(" de 5 estrellas", " out of 5 stars")} /><span data-filled={n <= stars} aria-hidden="true">★</span></label>)}</div></fieldset>
      <label>{t("Reseña (opcional)", "Review (optional)")}<textarea value={body} maxLength={800} rows={3} disabled={busy} onChange={e => setBody(e.target.value)} /></label>
      <label>{t("Nombre público o seudónimo (opcional)", "Public name or nickname (optional)")}<input value={alias} maxLength={40} disabled={busy} onChange={e => setAlias(e.target.value)} /></label>
      <p>{hidden ? t("Tu opinión está oculta para otros lectores.", "Your review is hidden from other readers.") : t("Tu nota, reseña y seudónimo serán públicos.", "Your rating, review and nickname will be public.")}</p>
      <div className="review-choice"><button className="review-action" disabled={busy}>{version ? t("Guardar cambios","Save changes") : t("Publicar mi opinión","Publish my review")}</button>
        {version && <button type="button" disabled={busy} onClick={withdraw}>{t("Retirar mi opinión","Remove my review")}</button>}
        {api.signedIn() && <button type="button" disabled={busy} onClick={() => void act(async () => { try { await api.signOut(); } finally { if (mounted.current) { setEditor("closed"); setBody(""); setAlias(""); setStars(0); setVisited(null); setHidden(false); setVersion(null); } } })}>{t("Salir de la cuenta","Sign out")}</button>}</div>
    </form>}
    {message && <p role="status">{message}</p>}
    {rows.length > 0 && <ul>{rows.map(row => <li key={row.id}><strong>{row.alias || t("Explorador", "Explorer")} · {row.stars}/5</strong>
      <small>{row.visited ? t("Ya lo visité", "I’ve been") : t("Aún no he ido", "Not yet")} · {new Date(row.updated_at).toLocaleDateString(locale)}</small>
      {row.body && <p>{row.body}</p>}</li>)}</ul>}
    {more && <button type="button" disabled={loadingMore} onClick={() => void nextPage()}>{t("Ver más opiniones","See more reviews")}</button>}
  </section>;
}
