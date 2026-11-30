import { useSyncExternalStore } from "react";
import { Heart, MessageCircleHeart, Repeat2 } from "lucide-react";
import { getFavorite, getFavoriteReactions, togglePlaceReaction } from "../data/user";
import { tx } from "../i18n";
import "./PlaceReactions.css";

const options = [
  { id: "loved", label: "Me encantó", Icon: Heart },
  { id: "recommended", label: "Recomiendo", Icon: MessageCircleHeart },
  { id: "must_try", label: "Repetir", Icon: Repeat2 },
] as const;

function subscribe(listener: () => void) {
  window.addEventListener("iguide-user-updated", listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener("iguide-user-updated", listener);
    window.removeEventListener("storage", listener);
  };
}

export function PlaceReactions({ experienceId }: { experienceId: string }) {
  const selection = useSyncExternalStore(subscribe, () => getFavoriteReactions(getFavorite(experienceId)).join(","), () => "");
  return <div role="group" aria-label={tx("Tu opinión del lugar")} className="place-reactions" data-export-ignore="true">
    {options.map(({ id, label, Icon }) => <button key={id} type="button"
      aria-pressed={selection.split(",").includes(id)} onClick={() => togglePlaceReaction(experienceId, id)}>
      <Icon size={17} aria-hidden="true" /><span>{tx(label)}</span>
    </button>)}
  </div>;
}
