import { Link, useLocation } from "react-router-dom";
import { MapPin } from "lucide-react";
import { useJourney } from "../../context/JourneyContext";
import { catalog } from "../../data/catalog";
import { tx } from "../../i18n";
import "./MissionStartRecovery.css";

export function MissionStartRecovery() {
  const { startFailure, startWalking } = useJourney();
  const { state } = useLocation();
  const place = startFailure?.experience ?? catalog.find(item => item.experienceId === state?.missionPlaceId);
  const hasGps = Boolean(navigator.geolocation);
  const guidance = !hasGps ? "Abre la ficha en un navegador con ubicación o consulta el mapa del lugar."
    : startFailure?.code === 1 ? "Permite la ubicación de este sitio en los ajustes del navegador y vuelve a intentarlo."
    : startFailure?.code === 3 ? "La señal tardó demasiado. Busca un punto a cielo abierto y vuelve a intentarlo."
    : "Activa la ubicación del teléfono y vuelve a intentarlo desde un punto a cielo abierto.";

  return <main className="mission-recovery">
    <section aria-labelledby="mission-recovery-title">
      <MapPin size={26} aria-hidden="true" />
      <h1 id="mission-recovery-title">{place ? place.title : tx("Elige un lugar para tu misión")}</h1>
      {place && <>
        <h2>{tx("Necesitamos tu ubicación para mostrar el faro")}</h2>
        <p role="status">{tx(guidance)}</p>
        {hasGps && <button type="button" onClick={() => startWalking(place)}>{tx("Reintentar ubicación")}</button>}
        <Link to={`/expedition/${encodeURIComponent(place.slug)}/#mapa-del-lugar`}>{tx("Ver mapa del lugar")}</Link>
      </>}
      {!place && <Link to="/mapa">{tx("Elegir una misión en el mapa")}</Link>}
    </section>
  </main>;
}
