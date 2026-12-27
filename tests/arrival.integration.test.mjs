import {test,before,after} from "node:test";
import assert from "node:assert/strict";
import {createServer} from "vite";
import {assessMissionArrival} from "../src/engine/missionArrival.ts";
import {hasOutingArrival} from "../src/engine/outingArrival.ts";
let vite, tracking,catalog;
before(async()=>{
 const data=new Map();
 globalThis.localStorage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)};
 globalThis.document={documentElement:{lang:"es"}};
 globalThis.window=new EventTarget();
 vite=await createServer({appType:"custom",logLevel:"silent",server:{middlewareMode:true,hmr:false},optimizeDeps:{noDiscovery:true,include:[]}});
 tracking=await vite.ssrLoadModule("/src/engine/trackingEngine.ts");
 catalog=(await vite.ssrLoadModule("/src/data/catalog/index.ts")).catalog;
});
after(async()=>vite?.close());
test("CAFÉ COLONIAL · la llegada guarda el margen real, sobrevive a recarga y cuenta en grupo",()=>{
 const id="RES-0013",p=catalog.find(x=>x.experienceId===id);
 const lat=p.arrivalLatitude??p.latitude,lng=p.arrivalLongitude??p.longitude;
 const a=tracking.createStartPoint(id,lat-0.001,lng);
 const certify=(accuracy,age=0)=>tracking.certifyArrivalAtPosition(id,{coords:{latitude:lat,longitude:lng,accuracy},timestamp:Date.now()-age});
 for(const x of [undefined,NaN,23,-1]) assert.equal(certify(x).success,false);
 assert.equal(certify(3,15000).success,false);
 assert.equal(tracking.canCompleteJourney(id).success,false);
 assert.equal(certify(5).success,true);
 assert.equal(certify(5).success,true);
 tracking.clearTrackingCache();
 const track=tracking.loadTrack(id);
 const points=track.timeline.filter(t=>t.type==="finish");
 assert.equal(points.length,1);assert.equal(points[0].accuracyMeters,5);
 assert.equal(tracking.canCompleteJourney(id).success,true);
 assert.equal(hasOutingArrival(p,track,{starts:new Date(a.startedAt-500).toISOString(),expires:new Date(Date.now()+60000).toISOString()}),true);
 assert.ok(tracking.completeTrack(id));
 assert.equal(certify(5).success,false);
});
test("GPS · el borde usa distancia y margen, respeta cada radio del catálogo",()=>{
 for(const [id,r] of [["RES-0013",20],["CAF-0103",20],["EXP-0001",80],["FRT-0001",60]]){
   const place=catalog.find(p=>p.experienceId===id);
   const testAt=(meters,accuracy)=>assessMissionArrival(place,{latitude:(place.arrivalLatitude??place.latitude)+meters/6371000*180/Math.PI,longitude:place.arrivalLongitude??place.longitude},accuracy);
   assert.equal(testAt(r-5,5),"inside");assert.equal(testAt(r-5,8),"gps");assert.equal(testAt(r+1,1),"distance");
 }
});
test("Álbum · reabrir una captura AR conserva la foto, edición e historial y no confirma llegada",async()=>{
  const id="CAF-0103",p=catalog.find(x=>x.experienceId===id);
  const album=await vite.ssrLoadModule("/src/engine/memoryAlbum.ts");
  const {MemoryCardEngine,isArMemoryCardPhoto}=await vite.ssrLoadModule("/src/engine/memoryCardEngine.ts");
  const track=tracking.createStartPoint(id,p.latitude,p.longitude);
  tracking.addMemoryToTrack(id,{lat:p.latitude,lng:p.longitude,photo:"demo-AR",arCapture:true,note:"Mi tarjeta"});
  tracking.clearTrackingCache();
  const entry=album.loadMemoryAlbum([p])[0];
  assert.equal(entry.track.sessionId,track.sessionId);
  const card=MemoryCardEngine.buildFromTimelineItem(p,entry.track,entry.item);
  assert.equal(card.photo,"demo-AR");
  assert.equal(isArMemoryCardPhoto(card),true);
  assert.equal(tracking.canCompleteJourney(id).success,false);
  const update=tracking.updateMemoryPhoto(id,entry.item.id,"otra",{sessionId:track.sessionId,expectedPhoto:"demo-AR",replacesOriginal:true});
  assert.ok(update);
  tracking.clearTrackingCache();
  const changed=album.loadMemoryAlbum([p])[0].item;
  assert.equal(changed.photo,"otra");
  assert.equal(changed.arCapture,undefined);
});

