import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {hasOutingArrival} from "../src/engine/outingArrival.ts";
import {validKey,newKey,organizerInvite,invitePath,planPath,peruInput,peruMillis,canSchedule,
  defaultMeeting,remember,forget,savedOutings,outingCall} from "../src/engine/outings.ts";

test("la invitación distingue destino y punto de encuentro",()=>{
  assert.equal(planPath("res-0001","kiya"),"/grupo/?mision=res-0001&encuentro=kiya");
});
test("los viajeros ven una cita en hora peruana, incluso al cambiar de día",()=>{
  const t=Date.parse("2026-12-09T02:06Z");
  assert.equal(peruInput(t),"2026-12-08T21:06");
  assert.equal(peruMillis("2026-12-08T21:06"),t);
  assert.equal(defaultMeeting(t),"2026-12-08T22:15");
  assert.ok(Number.isNaN(peruMillis("2027-02-29T15:00")));
  assert.ok(!canSchedule(t,t));assert.ok(canSchedule(t+604800000,t));assert.ok(!canSchedule(t+604800001,t));
});
test("el enlace solo contiene la invitación y un tercero no puede reconstruir la clave de organización a partir del enlace",async()=>{
  const owner=newKey(),friend=newKey(),id=await organizerInvite(owner);
  assert.ok(validKey(owner));assert.notEqual(owner,friend);
  assert.equal(id,createHash("sha256").update("iguide/outing/"+owner).digest("hex"));
  assert.notEqual(await organizerInvite(friend),id);
  const u=new URL(invitePath(id),"https://example.org");
  assert.equal(u.hash,"#"+id);assert.equal(u.search,"");assert.ok(!u.href.includes(owner));
  for(const s of ["",id+"a","../",id+"?phone=12",id+"\n"]){assert.equal(validKey(s),false);assert.throws(()=>invitePath(s));}
  await assert.rejects(outingCall("join",id,"x"),/invalid/);
});
test("las claves locales son por grupo y se eliminan al salir o vencer",()=>{
  const m=new Map(),prior=Object.getOwnPropertyDescriptor(globalThis,"localStorage");
  Object.defineProperty(globalThis,"localStorage",{configurable:true,value:{get length(){return m.size;},key:i=>[...m.keys()][i],getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}});
  try{
    const a={id:newKey(),secret:newKey(),expires:Date.now()+300000,title:"Kiya"},b={...a,id:newKey(),secret:newKey()};
    m.set("other","untouched");remember(a);remember(b);forget(a.id);
    assert.deepEqual(savedOutings(),[b]);
    assert.throws(()=>remember({...a,expires:1}),/storage/);
    forget(b.id);assert.deepEqual(savedOutings(),[]);assert.equal(m.size,1);
  }finally{if(prior)Object.defineProperty(globalThis,"localStorage",prior);else delete globalThis.localStorage;}
});
test("el grupo acepta una llegada en el destino y dentro de la ventana, con el criterio individual de 20 m",()=>{
  const destination={experienceId:"RES-0001", latitude:-12.06,longitude:-75.2};
  const starts=Date.parse("2026-12-09T15:00Z");
  const outing={starts:new Date(starts).toISOString(),expires:new Date(starts+21600000).toISOString()};
  const finish={type:"finish",lat:destination.latitude,lng:destination.longitude,timestamp:starts+1000,accuracyMeters:5};
  const track={experienceId:destination.experienceId,timeline:[finish]};
  assert.equal(hasOutingArrival(destination,track,outing),true);
  assert.equal(hasOutingArrival(destination,{...track,experienceId:"RES-0002"},outing),false);
  for(const change of [{timestamp:starts-1},{timestamp:starts+21600000},{accuracyMeters:30},{lat:-12.061},{type:"memory"}]){
    assert.equal(hasOutingArrival(destination,{...track,timeline:[{...finish,...change}]},outing),false);
  }
});

import {createGroupService} from "../server/groups.mjs";
async function scenario() {
  let now=1797338800000;
  const starts=now+120000, service=createGroupService(()=>now);
  const host=newKey(), guest=newKey(), id=await organizerInvite(host);
  const call=(action,key,params={})=>service({p_action:action,p_invite:id,p_person:key,...params});
  const data={p_destination:"res-0001",p_meet:"kiya",p_starts:new Date(starts).toISOString()};
  assert.throws(()=>call("create",host,{...data,p_meet:data.p_destination}),/different/);
  assert.equal(call("create",host,data).count,1);
  assert.equal(call("create",host,data).count,1);
  return {host,guest,call,advance:(ms=0)=>now=starts+ms};
}
test("Grupos · dos participantes, reintento sin duplicar y última llegada",async()=>{
  const {host,guest,call,advance}=await scenario();
  assert.equal(call("join",guest).count,2);
  assert.equal(call("join",guest).count,2);
  assert.throws(()=>call("arrive",guest),/early/);
  advance();
  const first=call("arrive",guest);
  assert.equal(first.arrived,1);
  assert.equal(first.completed,false);
  assert.equal(call("arrive",guest).arrived,1);
  assert.throws(()=>call("leave",guest),/started/);
  assert.throws(()=>call("join",newKey()),/started/);
  assert.equal(call("arrive",host).completed,true);
  assert.equal(call("read",guest).completed,true);
  assert.doesNotMatch(JSON.stringify(first),new RegExp([guest,host,"latitude","longitude"].join("|")));
  assert.deepEqual(call("read",null).members,[]);
  advance(21600000);
  assert.throws(()=>call("read",guest),/closed/);
});
test("Grupos · cupo, salida temprana, cancelación y rechazo a terceros",async()=>{
  const {host,guest,call}=await scenario();
  call("join",guest);
  assert.throws(()=>call("cancel",guest),/denied/);
  assert.throws(()=>call("arrive",newKey()),/denied/);
  call("leave",guest);
  assert.equal(call("read",host).count,1);
  for(let i=0;i<11;i++)call("join",newKey());
  assert.throws(()=>call("join",guest),/full/);
  call("cancel",host);
  assert.throws(()=>call("read",null),/closed/);
});
