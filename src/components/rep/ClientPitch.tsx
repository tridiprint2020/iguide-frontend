import { useEffect, useRef } from "react";
import { ArrowLeft, Footprints, HandHeart, Search } from "lucide-react";
import ClientExtras from "../places/ClientExtras";
import PlaceGallery from "../places/PlaceGallery";
import SponsoredTag from "../places/SponsoredTag";
import type { Experience } from "../../types/experience";
import RepQr from "./RepQr";

const PUBLIC_APP = "https://iguide-frontend.vercel.app/";

/** Lo que ve el dueño del local. Solo promesas que ya cumplimos; nunca notas ni cifras de venta. */
export default function ClientPitch({ place, promo, amount, close }: { place: Experience; promo: string; amount: number; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { const panel = dialog.current; if (panel && !panel.open) panel.showModal(); return () => panel?.close(); }, []);
  return <dialog ref={dialog} className="rep rep-pitch" aria-labelledby="pitch-title" onCancel={e => { e.preventDefault(); close(); }}
    onClose={() => { if (dialog.current?.isConnected && !dialog.current.open) close(); }}>
    <nav className="rep-top"><button type="button" onClick={close}><ArrowLeft size={18} aria-hidden="true" />Volver</button><span>I·GUIDE</span></nav>
    <h1 id="pitch-title">Que lo encuentren a usted</h1>
    <p>I·GUIDE es una app gratuita que guía a los visitantes por Huancayo, en español y en inglés.</p>
    <ol className="rep-steps">
      <li><Search size={26} aria-hidden="true" /><span><strong>Alguien busca</strong> dónde comer, comprar o dormir cerca.</span></li>
      <li><Footprints size={26} aria-hidden="true" /><span><strong>La app lo guía</strong> caminando hasta su puerta.</span></li>
      <li><HandHeart size={26} aria-hidden="true" /><span><strong>Dice «vengo de I·GUIDE»</strong>{promo ? ` y recibe: ${promo}.` : " y usted sabe cómo llegó."}</span></li>
    </ol>
    <section className="rep-card"><h2>Así verán su local</h2>
      <div className="rep-preview"><SponsoredTag place={place} /><h3>{place.title}</h3><PlaceGallery place={place} /><ClientExtras place={place} /></div>
      {place.listingStatus === "sponsored" && <p className="rep-small">Muestra con plan{amount > 0 ? `: S/ ${amount} por tres meses, con IGV` : ""}. La ficha gratis lleva una foto, sin promoción ni WhatsApp.</p>}
    </section>
    <section className="rep-card"><h2>Nuestro compromiso</h2>
      <ul className="rep-promise">
        <li><strong>Aparecer es gratis.</strong> El plan es opcional.</li>
        <li><strong>Usted manda en su ficha:</strong> aprueba su foto y puede corregir o retirar sus datos cuando quiera.</li>
        <li><strong>Precio fijo por un año.</strong> Si no le sirve, avisa con 15 días y se retira.</li>
        <li><strong>Cuentas claras:</strong> cada tres meses le mostramos cuánta gente vio su ficha.</li>
        <li><strong>Sin exagerar:</strong> estamos empezando y no le prometemos una cantidad de clientes. Pagar da visibilidad, no compra una recomendación.</li>
      </ul>
    </section>
    <section className="rep-card"><h2>Quién está detrás</h2>
      <p><strong>Christian Barragán, de Huancayo.</strong> Fundador de I·GUIDE y creador de Wanka Guide, el mapa turístico impreso de Huancayo.</p>
      <p>Compruébelo en su propio celular:</p>
      <RepQr link={PUBLIC_APP} alt="QR para abrir I·GUIDE" />
      <p>WhatsApp: <a href="https://wa.me/51948374174" target="_blank" rel="noopener noreferrer">948 374 174</a></p>
    </section>
    <button type="button" className="rep-main" onClick={close}>Quiero aparecer</button>
  </dialog>;
}
