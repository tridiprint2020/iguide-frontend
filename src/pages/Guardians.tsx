import SeeCollectible from "../components/guardians/SeeCollectible";
import { useEffect, useState } from "react";
import { ArrowUpRight, Check, Compass, LockKeyhole, Maximize2, MapPin } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import GuardianEmblem from "../components/guardians/GuardianEmblem";
import StickerPreview from "../components/guardians/StickerPreview";
import PageHeader from "../components/ui/PageHeader";
import { useCollectibleCollection } from "../hooks/useCollectibleCollection";
import { collectibleCollections, type CollectibleSticker } from "../data/collectibles";
import { getExperienceById } from "../repository/catalogRepository";
import { tx } from "../i18n";
import "../components/guardians/Guardians.css";

export default function Guardians() {
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedCollection = collectibleCollections.find((item) => item.id === searchParams.get("coleccion")) ?? collectibleCollections[0];
  const { guardians: collection, stickers } = useCollectibleCollection(selectedCollection.id);
  const collected = collection.filter((guardian) => guardian.collected).length;
  // Un guardián está disponible si su misión existe y está activa.
  const startable = (experienceId: string) => {
    const place = getExperienceById(experienceId);
    return !!place && place.isActive !== false;
  };
  const reachable = collection.filter((guardian) => guardian.collected || startable(guardian.experienceId)).length;
  const upcoming = collection.length - reachable;
  const [selectedSticker, setSelectedSticker] = useState<CollectibleSticker | null>(null);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <main className="guardians-page">
      <div className="guardians-content">
        <PageHeader inProfile />
        <header className="guardians-intro">
          <p className="guardians-eyebrow"><Compass size={14} aria-hidden="true" /> I·GUIDE · {tx("Tu colección")}</p>
          <h1>{tx(selectedCollection.title)}</h1>
          <p>{tx("Lugares que descubres. Recuerdos que coleccionas.")}</p>
          <nav className="collectible-regions" aria-label={tx("Elige tu colección")}>
            {collectibleCollections.map((item) => (
              <button key={item.id} type="button" aria-pressed={item.id === selectedCollection.id}
                onClick={() => setSearchParams((params) => {
                  params.set("coleccion", item.id);
                  return params;
                })}>
                <MapPin size={14} aria-hidden="true" /> {tx(item.place)}
              </button>
            ))}
          </nav>
          {collection.length > 0 && <div className="guardians-progress">
            <label htmlFor="guardian-progress">{tx("{{count}} de {{total}} disponibles coleccionados", { count: collected, total: reachable })}
              {upcoming > 0 && <> · {tx("{{count}} próximamente", { count: upcoming })}</>}</label>
            <progress id="guardian-progress" value={collected} max={reachable} />
          </div>}
        </header>

        {collection.length > 0 && <section aria-labelledby="guardian-section-title" className="collectibles-section">
        <h2 id="guardian-section-title" className="collectibles-section-title">{tx("Guardianes")}</h2>
        <ol className="guardians-grid">
          {collection.map((guardian, index) => {
            const experience = getExperienceById(guardian.experienceId);
            const available = experience && experience.isActive !== false;
            const soon = !guardian.collected && !startable(guardian.experienceId);
            return (
              <li key={guardian.id} className={`guardian-card guardian-card--${guardian.id}${guardian.collected ? " guardian-card--collected" : ""}`}>
                <div className="guardian-card__top">
                  <span className="guardian-number">{String(index + 1).padStart(2, "0")}</span>
                  <span className="guardian-status">
                    {guardian.collected ? <Check size={14} aria-hidden="true" /> : <LockKeyhole size={13} aria-hidden="true" />}
                    {tx(guardian.collected ? "Coleccionado" : soon ? "Próximamente" : "Por descubrir")}
                  </span>
                </div>
                <div className="guardian-art"><GuardianEmblem id={guardian.id} /></div>
                <h3>{tx(guardian.name)}</h3>
                <p className="guardian-place">{experience ? tx(experience.title) : tx("Misión en preparación")}</p>
                <SeeCollectible id={guardian.id} name={guardian.name} collected={guardian.collected} />
                {available ? (
                  <Link className="guardian-mission" to={`/expedition/${experience.slug}`}>
                    {tx(guardian.collected ? "Volver al lugar" : import.meta.env.MODE!=="piloto" ? "Conocer su misión" :
                      soon ? "Ver la ficha" : experience.type==="expedition" && experience.advancePlanning ? "Ver cómo planificar" : "Ir a la misión")} <ArrowUpRight size={16} aria-hidden="true" />
                  </Link>
                ) : <p className="guardian-unavailable">{tx("Misión temporalmente no disponible")}</p>}
              </li>
            );
          })}
        </ol>
        </section>}

        {stickers.length > 0 && <section aria-labelledby="sticker-section-title" className="collectibles-section">
          <h2 id="sticker-section-title" className="collectibles-section-title">{tx("Stickers")}</h2>
          <p className="collectibles-section-copy">{tx("Pequeños recuerdos de los oficios del lugar. Toca un sticker para verlo en grande.")}</p>
          <ol className="guardians-grid">
            {stickers.map((sticker) => {
              const experience = sticker.experienceId ? getExperienceById(sticker.experienceId) : undefined;
              return (
                <li key={sticker.id} className={sticker.collected ? "sticker-card sticker-card--collected" : "sticker-card"}>
                  <span className="guardian-status">{sticker.collected && <Check size={14} aria-hidden="true" />}{tx(sticker.collected ? "Coleccionado" : experience ? "Por descubrir" : "En preparación")}</span>
                  <button type="button" className="sticker-art" onClick={() => setSelectedSticker(sticker)}
                    aria-label={tx("Ampliar sticker {{name}}", { name: tx(sticker.name) })}>
                    <img src={sticker.image} alt={tx(sticker.name)} width="640" height="640" loading="lazy" />
                    <Maximize2 size={17} aria-hidden="true" />
                  </button>
                  <h3>{tx(sticker.name)}</h3>
                  <p className="sticker-venue">{sticker.venue}</p>
                  <p className="guardian-place">{sticker.place}</p>
                  <SeeCollectible id={sticker.id} name={sticker.name} collected={sticker.collected}/>
                  {experience && experience.isActive !== false && (
                    <Link className="guardian-mission" to={`/expedition/${experience.slug}`}>
                      {tx(sticker.collected ? "Volver al lugar" : import.meta.env.MODE==="piloto" ? "Ir a la misión" : "Conocer su misión")} <ArrowUpRight size={16} aria-hidden="true" />
                    </Link>
                  )}
                </li>
              );
            })}
          </ol>
        </section>}

        {collection.length === 0 && stickers.length === 0 && <section className="guardians-how">
          <h2>{tx("Una nueva colección está por llegar")}</h2>
          <p>{tx("Estamos preparando los lugares y coleccionables de {{place}}.", { place: tx(selectedCollection.place) })}</p>
        </section>}

        {collection.length > 0 && <section className="guardians-how">
          <h2>{tx(import.meta.env.MODE === "piloto" ? "Cómo conseguirlos" : "Cada aventura deja un guardián")}</h2>
          <p>{tx(import.meta.env.MODE === "piloto"
            ? "Puedes posar con Atoq desde el inicio y ver a todos en AR. Para desbloquear las demás fotos, completa la misión de cada figura. La colección y los puntos siempre requieren una llegada confirmada por GPS."
            : "Abre la ficha de un lugar, inicia su misión y completa la llegada validada por la app. Su guardián se sumará a tu colección.")}</p>
          <p>{tx("Las misiones que ya completaste también cuentan. Tu colección se guarda en este navegador y dispositivo.")}</p>
          <Link to="/perfil">{tx("Ver mi progreso")} <ArrowUpRight size={15} aria-hidden="true" /></Link>
        </section>}
        {selectedSticker && <StickerPreview sticker={selectedSticker} onClose={() => setSelectedSticker(null)} />}
      </div>
    </main>
  );
}
