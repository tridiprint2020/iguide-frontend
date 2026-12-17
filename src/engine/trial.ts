import {limit, validActivity, type Activity, type Stage} from "../../server/survey.mjs";

// Una prueba por pestaña y versión. Los conjuntos no conservan orden de visita ni repeticiones.
const key="iguide.trial.v1";
const version=import.meta.env?.VITE_PILOT_REVISION||"local";
const features = {photo:0, figures:1, hospes:2, map:3, plan:4, listings:5, missions:6, beacon:7};
type Trial = {version:string; id:string; activity:Activity; full:boolean};

export function readTrial():Trial|null{
  try {
    const s=JSON.parse(sessionStorage.getItem(key)??"null");
    if(s?.version===version && typeof s.id==="string" && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(s.id)
      && typeof s.full==="boolean" && validActivity(s.activity))return s;
  } catch { /* El almacenamiento puede estar desactivado. */ }
  return null;
}
function write(trial:Trial){
  try{sessionStorage.setItem(key,JSON.stringify(trial));return true}
  catch{return false}
}
export function startTrial(){
  return write({version,id:crypto.randomUUID(),activity:{views:[],starts:[],arrivals:[],used:[]},full:false});
}
export function stopTrial(){
  try{sessionStorage.removeItem(key);return true}catch{return false}
}

export function noteTrial(...event:[keyof typeof features]|[Stage,string]){
  const trial=readTrial();
  if(!trial)return;
  const {activity}=trial;
  const feature=event.length===1 ? event[0] : event[0]==="views"?"listings":"missions";
  if(event.length===2){
    const [stage,id]=event;
    if(!/^[A-Z]{3}-\d{4}$/.test(id))return;
    const places=activity[stage];
    if(!places.includes(id)){
      if(places.length>=limit)trial.full=true;
      else{places.push(id);places.sort()}
    }
  }
  if(!activity.used.includes(features[feature])){
    activity.used.push(features[feature]);
    activity.used.sort((a,b)=>a-b);
  }
  write(trial);
}
