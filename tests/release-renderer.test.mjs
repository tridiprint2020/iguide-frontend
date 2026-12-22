import assert from "node:assert/strict";
import {test} from "node:test";
import {releaseRenderer} from "../src/engine/figures/releaseRenderer.ts";

const wait=()=>new Promise(r=>setTimeout(r,5));
function fake(){ const calls=[]; return {calls,gpu:{dispose:()=>calls.push("dispose"),forceContextLoss:()=>calls.push("lose")}}; }
globalThis.window ??= globalThis;

test("Al cerrar una foto o el visor se libera también el contexto WebGL",async()=>{
  const {calls,gpu}=fake();
  releaseRenderer(gpu,{isConnected:false});
  await wait();
  assert.deepEqual(calls,["dispose","lose"]);
});

test("En el doble montaje de React el mismo lienzo sigue vivo y no se apaga",async()=>{
  const {calls,gpu}=fake();
  releaseRenderer(gpu,{isConnected:true});
  await wait();
  assert.deepEqual(calls,["dispose"]);
  assert.doesNotThrow(()=>releaseRenderer(undefined,{isConnected:false}));
});
