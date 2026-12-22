import test from "node:test";
import assert from "node:assert/strict";
import {once} from "node:events";
import {mkdtemp,writeFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {visitorPilot} from "../server/visitante.mjs";

test("El ensayo de visitante ofrece solo la vista web y rechaza escritura y rutas de gestión",async t=>{
  const base=await mkdtemp(join(tmpdir(),"iguide-visitante-"));
  t.after(()=>rm(base,{recursive:true,force:true}));
  await writeFile(join(base,"index.html"),"Prueba");
  await writeFile(join(base,"icono.svg"),"<svg/>");
  const srv=await visitorPilot(base);
  t.after(()=>{srv.close();srv.closeAllConnections()});
  srv.listen(0,"127.0.0.1");await once(srv,"listening");
  const site="http://127.0.0.1:"+srv.address().port;
  assert.equal(await (await fetch(site+"/expedition/imaginarte?hola")).text(),"Prueba");
  assert.equal(await (await fetch(site+"/icono.svg")).text(),"<svg/>");
  for(const url of ["/admin/piloto","/admin/locales","/grupo","/api/estado","/server/visitante.mjs","/datos-privados/a.json","/.env"])
    assert.equal((await fetch(site+url)).status,404,url);
  assert.equal((await fetch(site+"/api/sugerencia",{method:"POST"})).status,405);
  await writeFile(join(base,"PilotStudio-123.js"),"gestion");
  await assert.rejects(()=>visitorPilot(base));
});
