import { useState } from "react";
import { ArrowUpRight, ShoppingBasket, BookOpen, CalendarDays, ChevronDown, MapPin, MapPinned, MessageCircle, Store } from "lucide-react";
import { references, towns, type Kind, type Town, type Entry } from "../../data/hospesRegion";
import { areas, entriesFor, mapLink, months, townKeys, weekdays, type Selection } from "../../engine/hospesRegion";
import "./Region.css";

const categories = [
  ["market", ShoppingBasket, "Mercados", "Markets"], ["festival", CalendarDays, "Fiestas", "Festivals"],
  ["word", MessageCircle, "Léxico", "Words"], ["town", MapPinned, "Costumbres", "Customs"],
] as const;
const initial:Selection={kind:"market"};
const target={target:"_blank",rel:"noopener noreferrer",referrerPolicy:"no-referrer"} as const;
type Language=0|1;

function Note({entry:r,i,select}:{entry:Entry;i:Language;select:(s:Selection)=>void}){
  const town=towns[r.town];
  const calendar=r.kind==="festival";
  const market=r.kind==="market";
  const when=r.date?.[i] ?? r.week?.map(w=>weekdays[i][w]).join(" · ");
  const related:Kind[]=["market","festival"];
  return <article className="local-note" data-entry={r.id}>
    <div className="local-label">
      <span>{town.name}{town.province!==town.name && " · "+town.province}</span>
      {when ? <b>{when}</b> : market ? <b>{i?"Market":"Mercado"}</b>:null}
    </div>
    <h3>{r.name[i]}</h3>
    {r.address && <div className="local-address"><MapPin size={15}/>{r.address[i]}</div>}
    <p>{r.body[i]}</p>
    {r.question && <div className="local-question">
      <b>{i?"Ask the vendor in Spanish":"Pregunta en el puesto"}</b>
      <span lang="es">{r.question[0]}</span>
      {i===1 && <small>{r.question[1]}</small>}
    </div>}
    {r.kind==="town" && <div className="local-related">
      {related.filter(kind=>entriesFor({town:r.town,kind}).length).map(kind=>
        <button type="button" key={kind} onClick={()=>select({kind,town:r.town})}>
          {kind==="festival"?(i?"See festivals":"Ver fiestas"):(i?"Explore markets":"Ver mercados")} →
        </button>)}
    </div>}
    <div className="local-maps">
      {r.pin && <a href={mapLink(r.town,r)} {...target}><Store size={17}/>
        {r.week ? (i?"Market landmark":"Mercado de referencia") : (i?"View market":"Ver mercado")} <ArrowUpRight size={15}/></a>}
      {r.kind!=="word" && <a href={mapLink(r.town)} {...target}>
        <MapPin size={17}/>{town.plaza} <ArrowUpRight size={15}/></a>}
    </div>
    {calendar && <small>{i?"The square is a landmark. Check the venue or route.":"La plaza sirve para orientarte. Confirma la sede o el recorrido."}</small>}
    <details>
      <summary><BookOpen size={15}/>{i?"Sources":"Fuentes"}<ChevronDown size={15}/></summary>
      {r.refs.map(k=><a key={k} href={references[k].url} {...target}>{references[k].title} ↗</a>)}
      {market && <small>{i?"The map and food ideas are for orientation. Entrances, accessibility and stock have not been checked in person.":"El mapa y los ingredientes son orientativos. Falta comprobar en persona la entrada, la accesibilidad física y la oferta del día."}</small>}
    </details>
  </article>;
}

