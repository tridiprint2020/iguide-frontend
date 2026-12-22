import { useState } from "react";
import { getAppLanguage } from "../../i18n";
import { invitePath, outingCall, savedOutings } from "../../engine/outings";
import { placeCode } from "../../engine/memoryPlaceLink";
import { hasOutingArrival } from "../../engine/outingArrival";
import { loadTrack } from "../../engine/trackingEngine";
import { catalog } from "../../data/catalog";

export default function ShareArrival({id}: {id:string}) {
  const [groups] = useState(() => savedOutings().filter(s => s.destination === placeCode(id)));
  const [busy,setBusy] = useState(false);
  const [status,setStatus] = useState<Record<string,string>>({});
  const en = getAppLanguage() === "en";
  const place = catalog.find(p => p.experienceId === id);
  if (!place || !groups.length) return null;

  async function report(group: typeof groups[number]) {
    if (busy || !place) return;
    setBusy(true);
    const say = (s:string) => setStatus(old => ({...old,[group.id]:s}));
    try {
      const data = await outingCall("read",group.id,group.secret);
      if (!data || data.mine === null || data.destination !== placeCode(id) ||
        !hasOutingArrival(place,loadTrack(id),data)) {
        say(en ? "Check the destination and time of this group." : "Revisa el destino y la hora de este grupo.");
        return;
      }
      const done = await outingCall("arrive",group.id,group.secret);
      if (!done) throw Error();
      say(done.completed ? (en ? "Everyone arrived!" : "¡Llegaron todos!") :
        (en ? "Arrived " : "Llegaron ") + done.arrived + (en ? " of " : " de ") + done.count);
    } catch {
      say(en ? "Could not confirm. Open the group or retry." : "Falta confirmar. Abre el grupo o vuelve a intentar.");
    } finally { setBusy(false); }
  }
  return groups.map(group => <section key={group.id} style={{marginBottom:16}}>
    <a href={invitePath(group.id)} style={{color:"#42E8F5"}}>{group.title} · {new Date(group.expires-21600000)
      .toLocaleString(en?"en-US":"es-PE",{timeZone:"America/Lima",dateStyle:"short",timeStyle:"short"})} (Perú) ↗</a>
    <button className="pilot-shortcut" type="button" disabled={busy} onClick={()=>void report(group)}>
      {en ? "Tell my group I arrived" : "Informar mi llegada al grupo"}
    </button>
    <small role="status">{status[group.id] || (en ? "Only your confirmation is shared." : "Solo compartes tu confirmación.")}</small>
  </section>);
}
