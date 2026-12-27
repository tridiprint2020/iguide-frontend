import { useEffect, useEffectEvent, useState } from "react";
import { SlidersHorizontal } from "lucide-react";
import { CARD_FIELDS, cardMoment, detectDevice, fetchAltitude, fetchTemperature, routeTime, TRAVEL_MODES, type CardDetails, type CardField, type CardOptions } from "../engine/cardOptions";
import type { MemoryCardData } from "../types/memoryCard";
import { tx } from "../i18n";

export default function CardDataEditor({ data, options, details, onOptions, onDetails }: {
  data: MemoryCardData; options: CardOptions; details: CardDetails;
  onOptions: (options: CardOptions) => void; onDetails: (change: CardDetails) => void;
}) {
  const [altitudeStatus, setAltitudeStatus] = useState("");
  const [asked, setAsked] = useState(false);
  const [temperatureStatus, setTemperatureStatus] = useState("");
  const [askedTemperature, setAskedTemperature] = useState(false);
  const fields = CARD_FIELDS.filter(({ id }) =>
    id === "map" ? Boolean(data.photo && data.mapBackground)
    : id === "photos" ? Boolean(data.extraPhotos?.length)
    : id === "note" ? Boolean(data.note?.trim())
    : true);

  async function findAltitude() {
    if (asked || details.altitude || data.lat === undefined || data.lng === undefined) return;
    setAsked(true);
    setAltitudeStatus(tx("Buscando la altura…"));
    const meters = await fetchAltitude(data.lat, data.lng);
    if (meters === null) return setAltitudeStatus(tx("No pudimos encontrarla. Puedes escribirla tú."));
    setAltitudeStatus(tx("Altura aproximada del terreno. Puedes corregirla."));
    onDetails({ altitude: String(meters) });
  }
  async function findTemperature() {
    if (askedTemperature || details.temperature) return;
    const moment = cardMoment(data), lat = moment?.lat ?? data.lat, lng = moment?.lng ?? data.lng;
    if (lat === undefined || lng === undefined) return;
    setAskedTemperature(true);
    setTemperatureStatus(tx("Buscando la temperatura…"));
    const degrees = await fetchTemperature(lat, lng, moment?.timestamp);
    if (degrees === null) return setTemperatureStatus(tx("No pudimos encontrarla. Puedes escribirla tú."));
    setTemperatureStatus(tx("La que hacía allí a esa hora. Puedes corregirla."));
    onDetails({ temperature: String(degrees) });
  }
  async function findDevice() {
    if (details.device !== undefined) return;
    const device = await detectDevice();
    if (device) onDetails({ device });
  }
  function toggle(id: CardField) {
    onOptions({ ...options, [id]: !options[id] });
    if (id === "temperature" && !options.temperature) void findTemperature();
    if (id === "device" && !options.device) void findDevice();
    if (id === "mode" && !options.mode && !details.mode) onDetails({ mode: TRAVEL_MODES[0] });
    if (id === "altitude" && !options.altitude) void findAltitude();
  }

  // Lo que ya elegiste antes se completa solo en cada tarjeta nueva.
  const fillChosen = useEffectEvent(() => {
    if (options.temperature) void findTemperature();
    if (options.altitude) void findAltitude();
    if (options.device) void findDevice();
  });
  useEffect(() => {
    const timer = window.setTimeout(fillChosen, 0);
    return () => window.clearTimeout(timer);
  }, []);

  return <details className="card-data" data-export-ignore="true">
    <summary><SlidersHorizontal size={17} aria-hidden="true" />{tx("Elegir qué datos salen")}</summary>
    <div className="card-data__chips">
      {fields.map(({ id, label }) => <button key={id} type="button" aria-pressed={options[id]} onClick={() => toggle(id)}>{tx(label)}</button>)}
    </div>
    {options.mode && <label>{tx("¿Cómo fuiste?")}
      <select value={details.mode ?? ""} onChange={event => onDetails({ mode: event.target.value })}>
        {!details.mode && <option value="">{tx("Elige")}</option>}
        {TRAVEL_MODES.map(mode => <option key={mode} value={mode}>{tx(mode)}</option>)}
      </select>
    </label>}
    {options.duration && <label>{tx("¿Cuánto duró la ruta?")}
      <input maxLength={24} value={details.duration ?? routeTime(data.stats.durationSeconds)} onChange={event => onDetails({ duration: event.target.value })} />
    </label>}
    {options.temperature && <label>{tx("Temperatura en °C")}
      <input maxLength={3} value={details.temperature ?? ""} onChange={event => { setAskedTemperature(true); onDetails({ temperature: event.target.value.replace(/[^\d-]/g, "") }); }} />
      {temperatureStatus && <small role="status">{temperatureStatus}</small>}
    </label>}
    {options.gps && <p>{tx("El GPS muestra el lugar exacto. Mejor no lo pongas si es tu casa.")}</p>}
    {options.altitude && <label>{tx("Altura en metros sobre el nivel del mar")}
      <input inputMode="numeric" maxLength={5} value={details.altitude ?? ""} onChange={event => { setAsked(true); onDetails({ altitude: event.target.value.replace(/\D/g, "") }); }} />
      {altitudeStatus && <small role="status">{altitudeStatus}</small>}
    </label>}
    {options.device && <label>{tx("¿Con qué celular tomaste la foto?")}
      <input maxLength={24} value={details.device ?? ""} placeholder={tx("Ej.: iPhone, HONOR X8b")} onChange={event => onDetails({ device: event.target.value })} />
    </label>}
    <label>{tx("Otro dato tuyo")}
      <input maxLength={32} value={details.own ?? ""} placeholder={tx("Ej.: 5 amigos, S/ 35")} onChange={event => onDetails({ own: event.target.value })} />
    </label>
  </details>;
}
