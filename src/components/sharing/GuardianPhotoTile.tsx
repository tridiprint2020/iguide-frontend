import { useRef } from "react";
import { Share2, Trash2 } from "lucide-react";
import { figures } from "../../engine/arCollection";
import type { GuardianPhotoEntry } from "../../engine/guardianAlbum";
import { loadPhotoBlob } from "../../engine/mediaStorage";
import { canShareFiles, downloadPhoto, sharePhoto } from "../../engine/savePhoto";
import { useMediaUrl } from "../../hooks/useMediaUrl";
import { tx } from "../../i18n";

type Props = { entry: GuardianPhotoEntry; date: string; onRemove: () => void; onError: () => void };

export default function GuardianPhotoTile({ entry, date, onRemove, onError }: Props) {
  const panel = useRef<HTMLDialogElement>(null);
  const { url, loading } = useMediaUrl(entry.photo);
  const figure = figures.find(item => item.id === entry.figure);
  const title = tx("Foto con {{name}}", { name: tx(figure?.name ?? "I·GUIDE") });

  async function share() {
    try {
      const photo = await loadPhotoBlob(entry.photo);
      if (!photo) throw Error("missing");
      const name = "I.GUIDE-" + entry.figure + "-" + entry.timestamp + ".jpg";
      if (canShareFiles()) await sharePhoto(photo, name); else downloadPhoto(photo, name);
    } catch { onError(); }
  }

  const picture = (style: React.CSSProperties) => url
    ? <img src={url} alt={title} style={{ display: "block", width: "100%", objectFit: "contain", ...style }}/>
    : <span className="memory-no-photo">{tx(loading ? "Cargando foto…" : "Recuerdo sin foto")}</span>;

  return <article className="album-tile">
    <button className="album-cover" aria-haspopup="dialog" aria-label={title} onClick={() => panel.current?.showModal()}>
      {picture({ height: "100%" })}
    </button>
    <div className="album-info">
      <h2>{title}</h2>
      <time dateTime={new Date(entry.timestamp).toISOString()}>{date}</time>
      <div className="album-tools">
        <button onClick={() => void share()}><Share2/>{tx("Compartir")}</button>
        <button onClick={() => { if (window.confirm(tx("¿Borrar esta foto de «Mis fotos»?"))) onRemove(); }}><Trash2/>{tx("Borrar")}</button>
      </div>
    </div>
    <dialog ref={panel} className="album-editor" aria-label={title}>
      {picture({ maxHeight: "72dvh" })}
      <div className="album-tools"><button onClick={() => panel.current?.close()}>{tx("Volver")}</button></div>
    </dialog>
  </article>;
}
