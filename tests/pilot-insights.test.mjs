import {test} from "node:test";
import assert from "node:assert/strict";
import {formatSurvey} from "../server/survey.mjs";
import {summarize,forInbox,inboxBody} from "../src/components/pilot/results.ts";

const lookup=id=>({"EXP-0001":"Torre Torre","CAF-0103":"Imaginarte"})[id];
const report=(id,activity,comment="",en=false)=>({id,screen:"inicio",phase:"new",kind:"prueba",language:en?"en":"es",
  message:formatSurvey({favorite:1,difficulty:2,comment,activity},en)});

test("Ordena por llegada sin confundir fichas, misiones, preferencias ni respuestas repetidas",()=>{
  const a=report("a",{used:[0,5],views:["CAF-0103"],starts:["CAF-0103"],arrivals:[]});
  const b=report("b",{used:[1,6],views:["CAF-0103"],starts:["EXP-0001"],arrivals:["EXP-0001","EXP-9999"]},"texto privado",true);
  const c=report("c",null);
  const data=summarize([a,b,a,c],lookup);
  assert.equal(data.reports,3);assert.equal(data.shared,2);assert.equal(data.total,1);
  assert.equal(data.liked[0].count,3);assert.equal(data.used[0].count,1);
  assert.equal(data.unknown,1);
  assert.deepEqual(data.places,[
    {id:"EXP-0001",name:"Torre Torre",views:0,starts:1,arrivals:1},
    {id:"CAF-0103",name:"Imaginarte",views:2,starts:1,arrivals:0}]);
  assert(!JSON.stringify(data).includes("texto privado"));
  assert.equal(data.pending,1);assert.equal(forInbox(a),false);assert.equal(forInbox(b),true);
  assert.equal(inboxBody(b),"texto privado");
});
test("Las quejas se agrupan por pantalla y un caso resuelto sale de pendientes",()=>{
  const data=summarize(["new","working","done"].map((phase,id)=>({phase,id,screen:"ar",kind:"error"})),lookup);
  assert.deepEqual(data.problems,[{name:"Cámara AR",screen:"ar",count:2}]);
  assert.equal(data.total,0);assert.equal(data.reports,0);
});
