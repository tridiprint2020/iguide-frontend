import assert from "node:assert/strict";
import {test} from "node:test";
import {askRegion, entriesFor} from "../src/engine/hospesRegion.ts";

test("«Quiero visitar Jauja» presenta la localidad, su plaza y sus atractivos, en español e inglés",()=>{
  for (const [q,en,expected] of [
    ["Quiero visitar Jauja",false,/primera capital.*Plaza de Armas.*catedral.*laguna de Paca.*Tunanmarca/],
    ["¿Qué hay para conocer en Jauja?",false,/Plaza de Armas/],
    ["I want to visit Jauja",true,/first Spanish capital.*Plaza de Armas.*cathedral.*Laguna de Paca.*Tunanmarca/],
    ["Tell me about Jauja",true,/Plaza de Armas/],
  ]) {
    const r=askRegion(q,en);
    assert.equal(r?.guide.kind,"town",q);
    assert.equal(r.guide.town,"jau",q);
    assert.match(r.message,expected,q);
  }
});

test("La ficha de visita aparece primero en Costumbres de Jauja y el carnaval sigue disponible",()=>{
  const ids=entriesFor({kind:"town",town:"jau"}).map(r=>r.id);
  assert.equal(ids[0],"town-jau-visita");
  assert.ok(ids.includes("town-jau"));
  assert.match(askRegion("Plaza de Jauja",false).message,/^Jauja · Plaza de Armas de Jauja\./);
  assert.equal(askRegion("¿Cuándo es el cortamonte en Jauja?",false).guide.kind,"festival");
});

test("Paca y Tunanmarca abren la ficha de Jauja sin pedir otra localidad",()=>{
  for (const [q,en] of [["Quiero visitar la laguna de Paca",false],["Visit Tunanmarca",true]]) {
    const r=askRegion(q,en);
    assert.equal(r?.guide.town,"jau");
    assert.match(r.message,/Paca/);
    assert.match(r.message,/Tunanmarca/);
  }
});
