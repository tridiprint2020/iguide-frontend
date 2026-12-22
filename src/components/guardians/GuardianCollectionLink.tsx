import SeeCollectible from "./SeeCollectible";
import { ArrowRight, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import { useCollectibleCollection } from "../../hooks/useCollectibleCollection";
import { tx } from "../../i18n";
import "./Guardians.css";

export default function GuardianCollectionLink({ experienceId }: { experienceId?: string }) {
  const { guardians: collection, stickers } = useCollectibleCollection();
  const items = [...collection, ...stickers];
  const reward = experienceId ? items.find(item => item.experienceId === experienceId) : undefined;
  const collected = items.filter(item => item.collected).length;

  if (experienceId && !reward?.collected) return null;

  return (
    <>
      {/* Al cerrar la misión, la foto con el Guardián va primero: el GPS puede confirmar la llegada antes de verlo en AR. */}
      {reward && <SeeCollectible id={reward.id} name={reward.name} collected={reward.collected} primary/>}
      {/* Al salir del cierre, recuperar la colección guardada sin la redirección de la misión finalizada. */}
      <Link to="/guardianes" className="guardian-entry" reloadDocument={Boolean(experienceId)}>
        <span className="guardian-entry__icon" aria-hidden="true"><Sparkles size={24} /></span>
        <span className="guardian-entry__copy">
          <strong>{reward
            ? tx("{{name}} en tu colección", { name: tx(reward.name) })
            : tx("Mis coleccionables")}</strong>
          <span>{collected === 1
            ? tx("1 coleccionable obtenido")
            : tx("{{count}} coleccionables obtenidos", { count: collected })}</span>
        </span>
        <ArrowRight size={20} aria-hidden="true" />
      </Link>
    </>
  );
}