test("GPS automático · ignora muestras imprecisas y confirma una sola vez con un dato reciente",async()=>{
 const {locationTracker}=await vite.ssrLoadModule("/src/engine/locationTracker.ts");
 const {sensoryFeedbackEngine}=await vite.ssrLoadModule("/src/engine/sensoryFeedbackEngine.ts");
 const arrival=sensoryFeedbackEngine.arrival;
 const gps=Object.getOwnPropertyDescriptor(navigator,"geolocation");
 let emit,stopped=0,completed=0;
 try{
  Object.defineProperty(navigator,"geolocation",{configurable:true,value:{
    watchPosition:cb=>{emit=cb;return 9},clearWatch:id=>{assert.equal(id,9);stopped++}}});
  sensoryFeedbackEngine.arrival=()=>{};
  const id="CAF-0001",place=catalog.find(p=>p.experienceId===id);
  const latitude=place.arrivalLatitude??place.latitude,longitude=place.arrivalLongitude??place.longitude;
  tracking.createStartPoint(id,latitude-0.001,longitude);
  locationTracker.start(id,()=>{},()=>{completed++;tracking.completeTrack(id)});
  emit({coords:{latitude,longitude,accuracy:35},timestamp:Date.now()});
  assert.equal(completed,0);
  emit({coords:{latitude,longitude,accuracy:4},timestamp:Date.now()});
  assert.equal(completed,1);assert.equal(stopped,1);
  tracking.clearTrackingCache();
  assert.equal(tracking.loadTrack(id).timeline.filter(i=>i.type==="finish"&&i.accuracyMeters===4).length,1);
 }finally{
   locationTracker.stop();sensoryFeedbackEngine.arrival=arrival;
   if(gps)Object.defineProperty(navigator,"geolocation",gps);else delete navigator.geolocation;
 }
});
test("mirar el celular un momento deja un punto de la ruta aunque el GPS todavía no sea exacto",async()=>{
 const {locationTracker}=await vite.ssrLoadModule("/src/engine/locationTracker.ts");
 const gps=Object.getOwnPropertyDescriptor(navigator,"geolocation");let emit;
 try{
  Object.defineProperty(navigator,"geolocation",{configurable:true,value:{watchPosition:cb=>{emit=cb;return 9},clearWatch(){}}});
  const id="RES-0011",resumes=()=>tracking.loadTrack(id).timeline.filter(i=>i.type==="resume").length;
  tracking.createStartPoint(id,-12.068,-75.21);
  const glance=(latitude,longitude,accuracy)=>{locationTracker.start(id,()=>{},()=>{},{startsNewSegment:true});
   const fix={coords:{latitude,longitude,accuracy},timestamp:Date.now()};emit(fix);emit(fix);locationTracker.stop()};
  glance(-12.0681,-75.21,120);assert.equal(resumes(),0);
  glance(-12.03,-75.24,120);assert.equal(resumes(),1);
  glance(-11.97,-75.27,250);assert.equal(resumes(),2);
  glance(-11.95,-75.28,900);assert.equal(resumes(),2);
  assert.equal(tracking.getTimelineRouteGaps(tracking.loadTrack(id).timeline).length,2);
 }finally{locationTracker.stop();if(gps)Object.defineProperty(navigator,"geolocation",gps);else delete navigator.geolocation}
});
test("Calle Real · la salida no cuenta como llegada; la meta es Huamanmarca, una sola vez",()=>{
 const id="EXP-0005",p=catalog.find(x=>x.experienceId===id);
 const start={latitude:p.latitude,longitude:p.longitude};
 assert.equal(assessMissionArrival(p,start,5),"distance");
 tracking.createStartPoint(id,start.latitude,start.longitude);
 const certifyAt=(lat,lng)=>tracking.certifyArrivalAtPosition(id,{coords:{latitude:lat,longitude:lng,accuracy:5},timestamp:Date.now()});
 assert.equal(certifyAt(start.latitude,start.longitude).success,false);
 assert.equal(tracking.canCompleteJourney(id).success,false);
 const market=catalog.find(x=>x.experienceId==="CRA-0005");
 assert.equal(p.arrivalLatitude,market.latitude);assert.equal(p.arrivalLongitude,market.longitude);
 assert.equal(certifyAt(p.arrivalLatitude,p.arrivalLongitude).success,true);
 certifyAt(p.arrivalLatitude,p.arrivalLongitude);
 tracking.clearTrackingCache();
 assert.equal(tracking.loadTrack(id).timeline.filter(t=>t.type==="finish").length,1);
});
test("Lalo's · el slug limpio es «lalos» y el enlace viejo con acento grave sigue llevando a su ficha",async()=>{
 const repo=await vite.ssrLoadModule("/src/repository/catalogRepository.ts");
 assert.equal(repo.getExperienceBySlug("lalos")?.experienceId,"RES-0003");
 assert.equal(repo.getExperienceBySlug("lalo`s")?.experienceId,"RES-0003");
});
