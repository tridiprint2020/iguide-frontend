import { useEffect, useRef, useState } from "react";
import { Crop, ImagePlus, RotateCw } from "lucide-react";
import { useMediaUrl } from "../../hooks/useMediaUrl";
import { loadEditablePhoto } from "../../engine/mediaStorage";
import { replaceMemoryPhotoBlob } from "../../engine/memoryPhotoEditor";
import { adjustPhotoBrightness, compressPhotoFile, transformPhotoBlob } from "../../engine/photoProcessing";
import type { AlbumEntry } from "../../engine/memoryAlbum";
import { tx } from "../../i18n";
import PhotoCropEditor from "./PhotoCropEditor";

export default function AlbumPhotoEditor({ entry, onClose, onSaved }: {
  entry: AlbumEntry; onClose: () => void; onSaved: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const { url } = useMediaUrl(entry.item.photo);
  const [draft, setDraft] = useState<{ blob: Blob; url: string }>();
  const [replacesOriginal, setReplacesOriginal] = useState(false);
  const [brightness, setBrightness] = useState(100);
  const [cropOpen, setCropOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const source = draft?.url ?? url;
  const changed = Boolean(draft) || brightness !== 100;
  const working = useRef(false);

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  useEffect(() => () => { if (draft) URL.revokeObjectURL(draft.url); }, [draft]);

  function setDraftBlob(blob: Blob) {
    setDraft({ blob, url: URL.createObjectURL(blob) });
  }

  async function currentBlob() {
    const blob = draft?.blob ?? (entry.item.photo && await loadEditablePhoto(entry.item.photo));
    if (!blob) throw new Error(tx("No se encontró la fotografía guardada."));
    return blob;
  }

  async function edit(operation: () => Promise<void>) {
    if (working.current) return;
    working.current = true;
    setBusy(true);
    setError("");
    try {
      await operation();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : tx("No se pudo procesar la fotografía."));
    } finally {
      working.current = false;
      setBusy(false);
    }
  }

  async function save() {
    await edit(async () => {
      const blob = await adjustPhotoBrightness(await currentBlob(), brightness);
      await replaceMemoryPhotoBlob(entry.experience.experienceId, entry.item.id, entry.item.photo, blob, entry.track.sessionId, replacesOriginal);
      onSaved();
    });
  }

  return <dialog ref={dialog} className="album-editor" aria-labelledby="album-edit-title"
    onCancel={event => { event.preventDefault(); if (cropOpen) setCropOpen(false); else if (!working.current) onClose(); }}>
    <div hidden={cropOpen}>
      <h2 id="album-edit-title">{tx("Editar foto")}</h2>
      <p className="album-place">{entry.experience.title}</p>
      {source && <img className="album-preview" src={source} alt={tx("Vista previa")}
        style={{ filter: "brightness(" + brightness + "%)" }} />}
      <input ref={input} type="file" accept="image/*" hidden onChange={event => {
        const file = event.currentTarget.files?.[0];
        event.currentTarget.value = "";
        if (file) void edit(async () => { setDraftBlob(await compressPhotoFile(file)); setReplacesOriginal(true); setBrightness(100); });
      }} />
      <div className="album-tools">
        <button type="button" disabled={busy} onClick={() => input.current?.click()}><ImagePlus />{tx(source ? "Cambiar foto" : "Añadir foto")}</button>
        <button type="button" disabled={busy || !source} onClick={() => setCropOpen(true)}><Crop />{tx("Encuadrar")}</button>
        <button type="button" disabled={busy || !source} onClick={() => void edit(async () =>
          setDraftBlob(await transformPhotoBlob(await currentBlob(), "rotate-clockwise")))}><RotateCw />{tx("Girar")}</button>
      </div>
      {source && <label className="album-brightness">{tx("Brillo")} <output>{brightness}%</output>
        <input type="range" min="70" max="130" step="5" value={brightness} disabled={busy}
          onChange={event => setBrightness(Number(event.target.value))} /></label>}
      {error && <p role="alert">{error}</p>}
      <div className="album-tools album-save">
        <button disabled={busy} onClick={onClose}>{tx("Cancelar")}</button>
        <button className="album-primary" disabled={busy || !changed} onClick={() => void save()}>{tx("Guardar cambios")}</button>
      </div>
    </div>
    {cropOpen && source && <PhotoCropEditor photoReference={source} onCancel={() => setCropOpen(false)}
      onApply={async blob => { setDraftBlob(blob); setCropOpen(false); }} />}
  </dialog>;
}
