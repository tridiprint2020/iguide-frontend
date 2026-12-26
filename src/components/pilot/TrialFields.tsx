import {choices, ease, features, stages, limit} from "../../../server/survey.mjs";
import {readTrial} from "../../engine/trial";
import {getExperienceById} from "../../repository/catalogRepository";

type Props={
  en:boolean; busy:boolean; trial:ReturnType<typeof readTrial>;
  favorite:number; difficulty:number; include:boolean;
  change:(field:"favorite"|"difficulty"|"include",value:number)=>void;
};
const labels={views:["Fichas","Listings"],starts:["Misiones iniciadas","Missions started"],arrivals:["Llegadas","Arrivals"]};

export default function TrialFields({en,busy,trial,favorite,difficulty,include,change}:Props){
  const i=en?1:0;
  const tr=(es:string,english:string)=>en?english:es;
  return <fieldset disabled={busy} className="trial-fields">
    <label>{tr("¿Qué te gustó más?","What did you like best?")}
      <select required value={favorite<0?"":favorite} onChange={e=>change("favorite",Number(e.target.value))}>
        <option value="" disabled>{tr("Elige una opción","Choose one")}</option>
        {choices.map((pair,index)=><option key={index} value={index}>{pair[i]}</option>)}
      </select>
    </label>
    <span id="trial-ease">{tr("¿Cómo te resultó usar la app?","How easy was it to use the app?")}</span>
    <div role="group" aria-labelledby="trial-ease" className="trial-ease">
      {ease.map((pair,index)=><button type="button" key={index} aria-pressed={difficulty===index}
        onClick={()=>change("difficulty",index)}>{pair[i]}</button>)}
    </div>
    {trial?<div className="trial-share">
      <label><input type="checkbox" checked={include} onChange={e=>change("include",Number(e.target.checked))}/>
        {tr("Incluir mi actividad y lugares","Include my activity and places")}</label>
      <small>{tr("Es opcional. Los códigos indican qué lugares viste y a cuáles llegaste. Sin coordenadas ni fotos.",
        "Optional. Codes show which listings you viewed and where you arrived. No coordinates or photos.")}</small>
      {include&&<div className="trial-preview">
        <strong>{tr("Se incluirá en tu informe","Included in your report")}</strong>
        <p>{trial.activity.used.map(f=>features[f][i]).join(" · ")||tr("Sin actividad","No activity")}</p>
        {stages.map(k=>trial.activity[k].length>0&&<p key={k}><b>{labels[k][i]}</b>{" · "}
          {trial.activity[k].map(id=>(getExperienceById(id)?.title.replaceAll("`","’")??id)+" ("+id+")").join(", ")}</p>)}
        {trial.full&&<p role="status">{tr("Muestra hasta "+limit+" lugares por categoría.","Up to "+limit+" places per category.")}</p>}
      </div>}
    </div>:<small>{tr("Solo tus respuestas. Si quieres contar el uso, entra en Perfil → ¿Qué puedo probar? antes de explorar.",
      "Answers only. To count activity, go to Profile → What can I try? before exploring.")}</small>}
  </fieldset>;
}
