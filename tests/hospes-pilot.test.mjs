import {createServer} from "vite";
import {test,before,after} from "node:test";
import assert from "node:assert/strict";
import questions from "./fixtures/hospes-bilingual.json" with {type:"json"};
import {resolveIntent,safeIntent} from "../server/hospes.mjs";
let vite,localAnswer,i18n;
before(async()=>{
  globalThis.localStorage={getItem:k=>k==="iguide.lang"?"es":null,setItem:()=>{}};
  globalThis.document={documentElement:{lang:"es"}};
  vite=await createServer({appType:"custom",logLevel:"silent",server:{middlewareMode:true,hmr:false},optimizeDeps:{noDiscovery:true,include:[]}});
  ({localAnswer}=await vite.ssrLoadModule("/src/engine/hospesPilot.ts"));
  i18n=(await vite.ssrLoadModule("/src/i18n/index.ts")).default;
});
after(async()=>vite?.close());
const expected=[
  /gastronomy,culture/,/Imaginarte.*Salesiano/,/domingo.*cerrado|Closed on Sundays/,/libre.*costo|free.*cost/,
  /no hace reservas|cannot make reservations|does not (make|take|handle) (reservations|bookings)|doesn.t (make|take) (bookings|reservations)/i,
  /verificar el horario|unverified/,/prometer|promise/,/planificación previa|advance planning/,
  /martes no|unavailable on Tuesdays/,/domingos está cerrado|Closed on Sundays/,
  /calcular tu distancia|calculate your distance/,/margen de error|margin of error/,
  /al menos dos|at least two/,/Cada viajero|Each traveler/,/nombre del lugar|name of the place/
];
for(const [n,pair] of questions.entries())for(const [i,lang] of ["es","en"].entries()) {
  test("Hospes local "+lang+" · "+pair[i],async()=>{
    await i18n.changeLanguage(lang);
    const answer=localAnswer(pair[i]);
    assert.match(answer.message+" "+answer.path,expected[n]);
    if(n===0)assert.match(answer.message,/bajo techo|indoor/);
  });
}
test("IA · sin configuración, límite agotado y respuesta inválida conservan la guía",async()=>{
  const deny=async()=>assert.fail("No corresponde llamar al proveedor.");
  const settings={model:"ensayo",key:"simulada",reserve:()=>false,send:deny};
  assert.equal(await resolveIntent("Hola",{...settings,key:""}),null);
  assert.equal(await resolveIntent("Hola",settings),null);
  assert.equal(await resolveIntent("correo@ejemplo.test",{...settings,reserve:()=>true}),null);
  assert.equal(safeIntent({topic:"booking",tone:"neutral",interests:["inventado"]}),null);
  assert.equal(await resolveIntent("Hola",{...settings,reserve:()=>true,send:async()=>new Response("{}")}),null);
});
test("IA simulada · omite texto libre y usa solo categorías reconocidas",async()=>{
  const result=await resolveIntent("Quiero saber más",{
    model:"ensayo",key:"simulada",reserve:()=>true,
    send:async(url,opts)=>{
      const req=JSON.parse(opts.body);
      assert.equal(req.store,false);assert.equal(req.text.format.strict,true);
      return Response.json({status:"completed",output:[{content:[{type:"output_text",text:JSON.stringify({
        topic:"plan",tone:"uncertain",interests:["culture"],invention:"abierto todo el día"})}]}]});
    }
  });
  assert.deepEqual(result,{topic:"plan",tone:"uncertain",interests:["culture"]});
  assert.equal(localAnswer("Quiero saber más",result).path,"/itinerario?intereses=culture");
});
test("Hospes · el nombre exacto del catálogo manda: Huamanmarca no es la Feria Dominical",async()=>{
  await i18n.changeLanguage("es");
  const a=localAnswer("¿Dónde está el Mercado de artesanías de Huamanmarca?");
  assert.match(a.message,/Huamanmarca/);assert.doesNotMatch(a.message,/Feria Dominical/);
  assert.match(a.message,/09:00–20:00/);
  assert.equal(localAnswer("¿Dónde está el QR de Ramón Castilla?").path,"/q/ramon-castilla");
});
test("Hospes · el soroche tiene respuesta propia con señales de alarma, en ES y EN",async()=>{
  for(const [lang,q,re] of [["es","¿Qué hago si me da soroche?",/no subas más.*emergencia/],["en","How do I acclimatize?",/don't go higher.*emergency/]]){
    await i18n.changeLanguage(lang);
    const a=localAnswer(q);
    assert.match(a.message,re);
  }
  await i18n.changeLanguage("es");
});
test("Hospes · el oxímetro ayuda, pero los síntomas mandan",async()=>{
  await i18n.changeLanguage("es");
  assert.match(localAnswer("¿Sirve un oxímetro para Huaytapallana?").message,/oxímetro.*los síntomas mandan/);
});
