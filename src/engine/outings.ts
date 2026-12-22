
import type { Experience } from "../types/experience";

export const isStop = (p:Experience) => p.city==="Huancayo" && !["expedition","festival","event"].includes(p.type);
export function planPath(destination:string,meet?:string){
  const q=new URLSearchParams({mision:destination});
  if(meet)q.set("encuentro",meet);
  return "/grupo/?"+q;
}
export const validKey=(s:string)=>/^[a-f0-9]{64}$/.test(s);
export function newKey(){
  return Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,"0")).join("");
}
export function invitePath(id:string){
  if(!validKey(id))throw Error("invalid");
  return "/grupo/#"+id;
}
// Fixed civil time for the Huancayo pilot, including travellers using a foreign device timezone.
export function peruInput(ms:number){return new Date(ms-5*3600000).toISOString().slice(0,16);}
export function peruMillis(value:string){
  if(!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(value))return NaN;
  const ms=Date.parse(value+":00-05:00");
  return Number.isFinite(ms) && peruInput(ms)===value?ms:NaN;
}
export const defaultMeeting=(now:number)=>peruInput(Math.ceil((now+3600000)/900000)*900000);
export const canSchedule=(ms:number,now:number)=>ms>now && ms<=now+7*86400000;
export function whenPeru(time:string,en:boolean){
  return new Intl.DateTimeFormat(en?"en-GB":"es-PE",{timeZone:"America/Lima",weekday:"short",day:"numeric",month:"short",hour:"numeric",minute:"2-digit"}).format(new Date(time));
}
export const symbols=["Taruca","Zorro","Colibrí","Cóndor","Vicuña","Puma","Vizcacha","Llama"];
export type Member={seat:number;symbol:number;arrived:boolean};
export const alias=(member:Member)=>symbols[member.symbol]+" "+String(member.seat).padStart(2,"0");
export type Outing={locked:boolean;destination:string;meet:string;starts:string;expires:string;mine:number|null;host:boolean;count:number;arrived:number;completed:boolean;members:Member[]};
export type Action="create"|"read"|"join"|"leave"|"cancel"|"arrive";
export async function outingCall(action:Action,id:string,secret:string|null,opts?:{destination?:string;meet?:string;starts?:string;symbol?:number}):Promise<Outing|null>{
  if(!validKey(id)||(secret!==null&&!validKey(secret)))throw Error("invalid");
  const signal=AbortSignal.timeout?.(12000);
  const res=await fetch("/api/grupo",{method:"POST",signal,credentials:"omit",referrerPolicy:"no-referrer",
    headers:{"Content-Type":"application/json"},body:JSON.stringify({
    p_action:action,p_invite:id,p_person:secret,p_destination:opts?.destination??null,p_meet:opts?.meet??null,
    p_starts:opts?.starts??null,p_symbol:opts?.symbol??0,
  })});
  const data=await res.json().catch(()=>null);
  if(!res.ok)throw Error(data?.message??"offline");
  if(action==="cancel"||action==="leave")return null;
  if(!data?.destination||!data?.meet||!Number.isFinite(Date.parse(data.expires))||!Array.isArray(data.members))throw Error("offline");
  return data as Outing;
}
const prefix="iguide.outing.v1.";
type Saved={id:string;secret:string;expires:number;title:string;destination?:string};
export function savedOutings():Saved[]{
  const found:Saved[]=[];
  try{
    for(let i=localStorage.length-1;i>=0;i--){
      const k=localStorage.key(i);
      if(!k?.startsWith(prefix))continue;
      let item:Saved|undefined;
      try{item=JSON.parse(localStorage.getItem(k)??"null") as Saved;}catch{ /* discard a broken entry */ }
      if(item && validKey(item.id) && validKey(item.secret) && k===prefix+item.id &&
        typeof item.title==="string" && Number.isFinite(item.expires) && item.expires>Date.now())found.push(item);
      else localStorage.removeItem(k);
    }
  }catch{ /* public previews also work when storage is disabled */ }
  return found.sort((a,b)=>a.expires-b.expires);
}
export function remember(item:Saved){
  try{
    localStorage.setItem(prefix+item.id,JSON.stringify(item));
    if(!savedOutings().some(r=>r.id===item.id && r.secret===item.secret))throw Error();
  }catch{throw Error("storage");}
}
export function forget(id:string){try{localStorage.removeItem(prefix+id);}catch{ /* server access still expires */ }}
export async function organizerInvite(secret:string){
  const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode("iguide/outing/"+secret));
  return Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,"0")).join("");
}
