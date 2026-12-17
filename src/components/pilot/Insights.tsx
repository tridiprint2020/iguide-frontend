import {useState} from "react";
import {ChartNoAxesColumn, Download, RefreshCw} from "lucide-react";
import {getExperienceById} from "../../repository/catalogRepository";
import {downloadJson} from "./owner";
import {summarize} from "./results";
import type {Ticket} from "./reportScreen";

function Ranking({title,values,total}:{title:string;values:{name:string;count:number}[];total:number}){
  return <section>
    <h2>{title}</h2>
    {values.filter(v=>v.count>0).map(({name,count})=><div className="result-bar" key={name}>
      <span>{name}</span><strong>{count} / {total}</strong>
      <progress max={total} value={count} aria-label={name}/>
    </div>)}
    {!values.some(v=>v.count>0)&&<p>Sin respuestas todavía.</p>}
  </section>;
}
type Props={items:Ticket[];refresh:()=>void;inspect:(screen:string,version:string)=>void};
export default function Insights({items,refresh,inspect}:Props){
  const [version,select]=useState("");
  const versions=[...new Set(items.map(t=>t.version))];
  const chosen=items.filter(t=>!version||t.version===version);
  const data=summarize(chosen,id=>getExperienceById(id)?.title.replaceAll("`","’"));
  function exportCounts(){
    downloadJson("resultados_"+(version||"todas"),{version:version||"todas",
      unidad:"Informes voluntarios. Un lugar cuenta una vez por etapa e informe.",
      respuestas:data.reports,conActividad:data.shared,favoritas:data.liked,facilidad:data.difficulty,
      funcionesUsadas:data.used,pendientesPorPantalla:data.problems,
      destinos:data.places.map(p=>({lugar:p.name,codigo:p.id,fichas:p.views,inicios:p.starts,llegadas:p.arrivals})),
      referenciasOmitidas:data.unknown});
  }
  return <div className="pilot-results">
    <div className="studio-tools">
      <label>Versión
        <select value={version} onChange={e=>select(e.target.value)}>
          <option value="">Todas las versiones</option>
          {versions.map(v=><option key={v}>{v}</option>)}
        </select>
      </label>
      <button type="button" className="subtle" onClick={refresh}><RefreshCw size={16}/>Actualizar</button>
      <button type="button" disabled={!chosen.length} onClick={exportCounts}><Download size={16}/>Exportar totales</button>
    </div>
    <div className="result-totals">
      <div><b>{data.reports}</b>Respuestas</div><div><b>{data.shared}</b>Con actividad</div>
      <div><b>{data.total}</b>Llegadas</div><div><b>{data.pending}</b>Pendientes</div>
    </div>
    {!data.reports&&<section className="studio-empty"><ChartNoAxesColumn size={30}/>
      <h2>Listo para la primera prueba</h2>
      <p>Pide que respondan «Mi prueba». En Sugerencias, pega el mensaje completo de WhatsApp. Los informes guardados en esta PC aparecen al actualizar.</p>
    </section>}
    {!!data.reports&&<>
      <section className="result-destinations">
        <h2>Destinos por llegadas</h2>
        <p>Solo se suma una llegada cuando la app confirma la misión por GPS y el visitante comparte la actividad. Abrir una ficha o empezar una misión se cuenta aparte.</p>
        {data.places.length?<table>
          <thead><tr><th>Lugar</th><th>Fichas</th><th>Inicios</th><th>Llegadas</th></tr></thead>
          <tbody>{data.places.map(row=><tr key={row.id}><th scope="row">{row.name}</th>
            <td>{row.views}</td><td>{row.starts}</td><td><strong>{row.arrivals}</strong></td></tr>)}</tbody>
        </table>:<p>Aún no hay lugares compartidos en esta selección.</p>}
        {data.unknown>0&&<p>Referencias fuera del catálogo excluidas · {data.unknown}</p>}
        <small>Un lugar suma una vez por etapa e informe, hasta diez por etapa. El conteo puede comenzar a mitad de una visita. Los mensajes se pueden editar y una persona puede enviar varias pruebas. Usa estos datos solo para mejorar la experiencia.</small>
      </section>
      <div className="studio-grid">
        <Ranking title="Lo que más gustó" values={data.liked} total={data.reports}/>
        <Ranking title="Facilidad de uso" values={data.difficulty} total={data.reports}/>
      </div>
      <Ranking title="Funciones utilizadas" values={data.used} total={data.shared}/>
    </>}
    {!!data.pending&&<section className="result-issues">
      <h2>Qué revisar primero</h2>
      <p>Abre los pendientes de cada pantalla para leer los comentarios y revisar las fichas.</p>
      {data.problems.map(row=><button type="button" key={row.screen} className="subtle" onClick={()=>inspect(row.screen,version)}>
        {row.name} <strong>{row.count} →</strong>
      </button>)}
    </section>}
  </div>;
}
