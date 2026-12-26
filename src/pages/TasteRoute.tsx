import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import HospesCompass from "../components/hospes/HospesCompass";
import { exampleTasteRoute as route } from "../data/tasteRoute";
import { allStamped, FINAL, loadHolder, loadRedeemed, redeem, saveHolder, type RedeemResult } from "../engine/tasteRoute";
import { getAppLanguage } from "../i18n";
import "./StampRoute.css";
import "./TasteRoute.css";

const MAX_TRIES = 5;
const errors: Record<Exclude<RedeemResult, "ok">, [string, string]> = {
  "wrong-pin": ["Ese PIN no es de este local. Prueba otra vez.", "That PIN isn't for this place. Try again."],
  "no-name": ["Primero escribe tu nombre.", "Enter your name first."],
  already: ["Este premio ya se entregó en este celular.", "This prize was already given on this phone."],
  "not-ready": ["Todavía faltan sellos para el premio mayor.", "You still need stamps for the grand prize."],
  "not-saved": ["El celular no pudo guardar el sello. No entregues el premio todavía.", "The phone couldn't save the stamp. Don't hand over the prize yet."],
};

/** Juego con locales: consumes, el cajero compara tu DNI con el nombre en pantalla y pone su PIN. */
export default function TasteRoute() {
  const tr = (es: string, en: string) => getAppLanguage() === "en" ? en : es;
  const [done, setDone] = useState(() => loadRedeemed(route.id));
  const [holder, setHolder] = useState(() => loadHolder(route.id));
  const [name, setName] = useState(holder);
  const [target, setTarget] = useState<string | null>(null);
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [tries, setTries] = useState(0);
  const [busy, setBusy] = useState(false);

  const stamped = route.stops.filter(s => done[s.id]).length;
  const complete = allStamped(route, done);
  const isFinal = target === FINAL;
  const stop = route.stops.find(s => s.id === (isFinal ? route.final.stopId : target));
  const finalStop = route.stops.find(s => s.id === route.final.stopId);
  const when = (iso: string) => new Date(iso).toLocaleString(getAppLanguage() === "en" ? "en-US" : "es-PE",
    { timeZone: "America/Lima", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });

  function open(id: string | null) { setTarget(id); setPin(""); setError(null); setTries(0); }

  function submitName(event: FormEvent) {
    event.preventDefault();
    if (!saveHolder(route.id, name)) { setError(tr("Escribe tu nombre y apellido, como en tu DNI.", "Enter your first and last name, as on your ID.")); return; }
    setHolder(loadHolder(route.id));
    setError(null);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!target || busy) return;
    setBusy(true);
    const result = await redeem(route, target, pin).catch((): RedeemResult => "not-saved");
    setBusy(false);
    setDone(loadRedeemed(route.id));
    setPin("");
    if (result === "ok") { setError(null); return; }
    if (result === "wrong-pin") setTries(tries + 1);
    setError(tr(...errors[result]));
  }

  return <main className="stamp-route taste-route">
    <header className="stamp-route-head">
      {target ? <button type="button" className="stamp-route-back" onClick={() => open(null)} aria-label={tr("Volver", "Back")}>‹</button>
        : <Link to="/" className="stamp-route-back" aria-label={tr("Volver", "Back")}>‹</Link>}
      <div><strong>{tr(route.title, "Flavor Route")}</strong><span>{stamped}/{route.stops.length} {tr("sellos", "stamps")}</span></div>
    </header>
    <p className="taste-example">{tr("Ejemplo: locales y premios de muestra. PIN de prueba: 1234.", "Example: sample places and prizes. Test PIN: 1234.")}</p>

    {stop && target ? <section className="taste-card">
      <h1>{stop.title}</h1>
      <p>{tr("Premio", "Prize")}: <strong>{isFinal ? route.final.prize : stop.prize}</strong></p>
      {!isFinal && <p>{tr("Se gana con", "Earned with")}: {stop.condition}</p>}
      {done[target] ? <div className="taste-done" role="status">
        <strong>✓ {tr("Premio entregado", "Prize given")}</strong>
        <span>{holder}</span>
        <span>{when(done[target])}</span>
        <button type="button" onClick={() => open(null)}>{tr("Seguir la ruta", "Continue the route")} →</button>
      </div> : !holder ? <form onSubmit={submitName}>
        <h2>{tr("¿A nombre de quién va el premio?", "Whose name is the prize under?")}</h2>
        <label>{tr("Nombre y apellido, como en tu DNI", "First and last name, as on your ID")}
          <input className="taste-name" type="text" autoComplete="name" maxLength={80} required value={name} onChange={e => setName(e.target.value)} />
        </label>
        {error && <p role="alert">{error}</p>}
        <button type="submit">{tr("Continuar", "Continue")}</button>
        <small>{tr("Queda solo en tu celular. Después del primer premio ya no se cambia.", "It stays on your phone only. It can't be changed after the first prize.")}</small>
      </form> : <form onSubmit={submit}>
        <p className="taste-holder"><small>{tr("Premio a nombre de", "Prize for")}</small><strong>{holder}</strong></p>
        {!Object.keys(done).length && <button type="button" className="taste-edit" onClick={() => { setHolder(""); setError(null); }}>{tr("Corregir nombre", "Fix name")}</button>}
        <h2>{tr("Entrega el celular al cajero", "Hand the phone to the cashier")}</h2>
        <ol>
          <li>{tr("Pide ver el DNI o pasaporte. No lo anotes.", "Ask to see an ID or passport. Don't write it down.")}</li>
          <li>{tr("Comprueba que el nombre sea el de esta pantalla.", "Check that the name matches this screen.")}</li>
          <li>{tr("Si coincide, escribe tu PIN.", "If it matches, enter your PIN.")}</li>
        </ol>
        <label>{tr("PIN del local", "Place PIN")}
          <input type="password" inputMode="numeric" autoComplete="off" pattern="[0-9]{4}" maxLength={4} required value={pin}
            disabled={tries >= MAX_TRIES} onChange={e => setPin(e.target.value.replace(/\D/g, ""))} />
        </label>
        {error && <p role="alert">{tries >= MAX_TRIES ? tr("Demasiados intentos. Vuelve atrás y consulta el PIN con el encargado.", "Too many tries. Go back and check the PIN with the manager.") : error}</p>}
        <button type="submit" disabled={busy || pin.length !== 4 || tries >= MAX_TRIES}>{tr("Entregar premio", "Give prize")}</button>
        <small>{tr("Solo se muestra el documento: nadie lo anota ni lo guarda.", "The ID is only shown: nobody writes it down or stores it.")}</small>
      </form>}
    </section> : <>
      <section className="stamp-route-welcome hospes-says"><HospesCompass size={58} label="Hospes" />
        <p>{tr(route.welcome, "Visit the 5 places in any order. At each one you buy something, earn your stamp, and get a prize. Get all 5 for the grand prize!")}</p></section>
      <ul className="stamp-route-stops">{route.stops.map(s => <li key={s.id}>
        <button type="button" onClick={() => open(s.id)}>
          <span className="stamp-route-stamp" aria-hidden="true">{done[s.id] ? "✓" : "★"}</span>
          <span><strong>{s.title}</strong><small>{s.address}</small><small>{done[s.id] ? tr("Premio entregado", "Prize given") : `${s.condition} → ${s.prize}`}</small></span>
        </button></li>)}</ul>
      <section className="stamp-route-done">
        <strong>{complete ? tr("¡Ruta completa! 🎉", "Route complete! 🎉") : tr("Premio mayor", "Grand prize")}</strong>
        <p>{route.final.prize}, {tr("en", "at")} {finalStop?.title}.</p>
        {complete ? <button type="button" onClick={() => open(FINAL)}>{done[FINAL] ? tr("Ya entregado ✓", "Already given ✓") : tr("Canjear premio mayor", "Redeem grand prize")}</button>
          : <p>{tr(`Te faltan ${route.stops.length - stamped} sellos.`, `${route.stops.length - stamped} stamps to go.`)}</p>}
      </section>
    </>}
  </main>;
}
