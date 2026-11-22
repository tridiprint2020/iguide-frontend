import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { extractFacadeSignature, FACADE_GRID as N, matchFacadeSignature } from "../src/engine/facadeVision.ts";

registerHooks({ resolve(spec, ctx, next) {
  if (spec.startsWith(".") && ctx.parentURL?.includes("/src/")) {
    const url = new URL(spec, ctx.parentURL).href + ".ts";
    if (existsSync(fileURLToPath(url))) return { url, shortCircuit: true };
  }
  return next(spec,ctx);
}});
const { canUseFacade, FACADE_PILOT_ID } = await import("../src/engine/facadeService.ts");
function facade(seed) {
  const gray = new Uint8Array(N*N).fill(60);
  function random(n) { seed = (Math.imul(seed,1664525)+1013904223) >>> 0; return (seed >>> 8) % n; }
  for (let i=0; i<255; i++) {
    const x=random(N), y=random(N), w=random(12)+2, h=random(12)+2, value=random(140)+55;
    for (let yy=y; yy<Math.min(N,y+h); yy++) gray.fill(value,yy*N+x,yy*N+Math.min(N,x+w));
  }
  return gray;
}
function translate(gray, xshift, yshift, light = 0) {
  return Uint8Array.from(gray, (_,i) => {
    const x=i%N-xshift, y=Math.floor(i/N)-yshift;
    return x<0 || y<0 || x>=N || y>=N ? 40 : Math.min(255,gray[y*N+x]+light);
  });
}
test("reconoce una vista desplazada con distinta luz y señala una entrada fuera del centro", () => {
  const reference=facade(2), signature=extractFacadeSignature(reference);
  assert.ok(signature.length >= 648);
  assert.equal(matchFacadeSignature(signature,extractFacadeSignature(translate(reference,3,-2,15))),"centered");
  assert.equal(matchFacadeSignature(signature,extractFacadeSignature(translate(reference,13,0))),"off-center");
});
test("descarta vecinos, pared lisa, firma corrupta y repeticiones sin geometría", () => {
  const signature=extractFacadeSignature(facade(7));
  for (const neighbor of [11,12,13,14,15,16,17,18,19]) assert.equal(matchFacadeSignature(signature,extractFacadeSignature(facade(neighbor))),"unknown");
  assert.equal(extractFacadeSignature(new Uint8Array(N*N).fill(110)),"");
  assert.equal(matchFacadeSignature(signature,"0012"),"unknown");
  assert.equal(matchFacadeSignature(signature,"1010" + "1".repeat(9000)),"unknown");
  assert.equal(matchFacadeSignature(signature,signature.slice(0,36).repeat(52)),"unknown");
});
test("las partes cubiertas quedan fuera de las referencias de visión", () => {
  const sig = extractFacadeSignature(facade(13), [{x:.49, y:.49}]);
  assert.ok(sig.length);
  for(let i=0; i<sig.length; i+=36) {
    const x=parseInt(sig.slice(i,i+2),16)/N, y=parseInt(sig.slice(i+2,i+4),16)/N;
    assert.ok(Math.hypot(x-.49,y-.49)>.20);
  }
});
test("una foto en el cuarto a 284 m, otra misión o un GPS viejo nunca ofrecen aportar o reconocer", () => {
  const fix={gpsMeasuredAtMs:900,measuredAccuracyMeters:8,stableGpsSamples:3};
  assert.equal(canUseFacade(FACADE_PILOT_ID,68,fix,1000),true);
  for(const distance of [284,101,undefined,NaN,-1]) assert.equal(canUseFacade(FACADE_PILOT_ID,distance,fix,1000),false);
  assert.equal(canUseFacade("HOT-other",32,fix,1000),false);
  assert.equal(canUseFacade(FACADE_PILOT_ID,32,fix,15000),false);
  assert.equal(canUseFacade(FACADE_PILOT_ID,32,{...fix,measuredAccuracyMeters:95},1000),false);
});
