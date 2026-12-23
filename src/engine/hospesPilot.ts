import {askRegion,type Selection} from "./hospesRegion";
import {planSearch, readPlanRequest} from "./hospesPlanRequest";
import {catalog} from "../data/catalog";
import {findHospesHelp} from "./hospesHelp";
import {getExperienceOpeningStatus, getExperienceScheduleLabel, getScheduleReadiness} from "./experienceScheduleEngine";
import {correctQuestion, findNamedPlace, fixDays, plainWords} from "./hospesUnderstand";
import {regionalGuide, towns} from "../data/hospesRegion";
import {noticeById} from "../data/seasonNotices";
import {getAppLanguage,tx} from "../i18n";

type Intent = {topic:string; tone:string; interests:string[]};
/** `suggestion`: pregunta corregida que la persona puede tocar. `unknown`: Hospes no entendió. */
export type Answer = {message:string; guide?:Selection; path?:string; action?:string; suggestion?:string; unknown?:boolean};
let words:Set<string>|undefined;
/** Palabras que Hospes conoce: lugares, pueblos, comidas, fiestas y ayuda. */
const vocabulary=()=>words??=new Set([
  ...catalog.map(p=>p.title),...Object.values(towns).map(t=>t.name),
  ...regionalGuide.flatMap(r=>[...r.name,...r.tags]),...findHospesHelp("").map(t=>t.keywords),
  "comida comer almorzar almuerzo cena desayuno restaurante cultura museo historia galeria aventura artesania discoteca mirador fotografia",
  "mercado feria ferias fiesta fiestas plaza pueblo pueblos significa itinerario reserva lunes martes miercoles jueves viernes sabado domingo",
  "donde cuando quiero puedo queda horario abierto cerrado lugar lugares visitar conocer tengo hacer cerca",
  "lunch dinner museum market fairs festival where when open closed visit monday tuesday wednesday thursday friday saturday sunday",
].flatMap(plainWords));
const simplify=(s:string)=>s.toLowerCase().normalize("NFD").replace(/\p{M}/gu,"").replace(/[^a-z0-9]+/g," ").trim();
const hints:Record<string,RegExp>={
  gastronomy:/\b(comida|comer|se come|comemos|puedo probar pachamanca|can i try pachamanca|almorzar|almuerzo|cena|gastronomia|desayuno|cafe|cafes|restaurant|lunch|eat|food|dinner)\b/,
  culture:/\b(cultura|cultural|museos?|arte|historia|galeria|museum|art|gallery|culture|history)\b/,
  adventure:/\b(aventura|adventure|trekking)\b/,crafts:/\b(artesania|crafts?|artesanias)\b/,
  festivals:/\b(festival|fiestas|festivals)\b/,nightlife:/\b(discoteca|nightlife|bar)\b/,
  photography:/\b(miradores|mirador|fotografia|photography|viewpoint)\b/
};
/** «¿Dónde hay un hotel?», «quiero una cerveza»: se contesta con lugares, no con un formulario. */
const categories:{ask:RegExp; type:string; label:[string,string]}[]=[
  {ask:/\b(hotel(es)?|hospedaje|hostal(es)?|hostel|alojamiento|donde dormir|lodging|where to stay)\b/,type:"hotel",label:["Para hospedarte","To stay"]},
  {ask:/\b(discotecas?|bailar esta noche|donde bailar|salir a bailar|nightclubs?|clubbing)\b/,type:"nightclub",label:["Para bailar","To dance"]},
  {ask:/\b(cervezas?|tragos?|bar(es)?|cocteles?|beers?|drinks?|cocktails?)\b/,type:"bar",label:["Para tomar algo","For a drink"]},
  {ask:/\b(cafeterias?|tomar (un )?cafe|un cafe|coffee)\b/,type:"cafe",label:["Para un café","For coffee"]},
  {ask:/\b(artesanias?|souvenirs?|recuerdos? para llevar|crafts?)\b/,type:"craft",label:["Artesanía","Crafts"]},
  {ask:/\b(museos?|museums?)\b/,type:"museum",label:["Museos","Museums"]},
  {ask:/\b(comer|almorzar|cenar|restaurantes?|restaurants?|eat|lunch|dinner)\b/,type:"restaurant",label:["Para comer","To eat"]},
];
// Un plato, un pueblo o una fecha concreta los contesta mejor la guía regional o el planificador.
const askRegionFirst=/\b(pachamanca|papa|trucha|cuy|lechon|mercados?|ferias?|fiestas?|festival\w*|itinerario|pueblo|jauja|concepcion|chupaca|tarma|san jeronimo|sapallanga|domingo|lunes|martes|miercoles|jueves|viernes|sabado|manana)\b/;
export const validInterests=(xs: string[])=>Object.keys(hints).filter(k=>xs.includes(k));
export function localAnswer(question:string, intent?:Intent|null, now=new Date(), corrected=false):Answer {
  const en=getAppLanguage()==="en";
  const tr=(es:string,english:string)=>en?english:es;
  question=fixDays(question);
  const q=simplify(question);
  const exact=(word:string)=>(" "+q+" ").includes(" "+word+" ");
  const topic=intent?.topic;
  const frustrated=intent?.tone==="frustrated" || /\b(fallo|otra vez|yo queria|me diste|i asked|disappointed|me mandaste)\b/.test(q);
  const intro=frustrated?tr("Entiendo la molestia. Vamos a revisarlo. ","I understand how frustrating that is. Let’s take another look. "):"";
  const say=(message:string,path?:string,action?:string)=>({message:intro+message,path,action});
  const faq=(id:string)=>findHospesHelp("").find(t=>t.id===id);
  // Lo urgente va primero. Fuente: gob.pe y El Peruano (105, 106, 116), consultado el 23/12/2026.
  if(/\b(emergencias?|auxilio|policia|ambulancia|bomberos|me robaron|robo|asalto|accidente|hospital|emergency|police|ambulance|robbed|stolen|accident)\b/.test(q))
    return say(tr("Si es una emergencia, llama ahora: Policía 105 · SAMU (ambulancia) 106 · Bomberos 116. Si el 106 no responde en tu zona, llama al 116 o ve al hospital más cercano.",
      "In an emergency, call now: Police 105 · SAMU (ambulance) 106 · Firefighters 116. If 106 does not answer in your area, call 116 or go to the nearest hospital."));
  const fair=noticeById("feria-navidena-2026",now);
  if(fair && /\b(navid\w*|christmas|villancicos?|nacimientos?)\b/.test(q))
    return say(tx(fair.title)+". "+tx(fair.body),"/expedition/paseo-calle-real",tr("Ver el paseo","See the walk"));
  if(/\b(trafico|transito|congestion|traffic)\b/.test(q))
    return say(tr("En Huancayo siempre hay más tráfico durante las fiestas: los taxis y buses tardan más. Sal con tiempo y, en el centro, camina si puedes.",
      "Huancayo always has more traffic during festivities: taxis and buses take longer. Leave early and, downtown, walk if you can."));
  if(/^(hola|buenas|buenos dias|buenas (tardes|noches)|hello|hi|hey|good (morning|afternoon|evening))( hospes)?$/.test(q))
    return say(tr("¡Hola! Soy Hospes, tu guía local. Pregúntame por un lugar, una comida, una feria o qué hacer hoy en Huancayo.",
      "Hi! I’m Hospes, your local guide. Ask me about a place, a dish, a fair or what to do in Huancayo today."));
  if(/^(muchas )?(gracias|thanks|thank you)( hospes)?$/.test(q))
    return say(tr("¡Con gusto! Disfruta Huancayo.","You’re welcome! Enjoy Huancayo."));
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
  // Tampoco hace falta escribirlo perfecto: «mercado artesanías huamanmarca» también lo nombra.
  const active=catalog.filter(p=>p.isActive);
  const literal=active.filter(p=>simplify(p.title).split(" ").length>=3 && exact(simplify(p.title)))
    .sort((a,b)=>b.title.length-a.title.length)[0];
  const guess=literal?null:findNamedPlace(question,active);
  const named=literal ?? (guess?.strong?guess.place:undefined);
  const suggest=(fixed:string):Answer=>({...say(tr("No entendí bien tu pregunta. ¿Quisiste decir «"+fixed+"»?","I didn’t quite get that. Did you mean “"+fixed+"”?")),suggestion:fixed});
  // «pachamanka», «chupaka»: antes de responder otra cosa, pregunta por el plato o pueblo que quiso escribir.
  if(!named && !corrected && !askRegionFirst.test(q)){
    const fixed=correctQuestion(question,vocabulary());
    if(fixed && askRegionFirst.test(fixed))return suggest(fixed);
  }
  const wantedType=named||guess?undefined:categories.find(c=>c.ask.test(q));
  if(wantedType && !topic && !frustrated && Object.keys(hints).filter(k=>hints[k].test(q)).length<=1 &&
    !askRegionFirst.test(q) && !/\b(plan|itinerary|llueve|lluvia|rain)\b/.test(q)){
    const cheap=/\b(barat[oa]s?|economic[oa]s?|cheap|budget)\b/.test(q);
    const options=active.filter(p=>p.type===wantedType.type).map(p=>({p,
      open:getScheduleReadiness(p)==="ready"&&getExperienceOpeningStatus(p,now).isOpen,
      budget:"priceRange" in p&&p.priceRange==="budget", pick:"founderPick" in p&&!!p.founderPick,
    })).sort((a,b)=>(cheap?Number(b.budget)-Number(a.budget):0)||Number(b.open)-Number(a.open)||Number(b.pick)-Number(a.pick));
    if(options.length){
      const list=options.slice(0,3).map(o=>o.p.title+(o.open?tr(" (abierto ahora)"," (open now)"):"")+(o.pick?tr(" ★ del Fundador"," ★ Founder’s pick"):"")).join(" · ");
      const note=cheap&&!options.some(o=>o.budget)?tr(" Aún no tengo precios confirmados para comparar."," I don’t have confirmed prices to compare yet."):"";
      return say(wantedType.label[en?1:0]+": "+list+"."+note,"/explorer?types="+wantedType.type,
        options.length>1?tr("Ver los "+options.length,"See all "+options.length):tr("Ver","View"));
    }
  }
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
  const place=named ?? matches.sort((a,b)=>b.title.length-a.title.length)[0] ?? guess?.place;
  const typo=!!guess?.typo && place===guess.place;
  if(place){
    const schedule=getScheduleReadiness(place)==="ready"?getExperienceScheduleLabel(place):null;
    const info=place.type==="expedition" && place.advancePlanning
      ? tr("Requiere planificación previa. Revisa las condiciones antes de organizar el viaje.","This trip needs advance planning. Review the conditions before arranging your visit.")
      : schedule || tr("Falta verificar el horario. Confírmalo antes de salir.","Hours are unverified. Please check before heading out.");
    const sunday = /domingo|sunday/.test(q) && "weeklySchedule" in place && place.weeklySchedule &&
      ![place.weeklySchedule,...(place.weeklySchedule.additionalPeriods??[])].some(period=>period.days.includes(0))
      ? tr("Los domingos está cerrado. ","Closed on Sundays. "):"";
    const cost=place.experienceId==="CAF-0103"?tr(" El ingreso es libre. Las actividades pueden tener costo."," Entry is free. Activities may cost extra."):"";
    // «¿Dónde queda?» y «¿está abierto?» se contestan de frente.
    const address=/\b(donde|queda|ubicad[oa]|direccion|llego|llegar|where|address|find)\b/.test(q) && "address" in place && place.address
      ? place.address+". ":/\b(donde|queda|direccion|llego|llegar|where|address)\b/.test(q)
        ? tr("Abre la ficha para verlo en el mapa. ","Open the listing to see it on the map. "):"";
    const status=schedule && /\b(abiert[oa]|abre|ahora|open|now)\b/.test(q) && !/domingo|sunday/.test(q)
      ? getExperienceOpeningStatus(place,now).isOpen?tr("Ahora está abierto. ","Open now. "):tr("Ahora está cerrado. ","Closed now. "):"";
    const meant=typo?tr("¿Quisiste decir «"+place.title+"»? ","Did you mean “"+place.title+"”? "):place.title+" · ";
    return say(meant+address+status+sunday+info+cost,"/expedition/"+encodeURIComponent(place.slug),tr("Consultar la ficha","Check the listing"));
  }
  if(/(no carga|aseguras|promise|forecast is down|seguro que no llueve)/.test(q))
    return say(tr("No puedo prometerte que no va a llover. Si falta el pronóstico, conviene elegir un lugar bajo techo.","I can't promise dry weather. When the forecast is missing, an indoor stop is a good choice."));
  const interests=validInterests([...(Array.isArray(intent?.interests)?intent.interests:[]),
    ...Object.keys(hints).filter(k=>hints[k].test(q))]);
  if(frustrated && /domingo|sunday/.test(q) && interests.includes("culture")){
    // Imaginarte es un bar artesanal, no cultura. El domingo la opción cultural es el Parque de la Identidad.
    const museum=catalog.find(p=>p.experienceId==="MUS-0001"&&p.isActive);
    const park=catalog.find(p=>p.slug==="parque-identidad"&&p.isActive);
    const museumSunday=!!museum && "weeklySchedule" in museum && !!museum.weeklySchedule &&
      [museum.weeklySchedule,...(museum.weeklySchedule.additionalPeriods??[])].some(period=>period.days.includes(0));
    if(museum && !museumSunday && park)
      return say(tr("Dos cafés no cubren tu pedido de cultura. El Museo Salesiano cierra los domingos; te propongo el Parque de la Identidad Wanka, al aire libre.",
        "Two cafés missed your request for culture. The Salesiano museum closes on Sundays; try the Parque de la Identidad Wanka, outdoors."),
        "/expedition/"+park.slug,tr("Ver el parque","See the park"));
  }
  if(topic==="plan"||interests.length>0){
    const mixed=interests.includes("gastronomy")&&interests.includes("culture");
    return say((mixed?tr("Busquemos dónde comer y una visita cultural. Si llueve, revisaré primero las opciones bajo techo. ","Let's look for a meal and a cultural stop. If it rains, I'll check indoor options first. "):"")+
      tr("Elige el día, las horas y cómo te moverás. Te avisaré si falta una opción compatible.","Choose a day, time window and travel method. I'll flag any interest I can't fit."),
      "/itinerario?intereses="+interests.join(","),tr("Preparar mi plan","Prepare my plan"));
  }
  if(/\b(nin[oa]s?|hij[oa]s?|familia|kids?|children|family)\b/.test(q))
    return say(tr("Con niños, prueba a buscar a los Guardianes: cada misión desbloquea uno y pueden posar con él en realidad aumentada. El Parque de la Identidad Wanka es un buen comienzo.",
      "With kids, try finding the Guardians: each mission unlocks one and they can pose with it in augmented reality. Parque de la Identidad Wanka is a good start."),"/guardianes",tr("Ver los Guardianes","See the Guardians"));
  if(/\b(banos?|farmacias?|boticas?|cajeros?|wifi|bancos?|grifos?|lavanderias?|toilets?|restrooms?|pharmacy|atm|bank)\b/.test(q))
    return say(tr("Todavía no tengo ese servicio en la guía. Búscalo en Google Maps, que muestra lo más cercano a ti.",
      "I don’t have that service in the guide yet. Google Maps can show the closest one to you."));
  const hit=faq(topic??"")??findHospesHelp(q)[0];
  if(hit)return say(tx(hit.answer));
  if(!corrected){
    const fixed=correctQuestion(question,vocabulary());
    if(fixed && !localAnswer(fixed,intent,now,true).unknown)
      return suggest(fixed);
  }
  return {...say(tr("No comprendí tu pregunta. Escríbela de otra forma: el nombre de un lugar, una comida, un pueblo o un día. Por ejemplo: «ferias los jueves».",
    "I didn’t understand your question. Try the name of a place, a dish, a town or a day. For example: “Thursday fairs”.")),unknown:true};
}
