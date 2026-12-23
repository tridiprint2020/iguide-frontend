import assert from "node:assert/strict";
import {test} from "node:test";
import {planSearch, readPlanHandoff, readPlanRequest} from "../src/engine/hospesPlanRequest.ts";

const thursday=new Date(2026,11,17,21,0); // jueves 17 dic 2026

test("Hospes entiende la franja horaria del itinerario en español e inglés",()=>{
  for (const [q,start,end] of [
    ["armame un itinerario de 11 am a 7 pm",11,19*60],
    ["quiero un itinerario de 11 a 19",11,19*60],
    ["hazme un plan de 11 de la mañana a 7 de la noche",11,19*60],
    ["itinerario desde las 10:30 hasta las 6 de la tarde",11,18*60],
    ["de 3 a 7 pm itinerario",15,19*60],
    ["Plan my day from 11am to 7pm",11,19*60],
  ]) {
    const r=readPlanRequest(q,thursday);
    assert.equal(r?.startHour,start,q); assert.equal(r?.endMinutes,end,q);
  }
});

test("Hospes entiende el día: hoy, mañana, pasado mañana y días de la semana",()=>{
  assert.equal(readPlanRequest("itinerario de 11 a 7 para el domingo",thursday).date,"2026-12-20");
  assert.equal(readPlanRequest("Plan my day on Sunday",thursday).date,"2026-12-20");
  assert.equal(readPlanRequest("itinerario para mañana",thursday).date,"2026-12-18");
  assert.equal(readPlanRequest("itinerario de 9 de la mañana a 1",thursday).date,undefined); // «de la mañana» es la hora
  assert.equal(readPlanRequest("itinerario pasado mañana",thursday).date,"2026-12-19");
  assert.equal(readPlanRequest("arma un plan para hoy",thursday).date,"2026-12-17");
  assert.equal(readPlanRequest("itinerario el jueves",thursday).date,"2026-12-17"); // hoy es jueves
});

test("Las preguntas que no piden un plan siguen yendo a la guía",()=>{
  for (const q of ["¿Qué es la pachamanca?","¿A qué hora abre París?","Quiero visitar Jauja","feria del domingo","What does yapa mean?"])
    assert.equal(readPlanRequest(q,thursday),null,q);
});

test("El planificador recibe solo valores que puede usar",()=>{
  const path=planSearch({date:"2026-12-20",startHour:11,endMinutes:1140},["gastronomy"]);
  assert.equal(path,"/itinerario?intereses=gastronomy&dia=2026-12-20&desde=11&hasta=1140");
  assert.deepEqual(readPlanHandoff(path.split("?")[1]),{date:"2026-12-20",selectedHour:11,endMinutes:1140});
  assert.equal(readPlanHandoff("dia=2026-13-45&desde=20&hasta=600"),null);
  assert.deepEqual(readPlanHandoff("dia=2026-12-20&desde=25&hasta=1140"),{date:"2026-12-20",selectedHour:undefined,endMinutes:undefined});
  assert.equal(readPlanHandoff("intereses=culture"),null);
});
test("Hospes nunca adelanta la hora pedida: 11:30 se ofrece como 12:00 y lo avisa",()=>{
  assert.deepEqual(readPlanRequest("Arma un itinerario de 11:30 a 14:00"),{startHour:12,endMinutes:840,requestedStartMinutes:690});
  assert.deepEqual(readPlanRequest("Arma un itinerario de 11:30 a 12:00"),{});
});
