import {choices, ease, features, parseSurvey, stages} from "../../../server/survey.mjs";
import {reportScreen, type Ticket} from "./reportScreen.ts";

const survey=(ticket:Ticket)=>ticket.kind==="prueba"?parseSurvey(ticket.message,ticket.language==="en"):null;
export function forInbox(ticket:Ticket){
  // Una respuesta sin comentarios no requiere cerrar un caso.
  return ticket.kind!=="prueba" || !!survey(ticket)?.comment;
}
export function inboxBody(ticket:Ticket){
  return survey(ticket)?.comment||ticket.message;
}

type Destination={id:string;name:string;views:number;starts:number;arrivals:number};
const buckets=(labels:string[][])=>labels.map(([name])=>({name,count:0}));
export function summarize(input:Ticket[], lookup:(id:string)=>string|undefined){
  const liked=buckets(choices), difficulty=buckets(ease), used=buckets(features);
  const venues=new Map<string,Destination>();
  const problems=new Map<string,{name:string;screen:string;count:number}>();
  const seen=new Set<string>();
  let reports=0, shared=0, unknown=0, pending=0;
  for(const t of input){
    if(seen.has(t.id))continue;
    seen.add(t.id);
    if(t.phase!=="done" && forInbox(t)){
      pending++;
      const group=problems.get(t.screen)??{name:reportScreen(t.screen,false),screen:t.screen,count:0};
      group.count++;
      problems.set(t.screen,group);
    }
    const result=survey(t);
    if(!result)continue;
    reports++;liked[result.favorite].count++;difficulty[result.difficulty].count++;
    const activity=result.activity;
    if(!activity)continue;
    shared++;
    for(const f of activity.used)used[f].count++;
    for(const stage of stages)for(const id of activity[stage]){
      const name=lookup(id);
      if(!name){unknown++;continue}
      const row=venues.get(id)??{id,name,views:0,starts:0,arrivals:0};
      row[stage]++;
      venues.set(id,row);
    }
  }
  const rank=(a:{count:number},b:{count:number})=>b.count-a.count;
  const places=[...venues.values()].sort((a,b)=>b.arrivals-a.arrivals||b.starts-a.starts||
    b.views-a.views||a.name.localeCompare(b.name,"es"));
  const total=places.reduce((n,p)=>n+p.arrivals,0);
  return {reports,shared,liked:liked.sort(rank),difficulty,used:used.sort(rank),places,
    total,unknown,pending,problems:[...problems.values()].sort(rank)};
}
