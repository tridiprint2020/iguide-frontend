import { Moon, Sun } from "lucide-react";
import { tx } from "../i18n";
import { useSkin } from "../styles/skin";

const options = [
  { value: "oscuro", label: "Oscuro", Icon: Moon },
  { value: "claro", label: "Claro", Icon: Sun },
] as const;

export default function SkinToggle() {
  const [skin, setSkin] = useSkin();
  return (
    <div className="skin-toggle" role="group" aria-label={tx("Estilo de la aplicación")}>
      {options.map(({ value, label, Icon }) => (
        <button type="button" key={value} aria-pressed={skin === value}
          onClick={() => setSkin(value)} aria-label={tx(label)} title={tx(label)}>
          <Icon size={17} aria-hidden="true" />
          <span>{tx(label)}</span>
        </button>
      ))}
    </div>
  );
}
