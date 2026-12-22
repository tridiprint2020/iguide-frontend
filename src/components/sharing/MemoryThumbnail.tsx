import { useState } from "react";
import { useMediaUrl } from "../../hooks/useMediaUrl";
import { tx } from "../../i18n";

export function MemoryThumbnail({ photo, title, album = false }: { photo?: string; title: string; album?: boolean }) {
  const { url, loading } = useMediaUrl(photo);
  const [failedUrl, setFailedUrl] = useState<string>();
  if (!url || url === failedUrl) {
    if (!album) return null;
    return <span className="memory-no-photo">{loading ? tx("Cargando foto…") : tx("Recuerdo sin foto")}</span>;
  }
  return <img src={url} alt={tx("Foto del recuerdo en {{title}}", { title })} loading="lazy"
    onError={() => setFailedUrl(url)}
    style={{ display: "block", width: "100%", height: album ? "100%" : "88px", objectFit: "cover",
      borderRadius: album ? 0 : "8px", marginBottom: album ? 0 : "8px" }} />;
}
