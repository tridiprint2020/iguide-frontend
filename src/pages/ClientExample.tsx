import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import ClientExtras from "../components/places/ClientExtras";
import PlaceGallery from "../components/places/PlaceGallery";
import SponsoredTag from "../components/places/SponsoredTag";
import PageHeader from "../components/ui/PageHeader";
import type { Experience } from "../types/experience";
import cerrito from "../assets/optimized/cerrito-libertad.webp";
import santiago from "../assets/optimized/fiesta-santiago.webp";
import mercado from "../assets/optimized/mercado-huamanmarca.webp";
import pachamanca from "../assets/optimized/pachamanca.webp";
import papa from "../assets/optimized/papa-huancaina.webp";

/**
 * Muestra de la ficha de un cliente, para probarla y enseñarla en una visita. No existe en producción.
 * ?local=<nombre>&wa=<51…> la personaliza sin guardar nada.
 */
export default function ClientExample() {
  const [query] = useSearchParams();
  const [until] = useState(() => new Date(Date.now() + 30 * 86400000).toLocaleDateString("en-CA", { timeZone: "America/Lima" }));
  const place: Experience = {
    experienceId: "EJEMPLO", slug: "ejemplo-cliente", type: "restaurant", city: "Huancayo", isActive: true, tags: [],
    title: (query.get("local") || "Tu local").slice(0, 60), latitude: -12.0686, longitude: -75.2103,
    description: "", listingStatus: "sponsored", whatsapp: query.get("wa") ?? undefined,
    image: pachamanca, coverImage: pachamanca, coverAspectRatio: "16 / 9", gallery: [papa, mercado, santiago, cerrito],
    monthlyOffer: { kind: "promo", title: "Aquí va tu promoción del mes", detail: "Por ejemplo: un postre de cortesía con tu almuerzo.", until },
  };
  return <main style={{ maxWidth: 680, margin: "0 auto", padding: "14px 12px 36px", color: "var(--c-text)" }}>
    <PageHeader contextual />
    <p role="note" style={{ fontWeight: 700 }}>Ejemplo: fotos y promoción de muestra.</p>
    <SponsoredTag place={place} />
    <h1 className="guide-title" style={{ margin: "6px 0 0", overflowWrap: "anywhere" }}>{place.title}</h1>
    <PlaceGallery place={place} />
    <ClientExtras place={place} />
  </main>;
}
