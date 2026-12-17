import type {Report,Ticket} from "./reportScreen";

const key="iguide.owner.session";
export function sessionToken(){
  try{return sessionStorage.getItem(key)||""}catch{return ""}
}
export function remember(token:string){
  try{if(token)sessionStorage.setItem(key,token);else sessionStorage.removeItem(key)}
  catch{ /* En perfiles restringidos hay que volver a ingresar al salir del panel. */ }
}
export class Locked extends Error {}
type Action = {action:"login";pin:string} | {action:"logout"|"list"} |
 {action:"phase";id:string;phase:Ticket["phase"]} | {action:"import";report:Report};

async function request(body:Action,token=""){
  let res:Response;
  try{
    res=await fetch("/api/gestion",{method:"POST",credentials:"omit",referrerPolicy:"no-referrer",
      headers:{"Content-Type":"application/json",...(token?{Authorization:"Bearer "+token}:{})},
      signal:AbortSignal.timeout(10000),body:JSON.stringify(body)});
  }catch{throw Error("No se pudo conectar. Mantén abierta la ventana de INICIAR.cmd y vuelve a intentarlo.")}
  if(res.status===403)throw new Locked(body.action==="login"?"Código incorrecto. Revisa la ventana de inicio.":"La sesión terminó. Usa el código de la ventana de inicio.");
  if(res.status===429)throw Error("Demasiados intentos. Espera un minuto y vuelve a intentarlo.");
  if(res.status===409)throw Error("Ya existe un informe distinto con este código. Conservamos el original.");
  if(!res.ok)throw Error(body.action==="import"?"No pude guardar ese informe. Revisa su formato y quita datos personales.":"No pude completar la operación. Actualiza y vuelve a intentarlo.");
  return res;
}

export const owner={
  async login(pin:string):Promise<string>{
    const res=await request({action:"login",pin});
    const {token}=await res.json();
    if(!token||typeof token!=="string")throw Error("No pude iniciar la sesión.");
    return token;
  },
  async list(token:string):Promise<{items:Ticket[];skipped:number}>{
    const res=await request({action:"list"},token);
    return res.json();
  },
  async update(token:string,id:string,phase:Ticket["phase"]):Promise<Ticket>{
    const res=await request({action:"phase",id,phase},token);
    return (await res.json()).item;
  },
  async add(token:string,report:Report){
    return (await request({action:"import",report},token)).status===201;
  },
  logout:(token:string)=>request({action:"logout"},token)
};

export function downloadJson(file:string,body:unknown){
  const url=URL.createObjectURL(new Blob([JSON.stringify(body,null,2)],{type:"application/json"}));
  const link=document.createElement("a");
  link.download="IGUIDE_"+file+".json";link.href=url;link.click();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
}
export const shortCode=(id:string)=>id.slice(0,8).toUpperCase();
export function normalize(text:string){
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/['’`]/g,"").toLowerCase().trim();
}
