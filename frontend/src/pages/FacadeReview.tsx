import { useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import { facadeConfigured, getFacadeSubmissions, reviewFacade, signInFacadeEditor, signOutFacadeEditor } from "../engine/facadeService";
import type { FacadeSubmission } from "../engine/facadeService";
import { getAppLanguage, tx } from "../i18n";
import "../components/ar/ArPilot.css";

export default function FacadeReview() {
  const [token, setToken] = useState("");
  const [items, setItems] = useState<FacadeSubmission[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [loaded, setLoaded] = useState(false);
  async function refresh(key: string) {
    setLoaded(false);
    setItems(await getFacadeSubmissions(key)); setLoaded(true);
  }
  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    event.currentTarget.reset(); setBusy(true); setMessage("");
    try {
      const key = await signInFacadeEditor(String(data.get("email")).trim(), String(data.get("password")));
      setToken(key); await refresh(key);
    } catch { setMessage(tx("Revisa tu conexión y tu acceso de editor del piloto.")); }
    finally { setBusy(false); }
  }
  async function decide(id?: string, publish = false) {
    setBusy(true); setMessage("");
    try {
      if (id) {
        await reviewFacade(id, publish, token);
        setItems(current => current.filter(item => item.id !== id));
        setMessage(tx(publish ? "Referencia disponible en la misión." : "Aporte descartado."));
      }
      await refresh(token);
    } catch { setMessage(tx("No se pudo completar la revisión. Actualiza la lista o vuelve a entrar.")); }
    finally { setBusy(false); }
  }
  return <main className="facade-review">
    <Link to="/expedition/hotel-kiya">{tx("Volver a la misión")}</Link>
    <h1>{tx("Revisar fachadas")}</h1><p>Hotel Kiya · Huancayo</p>
    {!facadeConfigured ? <p>{tx("La revisión requiere la conexión del piloto.")}</p> : !token ?
      <form onSubmit={login}><label>{tx("Correo de editor")}<input type="email" name="email" autoComplete="username" required /></label>
        <label>{tx("Contraseña")}<input type="password" name="password" autoComplete="current-password" required /></label>
        <button className="ar-primary" disabled={busy}>{tx("Entrar")}</button></form>
      : <><p>{tx("Aprueba solo recortes centrados en la entrada real. Descarta interiores, locales vecinos y detalles personales.")}</p>
        <div className="facade-actions"><button disabled={busy} onClick={() => decide()}>{tx("Actualizar lista")}</button>
          <button disabled={busy} onClick={() => { void signOutFacadeEditor(token).catch(() => {}); setToken(""); setItems([]); setLoaded(false); setMessage(""); }}>{tx("Salir")}</button></div>
        {loaded && !items.length && <p>{tx("Sin aportes pendientes.")}</p>}
        {items.map(item => <article key={item.id}><img src={item.preview} alt={tx("Fachada propuesta para Hotel Kiya")} />
          <p>{new Date(item.created_at).toLocaleDateString(getAppLanguage())}</p>
          <div className="facade-actions"><button disabled={busy} onClick={() => decide(item.id, true)}>{tx("Aprobar referencia")}</button>
          <button disabled={busy} onClick={() => decide(item.id)}>{tx("Descartar")}</button></div></article>)}
      </>}
    <p role="status">{message}</p>
  </main>;
}
