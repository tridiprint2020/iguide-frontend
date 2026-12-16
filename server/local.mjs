import {createServer} from "node:http";
import {readFile,appendFile,mkdir} from "node:fs/promises";
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {resolve,sep,extname,dirname} from "node:path";
import {fileURLToPath} from "node:url";
import {createGroupService} from "./groups.mjs";
import {hasPrivateDetails} from "./privacy.mjs";
import {resolveIntent} from "./hospes.mjs";

const here=dirname(fileURLToPath(import.meta.url));
const MIME={".js":"text/javascript",".html":"text/html",".css":"text/css",".json":"application/json",
  ".jpg":"image/jpeg",".jpeg":"image/jpeg",".webp":"image/webp",".png":"image/png",".svg":"image/svg+xml",
  ".ico":"image/x-icon",".woff2":"font/woff2",".woff":"font/woff",".avif":"image/avif"};
const screens=["inicio","perfil","explorer","mapa","favoritos","guardianes","itinerario","hospes","expedition",
  "journey","grupo","memory-cards","ar","privacidad","otra"];
function parseFeedback(body){
  const {id,kind,version,screen,language,message}=body;
  if(typeof id!=="string"||!/^[a-f0-9-]{36}$/.test(id)||!screens.includes(screen)||
     !["error","dato","idea"].includes(kind)||!["es","en"].includes(language)||
     typeof version!=="string"||!/^2\.0-[a-z0-9.-]{1,30}$/.test(version)||
     typeof message!=="string"||message.trim().length<3||message.length>700||
     hasPrivateDetails(message)) return null;
  return {id,kind,version,screen,language,message:message.trim(),at:new Date().toISOString()};
}
export function localPilot({base=resolve(here,"../dist-piloto"),data=resolve(here,"../datos-privados"),
  env=process.env,clock=Date.now,aiRequest}={}){
  const group=createGroupService(clock);
  const limit=Number(env.HOSPES_MONTHLY_CALLS);
  const configured=Boolean(env.OPENAI_API_KEY && env.HOSPES_MODEL && Number.isSafeInteger(limit) && limit>0);
  let burst=0, start=clock();
  // Cuota única para un servidor de ensayo. Reserva antes del envío e incluye los fallos.
  function reserve(){
    const month=new Date(clock()-18000000).toISOString().slice(0,7);
    const file=resolve(data,"cuota-"+month+".txt");
    let count;
    try {count=Number(readFileSync(file,"utf8"))} catch(e){if(e.code!=="ENOENT")return false; count=0;}
    if(!Number.isSafeInteger(count)||count<0||count>=limit)return false;
    mkdirSync(data,{recursive:true,mode:0o700});
    writeFileSync(file,String(count+1),{mode:0o600});
    return true;
  }
  return createServer(async(req,res)=>{
    res.setHeader("X-Content-Type-Options","nosniff");
    res.setHeader("Referrer-Policy","no-referrer");
    res.setHeader("Cache-Control","no-store");
    res.setHeader("X-Frame-Options","DENY");
    function json(status,obj){res.writeHead(status,{"Content-Type":"application/json; charset=utf-8"});res.end(JSON.stringify(obj));}
    try{
      const host=req.headers.host;
      if(!/^(127\.0\.0\.1|localhost)(:\d{1,5})?$/.test(host))return json(403,{message:"denied"});
      const url=new URL(req.url,"http://"+host);
      if(url.pathname.startsWith("/api/")){
        if(req.method==="GET" && url.pathname==="/api/estado")return json(200,{ai:configured});
        if(req.method!=="POST"||req.headers.origin!=="http://"+host||
          req.headers["content-type"]?.split(";")[0]!=="application/json")return json(403,{message:"denied"});
        if(clock()-start>=60000){start=clock();burst=0;}
        if(++burst>180)return json(429,{message:"busy"});
        let raw="";req.setEncoding("utf8");
        for await(const chunk of req){raw+=chunk;if(raw.length>4096)return json(413,{message:"invalid"});}
        const body=JSON.parse(raw);
        if(!body||typeof body!=="object")return json(400,{message:"invalid"});
        if(url.pathname==="/api/grupo")return json(200,group(body));
        if(url.pathname==="/api/sugerencia"){
          const item=parseFeedback(body);
          if(!item)return json(400,{message:"invalid"});
          await mkdir(data,{recursive:true,mode:0o700});
          const file=resolve(data,"reporte-"+item.id+".json");
          try {
            await appendFile(file,JSON.stringify(item,null,2)+"\n",{flag:"wx",mode:0o600});
          } catch(err){
            if(err.code!=="EEXIST")throw err;
            const previous=JSON.parse(await readFile(file,"utf8"));
            if(Object.keys(item).some(key=>key!=="at" && item[key]!==previous[key])){
              return json(409,{message:"different"});
            }
          }
          return json(201,{received:true,id:item.id});
        }
        if(url.pathname==="/api/hospes"){
          const intent=configured && body.consent===true ? await resolveIntent(body.question,{
            key:env.OPENAI_API_KEY,model:env.HOSPES_MODEL,reserve,send:aiRequest}) : null;
          return json(200,{intent});
        }
        return json(404,{message:"missing"});
      }
      if(req.method!=="GET" && req.method!=="HEAD")return json(405,{message:"denied"});
      const pathname=decodeURIComponent(url.pathname);
      if(pathname.includes("\\")||pathname.includes("\0"))return json(400,{message:"invalid"});
      if(pathname.split("/").some(s=>s.startsWith(".")) || /^\/(server|datos-privados)(\/|$)/i.test(pathname))return json(404,{message:"missing"});
      const filename=extname(pathname)?pathname:"/index.html";
      const file=resolve(base,"."+filename);
      const mime=MIME[extname(file)];
      if(!file.startsWith(base+sep)||!mime)return json(404,{message:"missing"});
      const bytes=await readFile(file);
      res.writeHead(200,{"Content-Type":mime});res.end(req.method==="HEAD"?undefined:bytes);
    } catch(e){
      const known=["closed","early","different","denied","busy","time","invalid","started","full","completed"];
      if(e.code==="ENOENT")return json(404,{message:"missing"});
      if(known.includes(e.message))return json(409,{message:e.message});
      return json(400,{message:"invalid"});
    }
  });
}

if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const app=localPilot();
  app.on("error",()=>{console.error("No se pudo abrir el puerto local 4178. Cierra la otra copia e inténtalo de nuevo.");process.exitCode=1;});
  app.listen(4178,"127.0.0.1",async()=>{
    console.log("I.GUIDE 2.0 · Piloto privado\nhttp://127.0.0.1:4178\nPara cerrar pulsa Ctrl+C.");
    if(process.argv.includes("--abrir") && process.platform==="win32"){
      const {spawn}=await import("node:child_process");
      spawn("rundll32.exe",["url.dll,FileProtocolHandler","http://127.0.0.1:4178/"],{stdio:"ignore"}).on("error",()=>{});
    }
  });
}
