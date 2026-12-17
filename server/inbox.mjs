import { parseSurvey } from "./survey.mjs";
import { randomUUID } from "node:crypto";
import { lstat, readdir, readFile, rename, writeFile, mkdir, unlink } from "node:fs/promises";
import { resolve } from "node:path";
import { hasPrivateDetails } from "./privacy.mjs";

const screens = ["inicio","perfil","explorer","mapa","favoritos","guardianes","itinerario","hospes","expedition",
  "journey","grupo","memory-cards","ar","privacidad","otra"];
const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
const phases = ["new","working","done"];
const isId = id => typeof id === "string" && uuid.test(id);

export function cleanReport(body) {
  if (!body || typeof body !== "object") return null;
  const {id,kind,version,screen,language,message,place}=body;
  if(!isId(id) || !screens.includes(screen) ||
     !["error","dato","idea","prueba"].includes(kind) || !["es","en"].includes(language) ||
     typeof version!=="string" || !/^2\.0-[a-z0-9.-]{1,30}$/.test(version) ||
     typeof message!=="string" || message.trim().length<3 || message.length>700 ||
     /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(message) || hasPrivateDetails(message) ||
     (place!==undefined && (typeof place!=="string" || !/^[A-Z]{3}-\d{4}$/.test(place)))) return null;
  if(kind==="prueba" && (place!==undefined || screen!=="inicio" || !parseSurvey(message.trim(),language==="en")))return null;
  return {id,kind,version,screen,language,message:message.trim(),...(place ? {place} : {})};
}

// Solo escucha en la aplicación local. La ventana de inicio muestra un código por ejecución.
export function inbox(data, pin, clock) {
  let token = randomUUID();
  let failures = 0, retryAt = 0;
  const path = id => resolve(data,"reporte-"+id+".json");
  const now = () => new Date(clock()).toISOString();
  async function load(id) {
    if (!isId(id)) throw Error("invalid");
    const info=await lstat(path(id));
    if (!info.isFile() || info.size>8192) throw Error("invalid");
    const value=JSON.parse(await readFile(path(id),"utf8"));
    const clean=cleanReport(value);
    if(!clean || clean.id!==id || typeof value.at!=="string" || !Number.isFinite(Date.parse(value.at))) throw Error("invalid");
    return {...clean,at:value.at,phase:phases.includes(value.phase)?value.phase:"new",
      ...(value.imported===true?{imported:true}:{})};
  }
  async function receive(body,imported=false) {
    const clean=cleanReport(body);
    if(!clean)return [400,{message:"invalid"}];
    await mkdir(data,{recursive:true,mode:0o700});
    try {
      await writeFile(path(clean.id),JSON.stringify({...clean,at:now(),...(imported?{imported:true}:{})},null,2)+"\n",{flag:"wx",mode:0o600});
    } catch(error) {
      if(error.code!=="EEXIST")throw error;
      const previous=await load(clean.id);
      if([...Object.keys(clean),"place"].some(key=>clean[key]!==previous[key]))return [409,{message:"different"}];
      return [200,{received:true,id:clean.id}];
    }
    return [201,{received:true,id:clean.id}];
  }
  async function admin(body,authorization) {
    const denied=[403,{message:"denied"}];
    if(!pin)return denied;
    if(body.action==="login"){
      if(clock()<retryAt)return [429,{message:"busy"}];
      if(body.pin!==pin) {
        if(++failures>=5){retryAt=clock()+60000;failures=0;}
        return denied;
      }
      failures=0;
      return [200,{token}];
    }
    if(authorization!=="Bearer "+token)return denied;
    if(body.action==="logout"){token=randomUUID();return [200,{locked:true}];}
    if(body.action==="list"){
      let files;
      try {files=await readdir(data)}catch(e){if(e.code!=="ENOENT")throw e;files=[];}
      const items=[];
      let skipped=0;
      for(const file of files){
        if(!/^reporte-.+\.json$/.test(file))continue;
        try{items.push(await load(file.slice(8,-5)))}catch{skipped++}
      }
      items.sort((a,b)=>b.at.localeCompare(a.at));
      return [200,{items,skipped}];
    }
    if(body.action==="import")return receive(body.report,true);
    if(body.action==="phase" && isId(body.id) && phases.includes(body.phase)){
      const item=await load(body.id);
      const updated={...item,phase:body.phase};
      const tmp=resolve(data,"."+randomUUID()+".tmp");
      try{
        await writeFile(tmp,JSON.stringify(updated,null,2)+"\n",{flag:"wx",mode:0o600});
        await rename(tmp,path(item.id));
      }finally{await unlink(tmp).catch(()=>{})}
      return [200,{item:updated}];
    }
    return [400,{message:"invalid"}];
  }
  return {receive,admin};
}
