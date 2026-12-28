import { useEffect, type CSSProperties } from "react";
import { getAllLocalityTiers, getLocalityProgress } from "../../engine/localityIndexEngine";
import { rememberLocalityTier } from "../../data/user";
import { localityMedals } from "../../data/localityMedals";
import type { UserProfile } from "../../types/user/user";
import { MISSION_GRADES } from "../../engine/missionPoints";
import { tx } from "../../i18n";
import "./LocalityIndexCard.css";

/** El camino de Visitante a Local de corazón, con las mismas medallas del marcador de Inicio. */
export default function LocalityIndexCard({ profile }: { profile: UserProfile }) {
  const progress = getLocalityProgress(profile);
  const tiers = getAllLocalityTiers();
  const at = progress.tierIndex;
  useEffect(() => rememberLocalityTier(at), [at]);
  // Las medallas están a la misma distancia, así que cada tramo se pinta con el avance de su nivel.
  const walked = progress.nextTier ? (at + progress.tierProgressPercent / 100) / (tiers.length - 1) * 100 : 100;
  const next = progress.nextTier && tx(progress.nextTier.label);
  const message = !next ? tx("Ya alcanzaste el máximo nivel de pertenencia.")
    : tx("Te faltan {{xp}} XP para convertirte en {{tier}}.", { xp: progress.remainingXp, tier: next });

  return <section className="locality">
    <header>
      <div>
        <span>{tx("¿Qué tan local eres?")}</span>
        <h2>{tx("Localómetro")}</h2>
      </div>
      <strong>{tx(progress.currentTier.label)}</strong>
    </header>

    <ol className="locality__path" style={{ "--walked": `${walked}%` } as CSSProperties}>
      {tiers.map((tier, index) => <li key={tier.id} aria-current={index === at ? "step" : undefined}
        className={index === at ? "is-here" : index < at ? "is-done" : undefined}>
        <span aria-hidden="true">{localityMedals[tier.id]}</span>
        {tx(tier.label)}
      </li>)}
    </ol>

    <div className="locality__next">
      <span aria-hidden="true">{progress.nextTier ? localityMedals[progress.nextTier.id] : "🎉"}</span>
      <div>
        <p>{message}</p>
        {progress.missing.table > 0 && <p>{tx("{{xp}} XP deben ser de lugares para comer y salir.", { xp: progress.missing.table })}</p>}
        {progress.missing.discovery > 0 && <p>{tx("{{xp}} XP deben ser de cultura, artesanía o naturaleza.", { xp: progress.missing.discovery })}</p>}
        <small>
          {progress.currentXp} {tx("XP acumulados")}
        </small>
      </div>
    </div>

    {/* Solo en la vista de prueba hasta que el canje exista y se confirme el permiso. */}
    {import.meta.env.VITE_VERCEL_ENV !== "production" && <p className="locality__prizes"><span aria-hidden="true">🎁</span>{tx("Muy pronto: cambia tus puntos por premios y, en ocasiones, por promociones de los locales. Tu Localómetro no baja.")}</p>}

    <details className="locality__scale">
      <summary>{tx("¿Cuánto vale cada misión?")}</summary>
      <ul>{MISSION_GRADES.map(grade => <li key={grade.id}>
        <span><b>{tx(grade.label)}</b><small>{tx(grade.example)}</small></span>
        <strong>{grade.points} XP</strong>
      </li>)}</ul>
      <p>{tx("Vale más lo que queda lejos, exige más esfuerzo o te enseña cultura. Cada lugar suma una sola vez, y ningún local puede comprar puntos.")}</p>
      <p>{tx("Las metas se ajustan solas a lo que hay para conocer. El nivel que ganaste no baja.")}</p>
    </details>
  </section>;
}
