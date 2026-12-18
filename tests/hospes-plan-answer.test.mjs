import assert from "node:assert/strict";
import {after, before, test} from "node:test";
import {createServer} from "vite";

let server, localAnswer, askRegion;
const memory=new Map([["iguide.lang","es"]]);
globalThis.localStorage??={getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,String(v)),removeItem:k=>memory.delete(k)};
globalThis.window??=globalThis;
globalThis.document??={documentElement:{lang:"es",setAttribute(){},dataset:{}},title:""};
before(async()=>{
  server=await createServer({appType:"custom",logLevel:"silent",server:{middlewareMode:true}});
  ({localAnswer}=await server.ssrLoadModule("/src/engine/hospesPilot.ts"));
  ({askRegion}=await server.ssrLoadModule("/src/engine/hospesRegion.ts"));
});
after(async()=>{await server?.close();});

test("«Itinerario de 11 am a 7 pm» abre el planificador con la franja, no una ayuda de compartir",()=>{
  const r=localAnswer("armame un itinerario de 11 am a 7 pm",null);
  assert.match(r.message,/11:00–19:00/);
  assert.doesNotMatch(r.message,/Compartir/);
  assert.match(r.path,/^\/itinerario\?desde=11&hasta=1140$/);
  assert.equal(r.action,"Abrir mi itinerario");
});

test("El día y los intereses viajan al planificador; la Feria Dominical no se queda con el pedido",()=>{
  const q="arma un itinerario para el domingo de 11 a 7 con comida y museos";
  assert.equal(askRegion(q,false),null);
  const r=localAnswer(q,null);
  assert.match(r.path,/intereses=gastronomy%2Cculture/);
  assert.match(r.path,/dia=\d{4}-\d{2}-\d{2}&desde=11&hasta=1140/);
  assert.equal(new Date(r.path.match(/dia=([\d-]+)/)[1]+"T12:00:00").getDay(),0);
  assert.match(localAnswer("feria del domingo",null).message,/Feria/); // la guía sigue respondiendo lo suyo
});
