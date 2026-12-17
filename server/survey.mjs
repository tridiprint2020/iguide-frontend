// Contrato de la prueba. El panel y el servidor solo interpretan líneas en este orden.
export const features = [
  ["Foto AR","AR photo"],["Guardianes y stickers","Guardians and stickers"],
  ["Hospes","Hospes"],["Mapa","Map"],["Itinerario","Itinerary"],
  ["Fichas","Listings"],["Misiones","Missions"],["Faro AR","AR beacon"],
];
export const choices = [...features,["Otra función","Another feature"],["Nada aún","Nothing yet"]];
export const ease = [["Fácil","Easy"],["Regular","So-so"],["Difícil","Difficult"]];
export const stages = ["views","starts","arrivals"];
export const limit = 10;
const headings = [
  ["Lo mejor","Best part"],["Facilidad","Ease of use"],["Uso","Activity"],
  ["Fichas","Listings"],["Misiones","Missions"],["Llegadas","Arrivals"],["Comentario","Comment"],
];
const place = /^[A-Z]{3}-\d{4}$/;
export function validActivity(a) {
  if (!a || !Array.isArray(a.used) || a.used.length>features.length ||
    !a.used.every(i=>Number.isInteger(i)&&i>=0&&i<features.length) || new Set(a.used).size!==a.used.length) return false;
  return stages.every(key=>Array.isArray(a[key]) && a[key].length<=limit &&
    a[key].every(id=>typeof id==="string" && place.test(id)) && new Set(a[key]).size===a[key].length);
}

export function formatSurvey({favorite,difficulty,activity,comment},en) {
  const i=en?1:0;
  const line=(n,value)=>headings[n][i]+" · "+value;
  const list=values=>values.join(", ")||"—";
  const parts=[line(0,choices[favorite][i]),line(1,ease[difficulty][i])];
  if(activity){
    parts.push(line(2,list(activity.used.map(n=>features[n][i]))));
    stages.forEach((key,j)=>parts.push(line(j+3,list(activity[key]))));
  }
  if(comment.trim())parts.push(line(6,comment.trim().replace(/\s+/g," ")));
  return parts.join("\n");
}

export function parseSurvey(message,en) {
  if(typeof message!=="string"||message.length>700)return null;
  const i=en?1:0;
  const lines=message.split("\n");
  const read=n=>{
    const prefix=headings[n][i]+" · ";
    return lines[0]?.startsWith(prefix)?lines.shift().slice(prefix.length):null;
  };
  const index=(values,v)=>values.findIndex(pair=>pair[i]===v);
  const favorite=index(choices,read(0)),difficulty=index(ease,read(1));
  if(favorite<0||difficulty<0)return null;
  const list=v=>v==="—"?[]:v?.split(", ")??null;
  const used=list(read(2));
  let activity=null;
  if(used){
    activity={used:used.map(s=>index(features,s)),views:list(read(3)),starts:list(read(4)),arrivals:list(read(5))};
    if(!validActivity(activity))return null;
  }
  const result={favorite,difficulty,activity,comment:read(6)??""};
  if(lines.length || formatSurvey(result,en)!==message)return null;
  return result;
}
