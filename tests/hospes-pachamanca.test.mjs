import assert from "node:assert/strict";
import {test} from "node:test";
import {askRegion} from "../src/engine/hospesRegion.ts";

test("«¿Qué es la pachamanca?» explica el plato y su tradición, en español e inglés",()=>{
  for (const [q,en,expected] of [
    ["¿Qué es la pachamanca?",false,/olla de tierra.*piedras.*sentido ritual.*Patrimonio Cultural de la Nación/],
    ["que es pachamanca",false,/quechua/],
    ["What is pachamanca?",true,/earth pot.*stones.*ritual meaning.*heritage/],
    ["What does pachamanca mean?",true,/Quechua/],
    ["pachamanca",false,/olla de tierra/],
    ["¿Qué lleva la pachamanca?",false,/huacatay/],
    ["What goes in pachamanca?",true,/huacatay/],
  ]) {
    const r=askRegion(q,en);
    assert.equal(r?.guide.kind,"word",q);
    assert.deepEqual(r.guide.ids,["word-pachamanca"],q);
    assert.match(r.message,expected,q);
  }
});

test("Quien quiere comprar o comer pachamanca no recibe la definición",()=>{
  for (const [q,en] of [["¿Dónde compro ingredientes para la pachamanca?",false],["Where can I buy ingredients for pachamanca?",true]]) {
    const r=askRegion(q,en);
    assert.equal(r?.guide.kind,"market",q);
    assert.ok(!r.guide.ids?.includes("word-pachamanca"),q);
  }
  assert.equal(askRegion("¿Qué papa para pachamanca?",false)?.guide.kind,"market");
  assert.equal(askRegion("Which potato for pachamanca?",true)?.guide.kind,"market");
  // Para comer, deciden las reglas de siempre (restaurantes del catálogo).
  assert.equal(askRegion("¿Dónde comer pachamanca?",false),null);
  assert.equal(askRegion("Where can I eat pachamanca?",true),null);
});

test("Preparación y composición del plato se distinguen de compra y restaurantes",()=>{
  for(const [q,en] of [["¿Cómo se prepara la pachamanca?",false],["¿Qué ingredientes lleva la pachamanca?",false],
    ["What's in pachamanca?",true],["What ingredients are in pachamanca?",true]]) {
    assert.deepEqual(askRegion(q,en)?.guide.ids,["word-pachamanca"],q);
  }
  assert.equal(askRegion("¿Dónde se come pachamanca?",false),null);
  assert.equal(askRegion("¿Dónde comprar ingredientes para pachamanca?",false)?.guide.kind,"market");
});
