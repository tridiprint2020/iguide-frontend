import { Polyline, Tooltip } from "react-leaflet";
import { getAppLanguage } from "../../i18n";
import { sundayFair, sundayFairLine } from "../../data/sundayFair";

/** Línea de la Feria Dominical: solo aparece los domingos (hora de Huancayo). */
export default function SundayFairLayer({ now = new Date() }: { now?: Date }) {
  const line = sundayFairLine(now);
  if (!line) return null;
  const en = getAppLanguage() === "en" ? 1 : 0;
  return (
    <Polyline
      positions={line}
      pathOptions={{ color: "#D80097", weight: 9, opacity: 0.9, lineCap: "round", dashArray: "14 10" }}
    >
      <Tooltip sticky>
        <strong>{sundayFair.name[en]}</strong>
        <br />
        {sundayFair.note[en]}
      </Tooltip>
    </Polyline>
  );
}
