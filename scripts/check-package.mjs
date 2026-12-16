// Ejecutar desde la raíz del proyecto o desde el paquete de prueba descomprimido.
import {localPilot} from "../server/local.mjs";
import {once} from "node:events";
import {readFile,readdir,mkdtemp,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join,relative,sep} from "node:path";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
const data=await mkdtemp(join(tmpdir(),"iguide-paquete-"));
const srv=localPilot({data,env:{}});
try{
  srv.listen(0,"127.0.0.1");
  await once(srv,"listening");
  const origin="http://127.0.0.1:"+srv.address().port;
  const root="dist-piloto";
  const files=await readdir(root,{recursive:true,withFileTypes:true});
  let count=0;
  for(const f of files.filter(f=>f.isFile())){
    const name=join(f.parentPath,f.name);
    const rel=relative(root,name).split(sep).map(encodeURIComponent).join("/");
    const response=await fetch(origin+"/"+rel);
    assert.equal(response.status,200,rel);
    assert.deepEqual(Buffer.from(await response.arrayBuffer()),await readFile(name),rel);
    count++;
  }
  const index=await readFile(join(root,"index.html"),"utf8");
  for(const part of ["ARPage","ExploreTogether","MemoryCardsPage","AskHospes"]){
    assert(files.find(f=>f.name.startsWith(part+"-")&&f.name.endsWith(".js")),part);
    assert(!index.includes("/"+part+"-"));
  }
  const routes=["/","/privacidad","/journey","/ar","/grupo/?mision=res-0001","/guardianes","/favoritos","/itinerario?intereses=gastronomy,culture","/hospes","/perfil","/expedition/imaginarte","/mapa","/memory-cards"];
  for(const route of routes)assert.equal(await (await fetch(origin+route)).text(),index,route);
  const settings=await fetch(origin+"/api/estado").then(r=>r.json());
  assert.equal(settings.ai,false);
  for(const privatePath of ["/.env","/server/local.mjs","/datos-privados/reporte.json"]){
    assert.equal((await fetch(origin+privatePath)).status,404);
  }
  const id=crypto.randomUUID();
  const saved=await fetch(origin+"/api/sugerencia",{headers:{Origin:origin,"Content-Type":"application/json"},method:"POST",
    body:JSON.stringify({id,kind:"idea",version:"2.0-qa",language:"es",screen:"inicio",message:"Prueba de paquete"})}).then(r=>r.json());
  assert.deepEqual(saved,{received:true,id});
  console.log("Paquete verificado por HTTP local.",count,"archivos idénticos,",routes.length,"rutas con entrada válida, IA apagada y recepción de prueba en carpeta temporal.");
  console.log("SHA-256 de index.html",createHash("sha256").update(index).digest("hex"));
}finally{
  srv.close();srv.closeAllConnections();await rm(data,{recursive:true,force:true});
}
