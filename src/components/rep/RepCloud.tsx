import { useState } from "react";
import { Link } from "react-router-dom";
import { Check, ClipboardCheck, CloudUpload } from "lucide-react";
import type { useRepCloud } from "./useRepCloud";

/** Estado de la subida automática, o el código para encenderla. */
export default function RepCloud({ cloud, total }: { cloud: ReturnType<typeof useRepCloud>; total: number }) {
  const [code, setCode] = useState("");
  const { session, pending, busy, error } = cloud;
  if (!session) return <section className="rep-card"><h2>Subida automática</h2>
    <p>Escribe tu código una sola vez. Desde ahí, cada local sube solo, también los que ya llenaste.</p>
    <form onSubmit={e => { e.preventDefault(); void cloud.enter(code); }}>
      <label className="rep-field">Código de acceso<input value={code} onChange={e => setCode(e.target.value)} placeholder="ABCD-EFGH-JKMN" autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={20} /></label>
      <button type="submit" className="rep-main" disabled={busy || code.replace(/[^a-z0-9]/gi, "").length !== 12}><CloudUpload size={20} aria-hidden="true" />{busy ? "Entrando…" : "Encender subida"}</button>
    </form>
    {error && <p role="alert">{error}</p>}
  </section>;
  return <section className="rep-card"><h2>Subida automática</h2>
    {pending ? <p role="status">{busy ? "Subiendo" : "Por subir"}: {pending} de {total}. {!busy && "Se intentará solo cuando haya internet."}</p>
      : <p className="rep-ok" role="status"><Check size={20} aria-hidden="true" />{total ? `Todo subido: ${total}` : "Encendida"}</p>}
    {error && <p role="alert">{error}</p>}
    {pending > 0 && !busy && <button type="button" className="rep-second" onClick={cloud.retry}><CloudUpload size={20} aria-hidden="true" />Subir ahora</button>}
    {session.role === "admin" && <Link className="rep-main" to="/representante/revisar"><ClipboardCheck size={20} aria-hidden="true" />Revisar y aprobar</Link>}
    <p className="rep-small">{session.name} · {session.role === "admin" ? "Administrador" : "Representante"}</p>
  </section>;
}
