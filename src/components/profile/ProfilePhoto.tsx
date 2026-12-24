import { useRef, useState } from "react";
import { Camera, UserRound } from "lucide-react";
import { tx } from "../../i18n";
import { loadProfilePhoto, prepareProfilePhoto, saveProfilePhoto } from "../../engine/profilePhoto";
import "./ProfilePhoto.css";

/** Foto del perfil: se elige de la galería o se toma con la cámara, y se queda en este teléfono. */
export default function ProfilePhoto() {
  const input = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState(loadProfilePhoto);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  async function choose(file?: File) {
    if (!file || busy) return;
    setBusy(true);
    setProblem("");
    try {
      const next = await prepareProfilePhoto(file);
      if (saveProfilePhoto(next)) setPhoto(next);
      else setProblem(tx("Tu teléfono no tiene espacio para guardar la foto. Libera un poco y vuelve a intentar."));
    } catch {
      setProblem(tx("No pude abrir esa foto. Prueba con otra."));
    } finally {
      setBusy(false);
    }
  }

  return <div className="profile-photo">
    <input ref={input} type="file" accept="image/*" hidden
      onChange={e => { void choose(e.target.files?.[0]); e.target.value = ""; }} />
    <button type="button" className="profile-photo__face" disabled={busy} aria-busy={busy}
      aria-label={photo ? tx("Cambiar foto") : tx("Agregar foto")} onClick={() => input.current?.click()}>
      {photo ? <img src={photo} alt="" /> : <UserRound size={34} strokeWidth={2} aria-hidden="true" />}
      <span className="profile-photo__badge" aria-hidden="true"><Camera size={15} strokeWidth={2.4} /></span>
    </button>
    {photo && <button type="button" className="profile-photo__remove" disabled={busy}
      onClick={() => { if (saveProfilePhoto(null)) setPhoto(null); }}>{tx("Quitar foto")}</button>}
    {problem && <p role="alert">{problem}</p>}
  </div>;
}
