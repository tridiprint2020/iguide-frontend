import { Link, useParams } from "react-router-dom";
import { useState } from "react";
import { useJourney } from "../context/useJourney";
import HospesCompass from "../components/hospes/HospesCompass";
import { findCultureStory } from "../data/cultureStories";
import { sensoryFeedbackEngine } from "../engine/sensoryFeedbackEngine";
import { tx } from "../i18n";
import "./CultureStory.css";

/**
 * «Cultura divertida»: Hospes cuenta la historia de una escultura.
 * Sin cámara ni foto: la persona ya está frente a ella; basta con leer y mirar.
 */
export default function CultureStory() {
  const { id } = useParams();
  const story = findCultureStory(id);
  const [step, setStep] = useState(0);
  const { journey } = useJourney();
  const missionActive = ["WALKING", "CAMERA_OPEN", "POINT_SAVED"].includes(journey.state);

  if (!story) {
    return <main className="culture-story is-missing">
      <HospesCompass size={88} label="Hospes" />
      <p>{tx("Este QR no tiene una historia todavía.")}</p>
      <Link to="/">{tx("Ir a I·GUIDE")}</Link>
    </main>;
  }

  const last = step >= story.bubbles.length - 1;
  const showEffect = step >= story.effectAt;

  function next() {
    if (!story || last) return;
    const upcoming = step + 1;
    if (upcoming === story.effectAt) sensoryFeedbackEngine.arrival();
    setStep(upcoming);
  }

  return (
    <main className="culture-story">
      {story.photo
        ? <img className="culture-backdrop culture-photo" src={story.photo} alt="" />
        : <div className="culture-backdrop" aria-hidden="true" />}
      <header className="culture-head">
        <Link to="/" className="culture-close" aria-label={tx("Cerrar")}>×</Link>
        <div>
          <strong>{story.title}</strong>
          <span>{story.place}</span>
        </div>
      </header>

      {showEffect && story.effect === "chains-to-doves" && <ChainsToDoves />}

      <section className="culture-talk">
        <div className="hospes-says">
          <HospesCompass size={58} label="Hospes" />
        <button type="button" className="culture-bubble" onClick={next} aria-live="polite">
          <p>{tx(story.bubbles[step])}</p>
          {!last && <small>{tx("Toca para seguir")} · {step + 1}/{story.bubbles.length}</small>}
        </button>
        </div>
        {last && (
          <div className="culture-actions">
            {missionActive
              ? <Link to="/journey">{tx("Volver a mi misión")}</Link>
              : story.next
                ? <Link to={story.next.path}>{tx(story.next.label)}</Link>
                : <Link to="/">{tx("Explorar más")}</Link>}
            {!missionActive && story.next && <Link to="/" className="is-ghost">{tx("Explorar más")}</Link>}
            {import.meta.env.MODE === "piloto" &&
              <Link to={"/comentarios?pantalla=q"} className="culture-feedback">{tx("Opinar sobre esta historia")}</Link>}
          </div>
        )}
      </section>
    </main>
  );
}

function ChainsToDoves() {
  return (
    <div className="culture-effect" aria-hidden="true">
      <svg className="culture-chain is-left" viewBox="0 0 120 40" width="150">
        <rect x="4" y="10" width="40" height="20" rx="10" fill="none" stroke="#c9ccd6" strokeWidth="6" />
        <rect x="36" y="10" width="40" height="20" rx="10" fill="none" stroke="#a8acb8" strokeWidth="6" />
      </svg>
      <svg className="culture-chain is-right" viewBox="0 0 120 40" width="150">
        <rect x="44" y="10" width="40" height="20" rx="10" fill="none" stroke="#a8acb8" strokeWidth="6" />
        <rect x="76" y="10" width="40" height="20" rx="10" fill="none" stroke="#c9ccd6" strokeWidth="6" />
      </svg>
      {[0, 1, 2, 3, 4, 5].map(i => (
        <svg key={i} className={"culture-dove d" + i} viewBox="0 0 64 40" width="56">
          <path d="M4 24 Q18 4 30 20 Q42 2 60 10 Q46 16 40 26 Q34 34 22 32 Q12 31 4 24 Z" fill="#fff" />
          <circle cx="44" cy="16" r="1.8" fill="#334" />
        </svg>
      ))}
    </div>
  );
}
