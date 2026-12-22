import assert from "node:assert/strict";
import {test} from "node:test";
import {noteTrial,readTrial,startTrial,stopTrial} from "../src/engine/trial.ts";
import {formatSurvey,parseSurvey,limit} from "../server/survey.mjs";

test("Sin permiso no se escribe. Una prueba conserva conjuntos sin orden, solo desde que se activa y hasta borrar",()=>{
  const store=new Map();
  globalThis.sessionStorage={setItem:(k,v)=>store.set(k,v),getItem:k=>store.get(k),removeItem:k=>store.delete(k)};
  try{
    noteTrial("views","RES-0001");assert.equal(store.size,0);
    assert(startTrial());
    for(const id of ["RES-0003","EXP-0004","RES-0003","-12.12345","GPS","una foto"])noteTrial("views",id);
    noteTrial("photo");noteTrial("photo");noteTrial("starts","EXP-0004");
    assert.deepEqual(readTrial().activity,{used:[0,5,6],views:["EXP-0004","RES-0003"],starts:["EXP-0004"],arrivals:[]});
    noteTrial("arrivals","EXP-0004");noteTrial("arrivals","EXP-0004");
    assert.deepEqual(readTrial().activity.arrivals,["EXP-0004"]);
    for(let i=0;i<limit+1;i++)noteTrial("views","RES-"+(1000+i));
    assert(readTrial().full);assert.equal(readTrial().activity.views.length,limit);
    assert(stopTrial());noteTrial("map");assert.equal(store.size,0);
    sessionStorage.getItem=()=>{throw Error("sin almacenamiento")};
    assert.doesNotThrow(()=>noteTrial("arrivals","EXP-0001"));assert.equal(readTrial(),null);
  }finally{delete globalThis.sessionStorage}
});

test("Cada encuesta conserva su idioma y permite omitir la actividad. No acepta duplicados ni texto en un código",()=>{
  for(const en of [false,true]){
    const survey={favorite:0,difficulty:2,comment:"Me gustó",activity:null};
    const short=formatSurvey(survey,en);
    assert.deepEqual(parseSurvey(short,en),survey);
    assert.equal(parseSurvey(short+"\nLlegadas · EXP-0004",en),null);
    survey.activity={used:[0,1],views:["CAF-0103"],starts:[],arrivals:["EXP-0004"]};
    const full=formatSurvey(survey,en);
    assert.deepEqual(parseSurvey(full,en),survey);
    for(const bad of ["invalid","EXP-0004, EXP-0004","-12.2988","__proto__"])assert.equal(parseSurvey(full.replace("EXP-0004",bad),en),null);
    assert.equal(parseSurvey(full,!en),null);
  }
});

import {randomUUID} from "node:crypto";
import {mkdtemp,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {cleanReport,inbox} from "../server/inbox.mjs";
import {reportText,parseReportText} from "../src/components/pilot/reportScreen.ts";

test("Una misma prueba en PC y WhatsApp se importa una sola vez, sin sustituir el original",async()=>{
  const data=await mkdtemp(join(tmpdir(),"pruebas-pc-"));
  try{
    const box=inbox(data,"123456",Date.now);
    for(const language of ["es","en"]){
      const activity={used:[0,1,2,3,4,5,6,7],views:[],starts:[],arrivals:[]};
      for(const k of ["views","starts","arrivals"])activity[k]=Array.from({length:limit},(_,i)=>"EXP-"+(1000+i));
      const message=formatSurvey({favorite:1,difficulty:1,activity,comment:"z".repeat(140)},language==="en");
      const item={id:randomUUID(),version:"2.0-abc123",kind:"prueba",screen:"inicio",language,message};
      assert.deepEqual(cleanReport(item),item);
      assert.equal(cleanReport({...item,place:"CAF-0103"}),null);
      assert.equal(cleanReport({...item,message:"hola"}),null);
      assert.equal(cleanReport({...item,message:message.replace("zzzzzzz","999999999")}),null);
      assert.equal((await box.receive(item))[0],201);
      const copy=await parseReportText(reportText(item));
      assert.deepEqual(copy,item);
      assert.equal((await box.receive(copy,true))[0],200);
      assert.equal((await box.receive({...copy,message:message.replace("zzzz","hola")},true))[0],409);
      await assert.rejects(parseReportText(reportText(item).split("#IG-")[0]));
    }
  }finally{await rm(data,{recursive:true,force:true})}
});
