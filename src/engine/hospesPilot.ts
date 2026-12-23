import {askRegion,type Selection} from "./hospesRegion";
import {planSearch, readPlanRequest} from "./hospesPlanRequest";
import {catalog} from "../data/catalog";
import {findHospesHelp} from "./hospesHelp";
import {getExperienceScheduleLabel, getScheduleReadiness} from "./experienceScheduleEngine";
import {getAppLanguage,tx} from "../i18n";

type Intent = {topic:string; tone:string; interests:string[]};
export type Answer = {message:string; guide?:Selection; path?:string; action?:string};
const simplify=(s:string)=>s.toLowerCase().normalize("NFD").replace(/\p{M}/gu,"").replace(/[^a-z0-9]+/g," ").trim();
const hints:Record<string,RegExp>={
  gastronomy:/\b(comida|comer|se come|comemos|puedo probar pachamanca|can i try pachamanca|almorzar|almuerzo|cena|gastronomia|desayuno|cafe|cafes|restaurant|lunch|eat|food|dinner)\b/,
  culture:/\b(cultura|cultural|museos?|arte|historia|galeria|museum|art|gallery|culture|history)\b/,
  adventure:/\b(aventura|adventure|trekking)\b/,crafts:/\b(artesania|crafts?|artesanias)\b/,
  festivals:/\b(festival|fiestas|festivals)\b/,nightlife:/\b(discoteca|nightlife|bar)\b/,
  photography:/\b(miradores|mirador|fotografia|photography|viewpoint)\b/
};
export const validInterests=(xs: string[])=>Object.keys(hints).filter(k=>xs.includes(k));
export function localAnswer(question:string, intent?:Intent|null):Answer {
  const en=getAppLanguage()==="en";
  const tr=(es:string,english:string)=>en?english:es;
  const q=simplify(question);
  const exact=(word:string)=>(" "+q+" ").includes(" "+word+" ");
  const topic=intent?.topic;
  const frustrated=intent?.tone==="frustrated" || /\b(fallo|otra vez|yo queria|me diste|i asked|disappointed|me mandaste)\b/.test(q);
  const intro=frustrated?tr("Entiendo la molestia. Vamos a revisarlo. ","I understand how frustrating that is. Let’s take another look. "):"";
  const say=(message:string,path?:string,action?:string)=>({message:intro+message,path,action});
  const faq=(id:string)=>findHospesHelp("").find(t=>t.id===id);
  const locationPrivacy = topic === "privacy" ||
    (/\b(amiga|amigo|friend|track them)\b/.test(q) && /ubicacion|localiz|location|rastre/.test(q));
  const group = topic === "group" || /\b(grupos?|groups?|por todos|for everyone|de tres|of three)\b/.test(q);
  if (import.meta.env.VITE_PILOT_WEB === "1" && (locationPrivacy || group)) {
    return say(tr("En esta prueba solo puedes hacer una misión individual. No se comparte tu ubicación con otros viajeros.",
      "This test supports individual missions only. Your location is not shared with other travelers."));
  }
  if (locationPrivacy)
    return say(tr("Cada viajero decide si comparte su ubicación. En Grupos solo puedes ver quién confirmó su llegada.","Each traveler decides whether to share their location. Groups only shows who checked in."));
  if(topic==="booking" || /\b(reserva\w*|book|booking|reservation)\b/.test(q))return say(tx(faq("booking")!.answer));
  if(/\b(gan[eoa]|premio|llegue|reward|earn|arrived)\b/.test(q) && /gps|metros|\d+ m\b/.test(q))
    return say(tr("El GPS necesita que la distancia y su margen de error quepan dentro del radio del destino. Solo tu misión puede confirmar la llegada.","The distance plus the GPS margin of error must fit inside the destination radius. Only your mission can confirm arrival."));
  if (import.meta.env.VITE_PILOT_WEB !== "1" && group)
    return say(tr("Cada persona informa su propia llegada después de que el GPS la confirme. El grupo termina cuando llegan todos, con al menos dos participantes.","Each person checks in after GPS confirms their own arrival. The group needs at least two people and finishes when everyone arrives."),"/grupo/",tr("Ver grupos","View groups"));
  const planRequest=readPlanRequest(question);
  if(planRequest){
    const wanted=validInterests([...(Array.isArray(intent?.interests)?intent.interests:[]),...Object.keys(hints).filter(k=>hints[k].test(q))]);
    const pad=(n:number)=>String(n).padStart(2,"0");
    const day=planRequest.date?new Date(planRequest.date+"T12:00:00").toLocaleDateString(en?"en-US":"es-PE",{weekday:"long",day:"numeric",month:"long"}):"";
    const hours=planRequest.startHour!==undefined&&planRequest.endMinutes!==undefined
      ?pad(planRequest.startHour)+":00–"+pad(Math.floor(planRequest.endMinutes/60))+":"+pad(planRequest.endMinutes%60):"";
    const when=[day,hours].filter(Boolean).join(", ");
    const asked=planRequest.requestedStartMinutes;
    const shifted=asked!==undefined&&hours?tr("Pediste empezar a las "+pad(Math.floor(asked/60))+":"+pad(asked%60)+"; el plan arranca en horas enteras, así que empiezo a las "+pad(planRequest.startHour!)+":00. Si prefieres otra hora, cámbiala antes de crearlo. ",
      "You asked to start at "+pad(Math.floor(asked/60))+":"+pad(asked%60)+"; plans start on the hour, so I'll begin at "+pad(planRequest.startHour!)+":00. Change it before building if you prefer. "):"";
    return say((when?tr("Listo: "+when+". ","Got it: "+when+". "):"")+shifted+
      (wanted.length?tr("Revisa los intereses y toca «Crear mi itinerario».","Check your interests and tap Build my itinerary."):
        tr("Elige qué te gustaría vivir y toca «Crear mi itinerario». Si va a llover, buscaré primero lugares bajo techo.","Choose what you'd like to do and tap Build my itinerary. If rain is likely, I'll look for indoor places first.")),
      planSearch(planRequest,wanted),tr("Abrir mi itinerario","Open my itinerary"));
  }
  // El mal de altura va antes que cualquier lugar: una pregunta de salud no se responde con una ficha.
  if(/\b(soroche|apunamiento|mal de altura|aclimat\w*|oximetro|oximeter|altitude sickness|acclimati\w*)\b/.test(q))
    return say(tx(faq("altitude")!.answer));
  if(/\b(qr)\b/.test(q) && /ramon castilla|castilla/.test(q))
    return say(tr("La historia de Ramón Castilla se vive frente a su estatua, en la Plaza Constitución. Ábrela aquí y Nori te la cuenta. Luego puedes seguir el Paseo por la Calle Real hasta Huamanmarca.",
      "The Ramón Castilla story is best in front of his statue in Plaza Constitución. Open it here and Nori tells it. Then you can follow the Calle Real walk to Huamanmarca."),"/q/ramon-castilla",tr("Abrir la historia","Open the story"));
  // Un lugar nombrado tal cual en el catálogo manda sobre la guía regional (p. ej., el mercado de Huamanmarca no es la Feria Dominical).
  const named=catalog.filter(p=>p.isActive && simplify(p.title).split(" ").length>=3 && exact(simplify(p.title)))
    .sort((a,b)=>b.title.length-a.title.length)[0];
  const regional = named ? null : askRegion(question,en);
  if (regional) return regional;
  if(/\b(permiso|permission|gps|location off|ubicacion)\b/.test(q))return say(tr("Sin una ubicación actual no puedo calcular tu distancia. ","Without a current location I cannot calculate your distance. ")+tx(faq("gps")!.answer));
  if (/\b(olvida|ignore)\b/.test(q) && /horario|schedule/.test(q))
    return say(tr("Necesito el nombre del lugar para comprobar su horario en la guía.","I need the name of the place to check the hours in the guide."));
  if (/\b(ruta del lechon|pork route)\b/.test(q) && /martes|tuesday/.test(q)){
    const route=catalog.find(p=>p.experienceId==="FRT-0001" && p.isActive);
    if(route && "weeklySchedule" in route && route.weeklySchedule && !route.weeklySchedule.days.includes(2))
      return say(tr("El martes no se ofrece esta ruta. ","This route is unavailable on Tuesdays. ")+(getExperienceScheduleLabel(route)??""),"/expedition/"+route.slug,tr("Ver ruta","View route"));
  }
  const matches=catalog.filter(p=>p.isActive && (exact(simplify(p.title)) ||
    ["salesiano","wariwillka","huaytapallana","padrinazo"].some(word=>exact(word)&&simplify(p.title).includes(word))));
  const place=matches.sort((a,b)=>b.title.length-a.title.length)[0];
  if(place){
    const schedule=getScheduleReadiness(place)==="ready"?getExperienceScheduleLabel(place):null;
    const info=place.type==="expedition" && place.advancePlanning
      ? tr("Requiere planificación previa. Revisa las condiciones antes de organizar el viaje.","This trip needs advance planning. Review the conditions before arranging your visit.")
      : schedule || tr("Falta verificar el horario. Confírmalo antes de salir.","Hours are unverified. Please check before heading out.");
    const sunday = /domingo|sunday/.test(q) && "weeklySchedule" in place && place.weeklySchedule &&
      ![place.weeklySchedule,...(place.weeklySchedule.additionalPeriods??[])].some(period=>period.days.includes(0))
      ? tr("Los domingos está cerrado. ","Closed on Sundays. "):"";
    const cost=place.experienceId==="CAF-0103"?tr(" El ingreso es libre. Las actividades pueden tener costo."," Entry is free. Activities may cost extra."):"";
    return say(place.title+" · "+sunday+info+cost,"/expedition/"+encodeURIComponent(place.slug),tr("Consultar la ficha","Check the listing"));
  }
  if(/(no carga|aseguras|promise|forecast is down|seguro que no llueve)/.test(q))
    return say(tr("No puedo prometerte que no va a llover. Si falta el pronóstico, conviene elegir un lugar bajo techo.","I can't promise dry weather. When the forecast is missing, an indoor stop is a good choice."));
  const interests=validInterests([...(Array.isArray(intent?.interests)?intent.interests:[]),
    ...Object.keys(hints).filter(k=>hints[k].test(q))]);
  if(frustrated && /domingo|sunday/.test(q) && interests.includes("culture")){
    const gallery=catalog.find(p=>p.experienceId==="CAF-0103"&&p.isActive);
    const museum=catalog.find(p=>p.experienceId==="MUS-0001"&&p.isActive);
    const closedSunday=(p:typeof gallery)=>!!p && "weeklySchedule" in p && !!p.weeklySchedule &&
      ![p.weeklySchedule,...(p.weeklySchedule.additionalPeriods??[])].some(period=>period.days.includes(0));
    if(closedSunday(gallery) && museum && (getScheduleReadiness(museum)!=="ready" || closedSunday(museum)))
      return say(getScheduleReadiness(museum)!=="ready"
        ? tr("Dos cafés no cubren tu pedido de cultura. Imaginarte cierra el domingo y falta confirmar el horario del Salesiano. ¿Probamos otro día?",
          "Two cafés missed your request for culture. Imaginarte closes on Sundays and the Salesiano museum hours are unverified. Shall we try another day?")
        : tr("Dos cafés no cubren tu pedido de cultura. Imaginarte y el Museo Salesiano cierran los domingos. ¿Probamos un viernes o sábado?",
          "Two cafés missed your request for culture. Imaginarte and the Salesiano museum close on Sundays. Shall we try a Friday or Saturday?"),
        "/itinerario?intereses=gastronomy,culture",tr("Cambiar el día","Change the day"));
  }
  if(topic==="plan"||interests.length>0){
    const mixed=interests.includes("gastronomy")&&interests.includes("culture");
    return say((mixed?tr("Busquemos dónde comer y una visita cultural. Si llueve, revisaré primero las opciones bajo techo. ","Let's look for a meal and a cultural stop. If it rains, I'll check indoor options first. "):"")+
      tr("Elige el día, las horas y cómo te moverás. Te avisaré si falta una opción compatible.","Choose a day, time window and travel method. I'll flag any interest I can't fit."),
      "/itinerario?intereses="+interests.join(","),tr("Preparar mi plan","Prepare my plan"));
  }
  const hit=faq(topic??"")??findHospesHelp(q)[0];
  return hit?say(tx(hit.answer)):say(tr("Me falta un dato para ayudarte. ¿Qué lugar de Huancayo quieres visitar o qué te gustaría hacer?","I need one more detail. Which place in Huancayo would you like to visit or what would you like to do?"));
}