export function Region({english,query,compact=false}:{english:boolean;query?:Selection;compact?:boolean}) {
  const i=english?1:0;
  const tr=(es:string,en:string)=>english?en:es;
  const [view,setView]=useState<Selection>(query??initial);
  const [max,limit]=useState(4);
  const [show,expand]=useState(!compact || !!query);
  const choose=(s:Selection)=>{
    setView(s);limit(4);expand(true);
  };
  const rows=entriesFor(view);
  const fair=view.kind==="market", festivals=view.kind==="festival";
  const scope=view.town ? towns[view.town] : null;
  const intentQuery=view.ids!==undefined;
  const period=view.day ?? (view.fairs?-1:"");
  const label={
    market:tr("Del mercado al plato","From market to plate"),
    festival:tr("El año de las fiestas","A year of celebrations"),
    word:tr("Así se habla por aquí","Words you’ll hear"),
    town:tr("De plaza en plaza","From square to square"),
  }[view.kind];
  return <section className="region" aria-label={tr("Guía regional de Hospes","Hospes regional guide")}>
    <div className="local-top">
      <div>
        <div className="local-kicker">HOSPES <span>·</span> {tr("GUÍA LOCAL","LOCAL GUIDE")}</div>
        <h2>{label}</h2>
      </div>
      {compact && <button type="button" className="local-toggle" aria-expanded={show} aria-controls="local-body" onClick={()=>expand(!show)}>
        {show?tr("Ocultar","Hide"):tr("Explorar","Explore")}<ChevronDown size={17}/></button>}
    </div>
    <nav className="local-tabs" aria-label={tr("Explora por tema","Explore by topic")}>
      {categories.map(([kind,Icon,es,en])=>
        <button type="button" key={kind} aria-pressed={show && view.kind===kind}
          onClick={()=>choose({kind,town:view.town})}><Icon size={18}/>{tr(es,en)}</button>)}
    </nav>
    <div id="local-body" hidden={!show}>
      <div className="local-filters">
        <label>{tr("Localidad","Town")}
          <select value={view.town??""} onChange={e=>choose({...view,ids:undefined,town:e.target.value as Town || undefined})}>
            <option value="">{tr("Todas las localidades","All towns")}</option>
            {areas.map((a,j)=><optgroup label={a[i]} key={j}>
              {townKeys.filter(t=>towns[t].area===j).map(k=>
                <option value={k} key={k}>{towns[k].name}{k==="yau"?" · Jauja":k==="nah"?" · Tayacaja":""}</option>)}
            </optgroup>)}
          </select>
        </label>
        {fair && <label>{tr("Día de feria","Market day")}
          <select value={period} onChange={e=>{
            const v=e.target.value;
            choose({kind:"market",town:view.town,fairs:v!=="",day:v==="" || v==="-1"?undefined:Number(v)});
          }}>
            <option value="">{tr("Mercados y ferias","Markets and fairs")}</option>
            <option value="-1">{tr("Solo ferias","Fairs only")}</option>
            {[1,2,3,4,5,6,0].map(w=><option key={w} value={w}>{weekdays[i][w]}</option>)}
          </select>
        </label>}
        {festivals && <label>{tr("Mes","Month")}
          <select value={view.month??""} onChange={e=>choose({kind:"festival",town:view.town,month:+e.target.value||undefined})}>
            <option value="">{tr("Todo el año","All year")}</option>
            {months[i].map((m,j)=><option value={j+1} key={m}>{m}</option>)}
          </select>
        </label>}
      </div>
      <div className="local-results">
        <span role="status">{rows.length} {tr(rows.length===1?"ficha":"fichas", rows.length===1?"entry":"entries")}{intentQuery && tr(" · Tu consulta"," · Your question")}</span>
        {(intentQuery||view.town||view.fairs||view.month) && <button type="button" onClick={()=>choose({kind:view.kind})}>{tr("Ver todo","Show all")}</button>}
      </div>
      <p className="local-context">{fair?
        tr("Los días de feria son tradicionales. Consulta los cambios de calle u horario. Los ingredientes son ideas para preguntar en el puesto.",
          "Fair days are traditional. Check for changes to streets and hours. Ingredients are suggestions to ask about.") :
        festivals?tr("Calendario tradicional. Las fechas móviles pueden caer en distintos meses. Confirma el programa local antes de viajar.",
          "Traditional calendar. Movable dates can fall in different months. Confirm the local programme before travelling."):
        view.kind==="word"?tr("Voces del valle y del mercado. Algunas se usan en otras regiones del Perú.","Words from the valley and its markets. Some are also used elsewhere in Peru."):
          tr("La plaza de cada pueblo abre en Google Maps. Los pines sirven de referencia y no activan misiones.","Each square opens in Google Maps. The pins are landmarks and do not start missions.")}</p>
      {rows.length===0 && <div className="local-none">
        <p>{tr("Aún no hay fichas con esos filtros. Prueba otro día o revisa las localidades cercanas.","No entries match those filters yet. Try another day or browse nearby towns.")}</p>
        {scope && view.town && <button type="button" onClick={()=>choose({kind:"town",town:view.town})}>{tr("Conocer","Explore")} {scope.name} →</button>}
      </div>}
      <div className="local-cards">
        {rows.slice(0,max).map(r=><Note key={r.id} entry={r} i={i} select={s=>{
          choose(s);document.querySelector(".region")?.scrollIntoView({block:"start"});
        }}/>)}
      </div>
      {rows.length>max && <button type="button" className="local-more" onClick={()=>limit(max+6)}>
        {tr("Ver más","Show more")} · {max}/{rows.length} <ChevronDown size={17}/></button>}
    </div>
  </section>;
}
