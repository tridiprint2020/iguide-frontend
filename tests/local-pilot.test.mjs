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

test("Privacidad · rechaza datos de contacto, coordenadas e invitaciones antes de escribir", async t=>{
  const {post,data}=await pilot(t);
  const report={id:crypto.randomUUID(),version:"2.0-qa",language:"es",kind:"idea",screen:"inicio"};
  for(const message of ["prueba@example.test", "correo＠ejemplo.test", "987654321", "+51 987 654 321",
    "Llamar al (064) 123-456", "99\u200b9 555 111", "1234567", "Llego a -12.0531, -75.2010",
    "coordenadas -12,05310 -75,20102", "/grupo/#"+newKey(), newKey(), "https://example.test/visita"]) {
    const res=await post("sugerencia",{...report,message});
    assert.equal(res.status,400);
    assert.deepEqual(await res.json(),{message:"invalid"});
  }
  assert.deepEqual(await readdir(data),[]);
  const valid={...report,message:"A las 12:15 fui a París. Quisiera un museo a las 15:00."};
  assert.equal((await post("sugerencia",valid)).status,201);
  assert.equal((await readdir(data)).length,1);
});

test("Sugerencias · una misma clave con texto diferente no confirma otro mensaje", async t=>{
  const {post,data}=await pilot(t);
  const report={id:crypto.randomUUID(),version:"2.0-qa",language:"en",kind:"idea",screen:"privacidad",message:"Please make this larger."};
  assert.equal((await post("sugerencia",report)).status,201);
  assert.equal((await post("sugerencia",{...report,message:"New content"})).status,409);
  assert.equal(JSON.parse(await readFile(join(data,"reporte-"+report.id+".json"),"utf8")).message,report.message);
});

test("Hospes · un número con separadores no consume cuota ni sale del servidor",async t=>{
  let calls=0;
  const {post,data}=await pilot(t,{env:{OPENAI_API_KEY:"prueba",HOSPES_MODEL:"prueba",HOSPES_MONTHLY_CALLS:"1"},
    aiRequest:async()=>{calls++;return Response.json({status:"failed"});}});
  const res=await post("hospes",{question:"Mi número es +51 987 654 321",consent:true});
  assert.deepEqual(await res.json(),{intent:null});
  assert.equal(calls,0);
  assert.deepEqual(await readdir(data),[]);
});

test("Solo el dueño puede leer, clasificar e importar reportes. La ficha se conserva al reintentar",async t=>{
  const {post,origin,data}=await pilot(t,{ownerPin:"812341"});
  const report={id:crypto.randomUUID(),version:"2.0-abc",language:"es",kind:"dato",screen:"expedition",message:"El horario cambió",place:"CAF-0103"};
  assert.equal((await post("sugerencia",report)).status,201);
  assert.equal((await post("sugerencia",{...report,place:"RES-0003"})).status,409);
  assert.equal((await post("sugerencia",{...report,place:"../../../datos"})).status,400);
  assert.equal((await post("gestion",{action:"list"})).status,403);
  assert.equal((await post("gestion",{action:"login",pin:"malo"})).status,403);
  const login=await (await post("gestion",{action:"login",pin:"812341"})).json();
  const owner=(b)=>fetch(origin+"/api/gestion",{method:"POST",headers:{Origin:origin,"Content-Type":"application/json",Authorization:"Bearer "+login.token},body:JSON.stringify(b)});
  assert.equal((await owner({action:"phase",id:report.id,phase:"desconocido"})).status,400);
  assert.equal((await owner({action:"phase",id:"../../test",phase:"done"})).status,400);
  assert.equal((await owner({action:"phase",id:report.id,phase:"working"})).status,200);
  assert.equal((await post("sugerencia",report)).status,200);
  const other={...report,id:crypto.randomUUID(),message:"Probar con café"};
  assert.equal((await owner({action:"import",report:{...other,message:"a@b"}})).status,400);
  assert.equal((await owner({action:"import",report:other})).status,201);
  await writeFile(join(data,"reporte-"+crypto.randomUUID()+".json"),"archivo dañado");
  const {items,skipped}=await (await owner({action:"list"})).json();
  assert.equal(skipped,1);assert.equal(items.length,2);
  assert.equal(items.find(i=>i.id===other.id).imported,true);
  const saved=items.find(i=>i.id===report.id);
  assert.equal(saved.phase,"working");assert.equal(saved.place,"CAF-0103");
  assert.equal((await owner({action:"logout"})).status,200);
  assert.equal((await owner({action:"list"})).status,403);
  assert.equal((await fetch(origin+"/datos-privados/reporte-"+report.id+".json")).status,404);
});

test("El código de administración se limita y queda desactivado en el servidor sin dueño",async t=>{
  let now=2000;
  const {post}=await pilot(t,{ownerPin:"123456",clock:()=>now});
  for(let i=0;i<5;i++)assert.equal((await post("gestion",{action:"login",pin:"0"})).status,403);
  assert.equal((await post("gestion",{action:"login",pin:"123456"})).status,429);
  now+=61000;
  assert.equal((await post("gestion",{action:"login",pin:"123456"})).status,200);
  const second=await pilot(t);
  assert.equal((await second.post("gestion",{action:"login"})).status,403);
});
