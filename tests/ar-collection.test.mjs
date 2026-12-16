import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";
import { buildFigure } from "../src/engine/figures/model.ts";
import { getArParisGpsMode } from "../src/engine/arParisGpsQuality.ts";
import { arrivalRadius } from "../src/engine/missionArrival.ts";
import { figureForMission as standardFigure } from "../src/engine/arCollection.ts";

const pairs = [
  ["EXP-0001","atoq"], ["EXP-0004","picaflor"], ["EXP-0002","condor"], ["EXP-0003","taruka"],
  ["CRA-0003","mate-burilado"], ["CRA-0004","telar-wanka"],
];

let server, collection, catalog, stickers, tracking, user;
before(async () => {
  const storage = new Map();
  globalThis.localStorage = {
    getItem: k => storage.get(k) ?? null, setItem: (k,v) => storage.set(k,String(v)), removeItem: k => storage.delete(k)
  };
  globalThis.window = new EventTarget();
  globalThis.document = { documentElement: { lang: "es" } };
  server = await createServer({
    mode: "piloto", appType: "custom", logLevel: "silent",
    server: { middlewareMode: true, hmr: false }, optimizeDeps: { noDiscovery:true, include:[] },
  });
  collection = await server.ssrLoadModule("/src/engine/arCollection.ts");
  ({catalog} = await server.ssrLoadModule("/src/data/catalog/index.ts"));
  stickers = await server.ssrLoadModule("/src/data/collectibles.ts");
  tracking = await server.ssrLoadModule("/src/engine/trackingEngine.ts");
  user = await server.ssrLoadModule("/src/data/user.ts");
});
after(async () => server?.close());

test("AR · seis destinos únicos del piloto, dos pines provisionales exclusivos del piloto", () => {
  assert.equal(collection.figures.length,6);
  for (const [mission,id] of pairs) {
    assert.equal(collection.figureForMission(mission).id,id);
    const matches = catalog.filter(x=>x.experienceId===mission);
    assert.equal(matches.length,1);
    assert.equal(arrivalRadius(matches[0]),mission.startsWith("CRA") ? 20 : 80);
  }
  for (const [id,lat,lng] of [["CRA-0003",-12.0077826,-75.1935412],["CRA-0004",-11.9707556,-75.2554812]]) {
    const place = catalog.find(x=>x.experienceId===id);
    assert.deepEqual([place.latitude,place.longitude],[lat,lng]);
    assert.equal(place.arrivalLatitude,undefined);
    assert.equal(standardFigure(id),undefined);
  }
});

test("AR · Bicho conserva su faro y el margen GPS limita la aparición de cada figura", () => {
  assert.equal(getArParisGpsMode(351,13),"beacon");
  assert.equal(collection.nearbyFigure("CAF-0001",20,2),undefined);
  for (const [mission,id] of pairs) {
    assert.equal(collection.nearbyFigure(mission,146,4).id,id);
    for (const [meters,accuracy] of [[146,5],[-1,2],[151,0],[NaN,5],[1,null],[1,-1],[5,NaN],[5,Infinity]]) {
      assert.equal(collection.nearbyFigure(mission,meters,accuracy),undefined);
    }
  }
  assert.ok(stickers.getStickerCollection([]).every(item=>!item.collected));
});

test("AR · guardar una foto sigue permitiendo llegar, sin otorgar un sticker antes de tiempo ni duplicar XP", () => {
  for (const [id,figure] of pairs.slice(4)) {
    const {latitude,longitude} = catalog.find(x=>x.experienceId===id);
    const pos = (distance,accuracy,age=0)=>({
      coords:{latitude:latitude-distance/111195,longitude,accuracy}, timestamp:Date.now()-age
    });
    const visit = () => stickers.getStickerCollection(user.loadUserProfile().visitedExperiences).find(x=>x.id===figure);
    tracking.createStartPoint(id,latitude-.001,longitude);
    tracking.addMemoryToTrack(id,{lat:latitude-.001,lng:longitude,photo:"foto-AR",arCapture:true});
    for (const fix of [pos(104,4),pos(16,9),pos(1,1,20000)]) {
      assert.equal(tracking.certifyArrivalAtPosition(id,fix).success,false);
      assert.equal(tracking.canCompleteJourney(id).success,false);
      assert.equal(visit().collected,false);
    }
    assert.equal(tracking.certifyArrivalAtPosition(id,pos(14,3)).success,true);
    assert.equal(tracking.canCompleteJourney(id).success,true);
    assert.ok(tracking.completeTrack(id));
    const earned = user.completeExpedition(id,150);
    assert.equal(visit().collected,true);
    assert.equal(user.completeExpedition(id,150).experience,earned.experience);
    tracking.clearTrackingCache();
    assert.ok(tracking.loadTrack(id).timeline.some(item=>item.arCapture && item.photo==="foto-AR"));
  }
});

for (const [,id] of pairs) test("3D · "+id+" se mueve, respeta la pausa y libera sus recursos", () => {
  const actor = buildFigure(id);
  const meshes = [];
  actor.model.traverse(node=>{ if (node.isMesh) meshes.push(node); });
  assert.ok(meshes.length>0);
  let released=0;
  for (const mesh of meshes) {
    assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite));
    for (const resource of [mesh.geometry,mesh.material]) resource.addEventListener("dispose",()=>released++);
  }
  function pose(t,still) {
    actor.pose(t,still);
    actor.model.updateMatrixWorld(true);
    return meshes.flatMap(mesh=>mesh.matrixWorld.toArray());
  }
  assert.notDeepEqual(pose(0),pose(.47));
  assert.deepEqual(pose(.47,true),pose(2,true));
  actor.dispose();
  assert.equal(released,2*meshes.length);
  assert.equal(actor.model.children.length,0);
});
