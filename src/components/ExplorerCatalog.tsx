import SponsoredTag from "./places/SponsoredTag";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { catalog } from "../data/catalog";
import { isVerifiedHuarique } from "../engine/huariqueEngine";
import { browseCategories, readBrowseTypes } from "../engine/navigationPolicy";
import type { Experience } from "../types/experience";
import { tx } from "../i18n";
import { usePlaceCoverImage } from "../hooks/usePlaceCover";
import "./ExplorerCatalog.css";
const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase().replace(/[`'’]/g, "");
// «¿No está?» solo existe en la versión web, donde «Opinar» recibe propuestas.
const canPropose = import.meta.env.VITE_PILOT_WEB === "1";

export default function ExplorerCatalog() {
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const types = readBrowseTypes(params);
  const q = params.get("q") ?? "";
  const huariques = params.get("huariques") === "1";
  function update(key: string, value: string) {
    const next = new URLSearchParams(params); if (value) next.set(key,value); else next.delete(key);
    setParams(next, { replace:true });
  }
  const entries = catalog.filter(item => item.isActive !== false && (!types.length || types.includes(item.type)) &&
    (!huariques || isVerifiedHuarique(item)) && plain(`${item.title} ${item.description} ${tx(item.description ?? "")}`).includes(plain(q.trim())));
  const wanted = q.trim();
  return <section className="explorer-catalog" aria-label={tx("Explorar por categoría")}>
    <h1>{tx("Descubre Huancayo")}</h1><p>{tx("Elige una categoría y encuentra tu próxima experiencia.")}</p>
    <label>{tx("Buscar lugares")}<input type="search" value={q} placeholder={tx("Escribe un nombre o un antojo")} onChange={event => update("q",event.target.value)} /></label>
    <div className="explorer-categories">{browseCategories.map(([type,label]) => <button key={type} aria-pressed={types.includes(type)}
      onClick={() => update("types",(types.includes(type) ? types.filter(value=>value!==type) : [...types,type]).join(","))}>{tx(label)}</button>)}
      <button aria-pressed={huariques} onClick={() => update("huariques", huariques ? "" : "1")}>{tx("Huariques")}</button>
      <button onClick={() => setParams({}, {replace:true})}>{tx("Limpiar filtros")}</button>
    </div>
    {!entries.length && <p role="status">{tx("No hay lugares con estos filtros.")}</p>}
    {!entries.length && canPropose && wanted.length >= 3 && <Link className="explorer-propose"
      to={"/comentarios?" + new URLSearchParams({ propuesta: "lugar", nombre: wanted.slice(0, 80) }).toString()}>
      {tx("¿No está «{{name}}»? Propónlo y lo evaluamos", { name: wanted.slice(0, 40) })} →</Link>}
    <div className="explorer-catalog-grid">{entries.map(item => <CatalogCard key={item.experienceId} experience={item} from={location.pathname+location.search} />)}</div>
  </section>;
}
function CatalogCard({experience,from}: {experience:Experience;from:string}) {
  const { src: photo, onError } = usePlaceCoverImage(experience);
  return <Link className="explorer-catalog-card" to={`/expedition/${experience.slug}`} state={{from}}>
    {photo ? <img src={photo} alt="" loading="lazy" onError={onError} /> : <div className="explorer-catalog-photo">{tx("Foto del lugar pendiente")}</div>}
    <div><h2>{experience.title}</h2><SponsoredTag place={experience} /><p>{experience.description}</p><span>{tx("Ver detalles")} →</span></div>
  </Link>;
}
