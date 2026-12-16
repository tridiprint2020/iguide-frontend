// Servicio temporal para una única instancia privada. Al reiniciar se pierden los grupos.
import {createHash} from "node:crypto";
const valid = x => typeof x === "string" && /^[0-9a-f]{64}$/.test(x);
const digest = s => createHash("sha256").update(s).digest("hex");
const stop = code => {throw new Error(code)};
const locationCode = code => typeof code === "string" && /^[a-z0-9-]{1,42}$/.test(code);
const maxGroups=200;
export function createGroupService(clock=Date.now) {
  const active=new Map();
  return function group({p_action:action,p_invite:invite,p_person:secret,
    p_destination:destination,p_meet:meet,p_starts:starts,p_symbol:symbol=0}) {
    const now=clock();
    for (const [key,item] of active) if(item.expires<=now)active.delete(key);
    if (!valid(invite) || !(action==="read" && secret==null) && !valid(secret))stop("invalid");
    if (!Number.isInteger(symbol) || symbol<0 || symbol>7)stop("invalid");
    const key=digest(invite);
    const member=secret ? digest(secret) : null;
    let g=active.get(key);
    if(action==="create"){
      if (digest("iguide/outing/"+secret)!==invite)stop("denied");
      if (!locationCode(destination)||!locationCode(meet))stop("invalid");
      if(meet===destination)stop("different");
      const ms=Date.parse(starts);
      if (!Number.isFinite(ms)||ms<=now||ms>now+604800000)stop("time");
      if(!g){
        if(active.size>=maxGroups)stop("busy");
        g={destination,meet,start:ms,expires:ms+21600000,next:2,
          members:new Map([[member,{seat:1,symbol,arrived:false}]])};
        active.set(key,g);
      }else if(g.destination!==destination||g.meet!==meet||g.start!==ms)stop("invalid");
    }
    if(!g)stop("closed");
    const me=g.members.get(member);
    const locked=now>=g.start;
    const complete=()=>g.members.size>=2 && [...g.members.values()].every(m=>m.arrived);
    switch(action){
      case "read":case "create":break;
      case "join":
        if (me)break;
        if(locked)stop("started");
        if(g.members.size>=12)stop("full");
        g.members.set(member,{seat:g.next++,symbol,arrived:false});
        break;
      case "leave":
        if(!me||me.seat===1)stop("denied");
        if(locked)stop("started");
        g.members.delete(member);return null;
      case "cancel":
        if(me?.seat!==1 || complete())stop("denied");
        active.delete(key);return null;
      case "arrive":
        if(!me)stop("denied");
        if(!locked)stop("early");
        // El dispositivo validó el GPS. Esta es una declaración, sin premio ni coordenadas.
        me.arrived=true;
        break;
      default:stop("invalid");
    }
    const mine=g.members.get(member)?.seat??null;
    const members=Array.from(g.members.values(),m=>({...m}));
    return {destination:g.destination,meet:g.meet,starts:new Date(g.start).toISOString(),
      expires:new Date(g.expires).toISOString(),mine,host:mine===1,locked,count:members.length,
      arrived:members.filter(m=>m.arrived).length,completed:complete(),members:mine===null?[]:members};
  };
}
