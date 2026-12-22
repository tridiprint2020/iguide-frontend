import { useRef } from "react";
import { Download } from "lucide-react";
import { useMediaUrl } from "../../hooks/useMediaUrl";
import { tx } from "../../i18n";

export default function FullArPhoto({ photo, title }: { photo: string; title: string }) {
  const panel = useRef<HTMLDialogElement>(null);
  const { url, error } = useMediaUrl(photo);
  const action = {
    background: "#232336", borderRadius: 13, border: "1px solid #ffffff40", padding: "8px 12px",
    display: "inline-flex", justifyContent: "center", alignItems: "center", gap: 6, cursor: "pointer",
    font: "700 14px/1.2 system-ui", color: "white", minHeight: 44, boxSizing: "border-box",
  } as const;

  return <>
    <button type="button" style={{ ...action, marginLeft: "auto", flexShrink: 0, color: "#9df5e9" }}
      aria-haspopup="dialog" onClick={() => panel.current?.showModal()}>{tx("Foto completa")}</button>
    <dialog ref={panel} aria-label={tx("Foto completa")} style={{ background: "#0b0d19",
      border: 0, padding: 10, borderRadius: 16, color: "white", margin: "auto",
      width: "min(94vw,900px)", maxHeight: "96dvh" }}>
      {url?.startsWith("blob:") ?
        <img src={url} alt={tx("Foto del recuerdo en {{title}}", { title })}
          style={{ display: "block", width: "100%", height: "min(75dvh,880px)", objectFit: "contain" }}/> :
        <p role="status">{tx(error ? "Recuerdo sin foto" : "Cargando foto…")}</p>}
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 10, paddingTop: 12 }}>
        <button type="button" style={action} onClick={() => panel.current?.close()}>{tx("Volver")}</button>
        {url?.startsWith("blob:") && <a href={url} download="I.GUIDE-AR.jpg"
          style={{ ...action, textDecoration: "none", background: "#b90979" }}>
          <Download size={18}/>{tx("Descargar foto")}
        </a>}
      </div>
    </dialog>
  </>;
}
