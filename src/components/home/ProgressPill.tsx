import { useEffect, useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import { getLocalityProgress } from "../../engine/localityIndexEngine";
import { rememberLocalityTier } from "../../data/user";
import { localityMedals } from "../../data/localityMedals";
import type { UserProfile } from "../../types/user/user";
import { tx } from "../../i18n";
import "./ProgressPill.css";

const SEEN_KEY = "iguide.xpVisto";

function gainedSince(xp: number): number {
  try {
    const seen = localStorage.getItem(SEEN_KEY);
    return seen === null ? 0 : Math.max(0, xp - (Number(seen) || 0));
  } catch { return 0; }
}

/** Marcador de juego: medalla del nivel, anillo hacia el siguiente, XP y lugares. El detalle vive en Perfil. */
export default function ProgressPill({ profile, visited, total }: { profile: UserProfile; visited: number; total: number }) {
  const locality = getLocalityProgress(profile);
  const xp = locality.currentXp;
  useEffect(() => rememberLocalityTier(locality.tierIndex), [locality.tierIndex]);
  // Si ganaste XP desde la última vez que viste Inicio, el marcador lo celebra una sola vez.
  const [gained] = useState(() => gainedSince(xp));
  useEffect(() => {
    try { localStorage.setItem(SEEN_KEY, String(xp)); } catch { /* Sin almacenamiento no hay celebración. */ }
  }, [xp]);
  return <Link to="/perfil" className={"progress-pill" + (gained ? " is-gain" : "")}
    aria-label={`${tx("Abrir mi progreso")}: ${tx(locality.currentTier.label)}, ${xp} XP, ${visited}/${total}`}>
    <span className="progress-pill__medal" aria-hidden="true" style={{ "--ring": `${locality.tierProgressPercent}%` } as CSSProperties}>
      <span>{localityMedals[locality.currentTier.id]}</span>
    </span>
    <span className="progress-pill__score" aria-hidden="true"><b>{xp} XP</b><small>{visited}/{total}</small></span>
    {gained > 0 && <span className="progress-pill__gain" aria-hidden="true">+{gained}</span>}
  </Link>;
}
