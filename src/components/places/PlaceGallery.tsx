import { useState } from "react";
import { extraPhotos } from "../../engine/clientPerks";
import { tx } from "../../i18n";
import type { Experience } from "../../types/experience";
import PlaceCoverImage from "./PlaceCoverImage";
import "./PlaceGallery.css";

/** Solo aparece en las portadas con licencia libre, que exigen nombrar al autor. */
function PhotoCredit({ place: { coverCredit: credit } }: { place: Experience }) {
  if (!credit) return null;
  return <p className="place-gallery__credit">
    {tx("Foto:")} <a href={credit.sourceUrl} target="_blank" rel="noopener noreferrer">{credit.author}</a>
    {" · "}<a href={credit.licenseUrl} target="_blank" rel="noopener noreferrer">{credit.license}</a>
    {credit.cropped && ` · ${tx("recortada")}`}
  </p>;
}

/** La portada de siempre; si el cliente tiene más fotos, se deslizan con el dedo. */
export default function PlaceGallery({ place }: { place: Experience }) {
  const [broken, setBroken] = useState<string[]>([]);
  const photos = extraPhotos(place).filter(src => !broken.includes(src));
  if (!photos.length) return <>
    <PlaceCoverImage place={place} matchPublishedFrame style={{ margin: "12px 0" }} />
    <PhotoCredit place={place} />
  </>;
  return <figure className="place-gallery">
    <div className="place-gallery__strip" tabIndex={0} role="group" aria-label={tx("Fotos de {{place}}", { place: place.title })}>
      <PlaceCoverImage place={place} matchPublishedFrame />
      {photos.map((src, i) => <img key={src} src={src} loading="lazy" alt={tx("{{place}}, foto {{n}}", { place: place.title, n: i + 2 })}
        onError={() => setBroken(list => [...list, src])} />)}
    </div>
    <figcaption>{tx("Desliza para ver {{n}} fotos", { n: photos.length + 1 })}</figcaption>
  </figure>;
}
