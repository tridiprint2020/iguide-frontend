import { useEffect, useMemo, useRef, useState } from "react";
import { coverFacadeDetails, describeFacade } from "../../engine/facadeCapture";
import { contributeFacade } from "../../engine/facadeService";
import type { FacadeMask } from "../../engine/facadeVision";
import { tx } from "../../i18n";

export type FacadeDraft = { id: string; missionId: string; title: string; crop: HTMLCanvasElement };

export function FacadeContribution({ draft, onClose }: { draft: FacadeDraft; onClose: (sent: boolean) => void }) {
  const [masks, setMasks] = useState<FacadeMask[]>([]);
  const [cursor, setCursor] = useState({ x: .5, y: .5 });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const preview = useMemo(() => coverFacadeDetails(draft.crop, masks), [draft.crop, masks]);
  const jpeg = useMemo(() => preview.toDataURL("image/jpeg", .72), [preview]);
  useEffect(() => {
    const el = dialog.current;
    el?.showModal();
    return () => el?.close();
  }, []);
  async function submit() {
    if (sending.current) return;
    const signature = describeFacade(preview, masks);
    if (!signature) { setError(tx("Faltan detalles fijos. Prueba otra toma con la puerta y parte del marco.")); return; }
    sending.current = true; setBusy(true); setError("");
    try { await contributeFacade(draft.id, draft.missionId, signature, jpeg); onClose(true); }
    catch (problem) {
      setError(tx(problem instanceof Error && problem.message === "full" ? "La cola de revisión está llena. Puedes conservar tu recuerdo." :
        "No se confirmó el envío. Puedes reintentarlo o quedarte solo con tu recuerdo."));
    } finally { sending.current = false; setBusy(false); }
  }
  return <dialog className="facade-dialog" ref={dialog} aria-labelledby="facade-title"
    onCancel={event => { event.preventDefault(); if (!sending.current) onClose(false); }}>
    <h2 id="facade-title">{tx("¿Es la entrada de {{title}}?", { title: draft.title })}</h2>
    <p>{tx("Tu recuerdo ya está guardado. Toca el recorte para cubrir rostros o placas antes de aportarlo.")}</p>
    <button type="button" className="facade-photo" disabled={busy} aria-label={tx("Cubrir una parte de la foto")}
      onKeyDown={event => {
        const directions: Record<string, number[]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
        const delta = directions[event.key];
        if (!delta) return;
        event.preventDefault();
        setCursor({ x: Math.max(0, Math.min(1, cursor.x + delta[0] * .06)), y: Math.max(0, Math.min(1, cursor.y + delta[1] * .06)) });
      }} onClick={event => {
        const rect = event.currentTarget.getBoundingClientRect();
        const point = event.detail === 0 ? cursor : { x: (event.clientX - rect.left)/rect.width, y: (event.clientY - rect.top)/rect.height };
        setMasks([...masks, point]); setCursor(point);
        setError("");
      }}>
      <img src={jpeg} alt={tx("Recorte de la fachada que revisarás antes de enviarlo")} />
      <span aria-hidden="true" style={{ left: (cursor.x * 100) + "%", top: (cursor.y * 100) + "%" }}>+</span>
    </button>
    {masks.length > 0 && <button type="button" className="facade-link" disabled={busy} onClick={() => setMasks(masks.slice(0, -1))}>{tx("Deshacer última marca")}</button>}
    <p className="facade-note">{tx("Envías este recorte a los editores de I.GUIDE. Si lo aprueban, otros teléfonos usarán sus detalles para reconocer la entrada.")}</p>
    {error && <p role="alert">{error}</p>}
    <button className="ar-primary" disabled={busy} onClick={submit}>{tx(busy ? "Enviando…" : "Aportar esta fachada")}</button>
    <button className="facade-link" disabled={busy} onClick={() => onClose(false)}>{tx("Solo mi recuerdo")}</button>
  </dialog>;
}
