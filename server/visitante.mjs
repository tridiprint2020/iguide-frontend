// Copia de la vista web para ensayar en otra PC, sin acceso a la gestión.
import {createServer} from "node:http";
import {readFile,readdir} from "node:fs/promises";
import {dirname,extname,join,relative,resolve,sep} from "node:path";
import {fileURLToPath} from "node:url";
import {spawn} from "node:child_process";

const here=dirname(fileURLToPath(import.meta.url));
const types={".js":"text/javascript",".html":"text/html",".css":"text/css",".json":"application/json",
  ".jpg":"image/jpeg",".jpeg":"image/jpeg",".webp":"image/webp",".png":"image/png",".svg":"image/svg+xml",
  ".ico":"image/x-icon",".woff2":"font/woff2",".woff":"font/woff",".avif":"image/avif"};

export async function visitorPilot(base=resolve(here,"../dist-piloto")){
  const resources=new Map();
  for(const file of await readdir(base,{recursive:true,withFileTypes:true})){
    if(!file.isFile()||!types[extname(file.name)])continue;
    const path=join(file.parentPath,file.name);
    const key="/"+relative(base,path).split(sep).join("/");
    if(key.includes("/.")||/\/PilotStudio-/.test(key))throw Error("Verifica la compilación web.");
    resources.set(key,{mime:types[extname(path)],bytes:await readFile(path)});
  }
  if(!resources.has("/index.html"))throw Error("Falta la vista web.");
  return createServer((req,res)=>{
    res.setHeader("X-Content-Type-Options","nosniff");
    res.setHeader("Referrer-Policy","no-referrer");
    res.setHeader("Cache-Control","no-store");
    res.setHeader("X-Frame-Options","DENY");
    const fail=status=>{res.writeHead(status);res.end()};
    if(!/^127\.0\.0\.1(:\d{1,5})?$/.test(req.headers.host??""))return fail(403);
    if(!["GET","HEAD"].includes(req.method))return fail(405);
    try{
      const key=decodeURIComponent(new URL(req.url,"http://127.0.0.1").pathname);
      if(key.includes("\\")||key.includes("/.")||/^\/(admin|api|grupo|datos-privados|server)(\/|$)/i.test(key))return fail(404);
      const resource=resources.get(extname(key)?key:"/index.html");
      if(!resource)return fail(404);
      res.writeHead(200,{"Content-Type":resource.mime,"Content-Length":resource.bytes.length});
      res.end(req.method==="HEAD"?undefined:resource.bytes);
    }catch{return fail(400)}
  });
}
if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const app=await visitorPilot();
  app.on("error",()=>{console.error("Cierra la otra copia de visitante e inténtalo de nuevo.");process.exitCode=1});
  app.listen(4180,"127.0.0.1",()=>{
    const url="http://127.0.0.1:4180/";
    console.log("I.GUIDE 2.0 · Ensayo de visitante\n"+url+"\nPulsa Ctrl+C para cerrar.");
    if(process.argv.includes("--abrir")&&process.platform==="win32")
      spawn("rundll32.exe",["url.dll,FileProtocolHandler",url],{stdio:"ignore"}).on("error",()=>{});
  });
}
