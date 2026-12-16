import {test} from "node:test";
import assert from "node:assert/strict";
import {mkdtemp,readFile,readdir,rm,writeFile} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {once} from "node:events";
import {localPilot} from "../server/local.mjs";
import {newKey,organizerInvite} from "../src/engine/outings.ts";
async function pilot(t,options={}){
  const base=await mkdtemp(join(tmpdir(),"iguide-"));
  const data=await mkdtemp(join(tmpdir(),"iguide-feedback-"));
  await writeFile(join(base,"index.html"),"prueba");
  const server=localPilot({base,data,env:{},...options});
  server.listen(0,"127.0.0.1");
  await once(server,"listening");
  const origin="http://127.0.0.1:"+server.address().port;
  t.after(async()=>{server.close();server.closeAllConnections();for(const d of [base,data])await rm(d,{recursive:true,force:true});});
  const post=(p,b,from=origin)=>fetch(origin+"/api/"+p,{method:"POST",headers:{"Content-Type":"application/json",Origin:from},body:JSON.stringify(b)});
  return {origin,data,post};
}
test("Servidor privado · queja confirmada una sola vez con versión, sin adjuntar GPS ni claves",async t=>{
 const {post,data,origin}=await pilot(t);
 const body={id:crypto.randomUUID(),version:"2.0-abc8787",language:"es",kind:"error",screen:"grupo",message:"No veo mi llegada",extra:"oculto",lat:1234,lng:4545};
 assert.equal((await post("sugerencia",body,"http://example.test")).status,403);
 for (let i=0;i<2;i++) assert.deepEqual(await (await post("sugerencia",body)).json(),{received:true,id:body.id});
 assert.equal((await post("sugerencia",{...body,message:"/grupo/#"+newKey()})).status,400);
 assert.equal((await post("sugerencia",{...body,screen:"/grupo/#clave"})).status,400);
 const files=await readdir(data);
 assert.equal(files.length,1);
 const stored=JSON.parse(await readFile(join(data,files[0]),"utf8"));
 assert.deepEqual(Object.keys(stored).sort(),["at","id","kind","language","message","screen","version"]);
 assert.equal(stored.version,body.version);
 assert.equal((await fetch(origin+"/"+files[0])).status,404);
 assert.equal((await fetch(origin+"/itinerario")).status,200);
 assert.equal((await (await fetch(origin+"/api/estado")).json()).ai,false);
});
test("Servidor privado · dos identidades por HTTP sincronizan el progreso sin compartir coordenadas",async t=>{
 let now=Date.now();
 const {post}=await pilot(t,{clock:()=>now});
 const a=newKey(), b=newKey(), hash=await organizerInvite(a);
 const call=async(p_action,p_person,data={})=>(await post("grupo",{p_action,p_person,p_invite:hash,...data})).json();
 assert.equal((await call("create",a,{p_destination:"res-0001",p_meet:"kiya",p_starts:new Date(now+60000).toISOString()})).count,1);
 assert.equal((await call("join",b)).count,2);
 now+=61000;
 assert.equal((await call("arrive",a)).completed,false);
 assert.equal((await call("read",b)).arrived,1);
 assert.equal((await call("arrive",b)).completed,true);
 assert.equal((await call("read",a)).completed,true);
});
test("Servidor privado · la cuota de IA requiere consentimiento y sobrevive a reintentos",async t=>{
 let attempts=0;
 const {post}=await pilot(t,{env:{OPENAI_API_KEY:"simulada",HOSPES_MODEL:"prueba",HOSPES_MONTHLY_CALLS:"1"},
   aiRequest:async()=>{attempts++;return Response.json({status:"failed"});}});
 for(const consent of [false,true,true])assert.deepEqual(await (await post("hospes",{question:"Hola",consent})).json(),{intent:null});
 assert.equal(attempts,1);
});
