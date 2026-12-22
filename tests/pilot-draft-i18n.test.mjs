import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import en from "../src/i18n/en.ts";

test("El aviso de borrador en la ficha tiene traducción al inglés",()=>{
  const page=readFileSync(new URL("../src/pages/Expedition.tsx",import.meta.url),"utf8");
  for (const text of ["Borrador de esta PC","Publicidad de ejemplo","Vista privada","Sin valor de canje.","Editar borrador","Sugerencias y quejas"]) {
    assert.ok(page.includes('tx("'+text+'")'),"Falta tx() en "+text);
    assert.ok(en[text],"Falta traducción de "+text);
  }
});
