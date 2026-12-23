import type { WalkInstruction } from "../../engine/arWalkGuide";
import { formatArDistance } from "../../engine/arGeoEngine";
import { tx } from "../../i18n";

const LABELS: Record<WalkInstruction, string> = {
  orient: "Camina unos pasos y te oriento",
  straight: "Tu destino queda al frente",
  left: "Tu destino queda a la izquierda",
  right: "Tu destino queda a la derecha",
  back: "Tu destino queda atrás",
};

/**
 * «Camina y te guío»: la flecha apunta respecto de tu caminata (GPS), no de la brújula.
 * El faro aparece cerca, cuando la brújula ya quedó corregida.
 */
export function ArWalkArrow({ instruction, relativeDegrees, title, distanceMeters, learning }: {
  instruction: WalkInstruction;
  relativeDegrees: number | null;
  title: string;
  distanceMeters: number;
  /** Cerca del destino pero sin certeza: aún se está midiendo la brújula. */
  learning: boolean;
}) {
  const angle = relativeDegrees ?? 0;
  return (
    <section className="ar-walk" role="status" aria-live="polite">
      <div className={"ar-walk-dial" + (instruction === "orient" ? " is-orient" : "")} aria-hidden="true">
        {instruction === "orient" ? (
          <svg viewBox="0 0 64 64" width="64" height="64">
            <circle cx="22" cy="44" r="5" fill="currentColor" opacity=".45" />
            <circle cx="32" cy="32" r="5" fill="currentColor" opacity=".7" />
            <circle cx="42" cy="20" r="5" fill="currentColor" />
          </svg>
        ) : (
          <svg viewBox="0 0 64 64" width="72" height="72" style={{ transform: `rotate(${angle}deg)` }}>
            <path d="M32 6 L52 34 L38 34 L38 58 L26 58 L26 34 L12 34 Z" fill="currentColor" />
          </svg>
        )}
      </div>
      <div className="ar-walk-text">
        <strong>{tx(LABELS[instruction])}</strong>
        <span>{title} · {formatArDistance(distanceMeters)}</span>
        {learning && <small>{tx("Sigue caminando: el faro se enciende cuando esté seguro.")}</small>}
        {distanceMeters >= 1500 && <small className="ar-walk-joke">{tx("«Aquicito nomás»… como diría un huancaíno. 😄")}</small>}
      </div>
    </section>
  );
}
