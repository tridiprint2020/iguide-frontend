import { useEffect, useState } from "react";
import { Download, FileText, Share2 } from "lucide-react";
import { loadPhotoBlob } from "../../engine/mediaStorage";
import { compressPhotoFile } from "../../engine/photoProcessing";
import { buildReport, jpegSize, type ReportItem, type ReportPhoto } from "../../engine/repReport";
import { limaDate, missingToActivate, REP_STATUS, repStats, visitText, type RepStopPlace, type RepVisits } from "../../engine/repVisits";

/** Informe de la ruta con fotos y fichas. Se prepara primero y se comparte después: así el celular no cancela el envío. */
export default function RepReport({ title, stops, visits, rep }: { title: string; stops: RepStopPlace[]; visits: RepVisits; rep: string }) {
  const [step, setStep] = useState("");
  const [made, setMade] = useState<{ file: File; url: string; visits: RepVisits; photos: number; lost: number } | null>(null);
  const [note, setNote] = useState("");
  const seen = stops.filter(p => visits[p.experienceId]);
  const ready = made?.visits === visits ? made : null;
  useEffect(() => () => { if (made) URL.revokeObjectURL(made.url); }, [made]);

  async function prepare() {
    setNote("");
    try {
      const items: ReportItem[] = []; let photos = 0, lost = 0;
      for (const place of seen) {
        const v = visits[place.experienceId], shots: ReportPhoto[] = [];
        setStep(`Preparando ${items.length + 1} de ${seen.length}…`);
        for (const ref of v.photos) {
          try {
            const blob = await loadPhotoBlob(ref);
            const bytes = blob && new Uint8Array(await (await compressPhotoFile(new File([blob], "foto.jpg", { type: blob.type }), 1600, 0.82)).arrayBuffer()), size = bytes && jpegSize(bytes);
            if (bytes && size) shots.push({ bytes, ...size });
          } catch { /* Se cuenta abajo y se avisa: una foto dañada no detiene el informe. */ }
        }
        photos += shots.length; lost += v.photos.length - shots.length;
        const rows = visitText(place, v, rep).split("\n").slice(1).map((line): [string, string] => { const i = line.indexOf(": "); return i < 0 ? [line.replace(/:$/, ""), ""] : [line.slice(0, i), line.slice(i + 2)]; }).filter(([label]) => label !== "Local");
        items.push({ title: v.form.name.trim() || place.title, result: REP_STATUS[v.status] + (v.activatedAt ? " · Activado" : ""), rows, missing: missingToActivate(v), photos: shots, lostPhotos: v.photos.length - shots.length });
      }
      const s = repStats(stops.map(p => p.experienceId), visits), day = limaDate(0);
      const blob = buildReport({ title: `Informe I·GUIDE: ${title}`, subtitle: `${rep} · ${new Date().toLocaleString("es-PE", { timeZone: "America/Lima", dateStyle: "long", timeStyle: "short" })} · ${photos} fotos`, items,
        stats: [["Visitados", `${s.visited} de ${s.total}`], ["Interesados", String(s.interested)], ["Ventas cerradas", String(s.closed)], ["Vendido", `S/ ${s.sold}`], ["Cobrado", `S/ ${s.paid}`], ["Activados", String(s.active)]] });
      const file = new File([blob], `Informe IGUIDE ${day}.pdf`, { type: "application/pdf" });
      setMade({ file, url: URL.createObjectURL(file), visits, photos, lost });
    } catch { setNote("No se pudo preparar el informe. Cierra otras aplicaciones y prueba otra vez."); }
    finally { setStep(""); }
  }
  async function share() {
    if (!ready) return;
    try { await navigator.share({ files: [ready.file] }); }
    catch (error) { if (!(error instanceof DOMException && error.name === "AbortError")) setNote("No se pudo compartir. Toca «Descargar informe»."); }
  }

  if (!seen.length) return <p className="rep-small">Cuando visites un local, aquí podrás enviar el informe con sus fotos y datos.</p>;
  return <section className="rep-card"><h2>Informe de mi ruta</h2>
    {ready ? <>
      <p role="status">Listo: {seen.length} locales, {ready.photos} fotos, {(ready.file.size / 1048576).toFixed(1)} MB.{ready.lost > 0 && ` No se pudieron leer ${ready.lost} fotos.`}</p>
      {navigator.canShare?.({ files: [ready.file] }) && <button type="button" className="rep-main" onClick={() => void share()}><Share2 size={20} aria-hidden="true" />Compartir informe</button>}
      <a className="rep-second" href={ready.url} download={ready.file.name}><Download size={20} aria-hidden="true" />Descargar informe</a>
      <p>Tiene datos de contacto. Envíalo solo a tu equipo de I·GUIDE.</p>
    </> : <>
      <p>Un PDF con las fotos, la ficha, la ubicación, la venta y lo que falta de cada local.</p>
      <button type="button" className="rep-main" disabled={Boolean(step)} onClick={() => void prepare()}><FileText size={20} aria-hidden="true" />{step || "Preparar informe"}</button>
    </>}
    {note && <p role="alert">{note}</p>}
  </section>;
}
