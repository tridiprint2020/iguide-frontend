import {parseSurvey} from "../../../server/survey.mjs";
const labels: Record<string,[string,string]> = {
  inicio:["Inicio","Home"],perfil:["Perfil","Profile"],explorer:["Explorar","Explore"],mapa:["Mapa","Map"],
  favoritos:["Favoritos","Favorites"],guardianes:["Colección","Collection"],itinerario:["Itinerario","Itinerary"],
  hospes:["Hospes","Hospes"],expedition:["Ficha del lugar","Listing"],journey:["Misión","Mission"],
  grupo:["Grupos","Groups"],"memory-cards":["Recuerdos","Memories"],ar:["Cámara AR","AR camera"],
  privacidad:["Privacidad","Privacy"],q:["Historia QR","QR story"],ruta:["Ruta de sellos","Stamp trail"],otra:["Otra pantalla","Other screen"],
};
export function screenKey(route:string) {
  if (route==="invita") return "expedition";
  return Object.hasOwn(labels,route)?route:"otra";
}
export function reportScreen(route:string,en:boolean) {
  return labels[screenKey(route)][en?1:0];
}

export const kinds = {
  error: ["Algo falló", "Something broke"],
  dato: ["Dato incorrecto", "Wrong information"],
  idea: ["Tengo una idea", "An idea"],
  prueba: ["Mi prueba","My trial"],
} as const;
export type Kind = keyof typeof kinds;
export type Report = {
  id: string; version: string; language: "es"|"en"; kind: Kind; screen: string;
  place?: string; message: string;
};
export type Ticket = Report & { at:string; phase:"new"|"working"|"done"; imported?:boolean };
export const phases = { new:"Nuevos", working:"En revisión", done:"Resueltos" };

export function reportLabel(version:string,screen:string,en:boolean) {
  return "I·GUIDE "+version+" · "+reportScreen(screen,en)+" · "+(en?"EN":"ES");
}
export function reportText(item: Report, name?:string) {
  const en=item.language==="en";
  return [
    reportLabel(item.version,item.screen,en),
    [kinds[item.kind][en?1:0],item.place,name?.replaceAll("`","’")].filter(Boolean).join(" · "),
    item.message.trim(),
    "#IG-"+(item.kind==="prueba"?item.id:item.id.slice(0,8)).toUpperCase(),
  ].join("\n");
}

// El texto copiado por el visitante se puede pegar una sola vez en la bandeja local.
export async function parseReportText(raw:string):Promise<Report> {
  const [header,detail,...lines]=raw.trim().replaceAll("\r","").split("\n");
  const m=/^I[.·]GUIDE (2\.0-[a-z0-9.-]{1,30}) · (.+) · (ES|EN)$/.exec(header);
  const language=m?.[3]==="EN"?"en":"es";
  const i=language==="en"?1:0;
  const screen=Object.keys(labels).find(k=>labels[k][i]===m?.[2]);
  const [caption,place]=detail?.split(" · ")??[];
  const kind=(Object.keys(kinds) as Kind[]).find(k=>kinds[k][i]===caption);
  const receipt=lines.at(-1)?.trim();
  if(kind==="prueba"){
    const id=receipt?.slice(4).toLowerCase();
    if(!m || screen!=="inicio" || place!==undefined || !receipt?.startsWith("#IG-") ||
      !id || !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(id))throw Error("Falta el código de la prueba");
    const message=lines.slice(0,-1).join("\n").trim();
    if(!parseSurvey(message,language==="en"))throw Error("Prueba incompleta");
    return {id,version:m[1],language,kind,screen,message};
  }
  const code=receipt&&/^#IG-[A-F0-9]{8}$/.test(receipt)?lines.pop()!.trim():"";
  const message=lines.join("\n").trim();
  if(!m||!screen||!kind||message.length<3||message.length>700||
    (place!==undefined&&!/^[A-Z]{3}-\d{4}$/.test(place))) throw Error("Formato desconocido");
  const hash = await crypto.subtle.digest("SHA-256",new TextEncoder().encode(
    JSON.stringify([m[1],language,kind,screen,place,message,code])));
  const hex=Array.from(new Uint8Array(hash).slice(0,16),b=>b.toString(16).padStart(2,"0")).join("");
  const id=[code?code.slice(4).toLowerCase():hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join("-");
  return {id,version:m[1],language,kind,screen,message,...(place?{place}:{})};
}

export function whatsappReport(phone:string,item:Report,name?:string){
  if(!/^[1-9]\d{7,14}$/.test(phone))return null;
  const params=new URLSearchParams({text:reportText(item,name)});
  return "https://wa.me/"+phone+"?"+params.toString().replaceAll("+","%20");
}

// Correo de sugerencias. El asunto lleva el tipo y el código #IG para buscarlos y agruparlos en Gmail.
export const validEmail=(address:string)=>/^[^@\s?&#]+@[^@\s?&#]+\.[a-z]{2,}$/i.test(address);
export function reportSubject(item:Report){
  const en=item.language==="en";
  return "I·GUIDE · "+kinds[item.kind][en?1:0]+" · #IG-"+(item.kind==="prueba"?item.id:item.id.slice(0,8)).toUpperCase();
}
export function mailReport(address:string,item:Report,name?:string){
  if(!validEmail(address))return null;
  return "mailto:"+address+"?subject="+encodeURIComponent(reportSubject(item))+"&body="+encodeURIComponent(reportText(item,name));
}
