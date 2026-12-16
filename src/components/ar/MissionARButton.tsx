import { ScanLine, Sparkle } from "lucide-react";
import { tx } from "../../i18n";
import "./MissionARButton.css";

type Props = {
  place: string;
  onClick: () => void;
  start?: boolean;
  waiting?: boolean;
};

export default function MissionARButton({place, onClick, start, waiting}: Props) {
  const label = waiting ? "Esperando GPS" : start ? "Iniciar misión en AR" : "Ver en AR";
  return (
    <button type="button" className="mission-ar" disabled={waiting} onClick={onClick}
      aria-label={tx(label) + " · " + place}>
      <span className="mission-ar__lens" aria-hidden="true"><ScanLine size={25}/><Sparkle size={10}/></span>
      <span>{waiting ? tx("GPS…") : start ? tx("Iniciar AR") : tx("Ver en AR")}</span>
    </button>
  );
}
