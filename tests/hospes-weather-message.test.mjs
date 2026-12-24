import assert from "node:assert/strict";
import {after, before, test} from "node:test";
import {createServer} from "vite";

let server, getHospesMessage;
const memory=new Map([["iguide.lang","es"]]);
globalThis.localStorage??={getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,String(v)),removeItem:k=>memory.delete(k)};
globalThis.window??=globalThis;
globalThis.document??={documentElement:{lang:"es",setAttribute(){},dataset:{}},title:""};
before(async()=>{
  server=await createServer({appType:"custom",logLevel:"silent",server:{middlewareMode:true}});
  ({getHospesMessage}=await server.ssrLoadModule("/src/engine/hospesContextEngine.ts"));
});
after(async()=>{await server?.close();});

const base={temperature:12,city:"Huancayo",isHighMountainSafe:false,windSpeedKmh:5,precipitationProbabilityNext3Hours:70};
const say=weather=>{const m=getHospesMessage({screen:"home",userName:"Chris",weather,currentDate:new Date("2026-12-17T15:00:00-05:00")});return m.message??JSON.stringify(m);};

test("Hospes solo dice que llueve cuando hay lluvia medida",()=>{
  assert.match(say({...base,condition:"rain",precipitationMm:1.2}),/Está lloviendo en Huancayo/);
  const forecast=say({...base,condition:"rain",precipitationMm:0});
  assert.match(forecast,/Se espera lluvia en Huancayo/);
  assert.doesNotMatch(forecast,/Está lloviendo/);
});

test("Fuera de Huancayo, Hospes nombra el pueblo donde llueve",()=>{
  assert.match(say({...base,city:"Jauja",condition:"rain",precipitationMm:1.2}),/Está lloviendo en Jauja/);
});
test("La llovizna solo se afirma con agua medida y se atribuye a Huancayo, no a todo el Valle",()=>{
  assert.match(say({...base,condition:"drizzle",precipitationMm:0.3}),/Hay llovizna en Huancayo/);
  const forecast=say({...base,condition:"drizzle",precipitationMm:0});
  assert.match(forecast,/Podría lloviznar en Huancayo/);
  assert.doesNotMatch(forecast,/Hay llovizna|en el Valle/);
});

test("Sin datos reales del clima, Hospes no comenta lluvia ni cielo",()=>{
  const none=say(undefined);
  assert.doesNotMatch(none,/lluvi|llovizna|nublado|despejado/i);
});

test("Con ubicación, Hospes empieza por lo que está cerca",()=>{
  const m=nearby=>getHospesMessage({screen:"home",userName:"Chris",nearby,currentDate:new Date("2026-12-17T15:00:00-05:00")}).message;
  assert.match(m([{title:"Café A",distanceKm:.31},{title:"Museo B",distanceKm:1.24}]),/^Buenas tardes, Chris\. Cerca de ti: Café A \(300 m\) y Museo B \(1\.2 km\)\./);
  assert.match(m([{title:"Café A",distanceKm:.01}]),/Cerca de ti: Café A \(50 m\)\./);
  assert.match(m([{title:"Café A",distanceKm:8.44}]),/Lo más cercano a ti es Café A \(8\.4 km\)\./);
  assert.doesNotMatch(m([]),/Cerca de ti/);
});
