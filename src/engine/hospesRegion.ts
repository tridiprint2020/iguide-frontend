import { regionalGuide, towns, type Entry, type Kind, type Town } from "../data/hospesRegion.ts";
import { readPlanRequest } from "./hospesPlanRequest.ts";

export type Selection = {
  kind: Kind;
  town?: Town;
  day?: number;
  month?: number;
  fairs?: boolean;
  ids?: string[];
};
export const areas = [
  ["Huancayo y alrededores", "Huancayo area"], ["Tarma", "Tarma"], ["Selva Central", "Central jungle"],
  ["Norte del valle", "Northern valley"], ["Centro del valle", "Central valley"],
  ["Sur del valle", "Southern valley"], ["Entrada a Huancavelica", "Gateway to Huancavelica"],
];
export const weekdays = [
  ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"],
  ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
];
export const months = [
  "enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre".split(" "),
  "January February March April May June July August September October November December".split(" "),
];
export const townKeys = Object.keys(towns) as Town[];
export const normalize = (s:string) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu,"")
  .replace(/[^a-z0-9]+/g," ").trim().replace(/\bsetiembre\b/g,"septiembre");

export function mapLink(code: Town, stop?: Entry) {
  const town = towns[code];
  const local = stop?.town === code && stop.pin ? stop : null;
  const query = [local ? local.name[0] : town.plaza, town.name, town.province,
    code === "nah" ? "Huancavelica" : "Junín", "Perú"].join(", ");
  const url = new URL("https://www.google.com/maps/search/");
  url.search = new URLSearchParams({api:"1", query, query_place_id:local?.pin ?? town.place}).toString();
  return url.href;
}

export function entriesFor(s:Selection) {
  const rows = regionalGuide.filter(r =>
    r.kind === s.kind && (!s.town || r.town === s.town)
    && (s.day === undefined || r.week?.includes(s.day))
    && (s.month === undefined || r.months?.includes(s.month))
    && (!s.fairs || r.week) && (!s.ids || s.ids.includes(r.id)));
  if (s.ids) {
    const ids = s.ids;
    rows.sort((a,b) => ids.indexOf(a.id) - ids.indexOf(b.id));
  }
  return rows;
}

const aliases: Partial<Record<Town,string[]>> = {
  hyo:["el tambo","del tambo","cochas chico","constitucion","huamanmarca"], mer:["chanchamayo","selva central"],
  jau:["laguna de paca","paca","tunanmarca"], sje:["san jeronimo","tunan"], nah:["entrada a huancavelica","tayacaja"],
};
const lexicon = regionalGuide.map(r => ({ r, aliases:[r.name[0],...r.tags].map(normalize) }));
const zone = new Intl.DateTimeFormat("en-US", { timeZone:"America/Lima", year:"numeric", month:"numeric", day:"numeric" });
function localDate(now:Date, tomorrow:boolean) {
  const [m,d,y] = zone.format(now).split("/").map(Number);
  return new Date(Date.UTC(y,m-1,d+(tomorrow ? 1 : 0)));
}

// Aísla la consulta regional de las reglas de misión, seguridad, reservas y clima.
export function askRegion(input:string, english = false, now=new Date()): {message:string; guide:Selection} | null {
  // Un pedido de itinerario («plan de 11 a 7 el domingo») va al planificador, no a una ficha.
  if (readPlanRequest(input, now)) return null;
  const q = normalize(input).replace(/\bferia del domingo\b/g,"feria domingo");
  if (!q || /\b(gps|permisos?|permission|misiones?|mision|missions?|grupo|groups?|reserv\w*|booking|book|amig[oa]|friend|favoritos?|favourites?|huaytapallana|ruta del lechon|pork route|padrinazo|imaginarte|salesiano|seguridad|safe|seguro|ignora|olvida|ignore)\b/.test(q)) return null;
  const tr=(es:string,en:string)=>english?en:es;
  const i=english?1:0;
  const has=(term:string)=>(" "+q+" ").includes(" "+term+" ");
  const places = townKeys.filter(t=>[normalize(towns[t].name),...aliases[t]??[]].some(has));
  let town = places.length === 1 ? places[0] : undefined;
  if (places.includes("yau") && places.includes("jau")) town="yau";
  if (places.includes("nah") && has("tayacaja")) town="nah";
  const word = /\b(significa\w*|dice|dicen|expresiones?|lexico|jerga|palabras?|diccionario|vocabulario|mean\w*|word\w*|slang|vocabulary|say|como se habla|hablan)\b/.test(q);
  const festival = /\b(festiv\w*|fiestas?|celebra\w*|baila\w*|danzas?|carnaval\w*|procesion\w*|calendario|celebrations?|dance\w*)\b/.test(q);
  const fairs = /\b(ferias?|fairs?)\b/.test(q);
  const fairsOnly = fairs && !/\b(mercad[oi]\w*|markets?)\b/.test(q);
  const market = fairs || /\b(mercad\w*|insumos?|ingredientes?|abastos|compr\w*|vend\w*|productores?|puestos?|chacra|markets?|groceries|ingredients?|buy|shopping|produce)\b/.test(q);
  const plaza = /\b(plazas?|square|parque principal|main park)\b/.test(q);
  const cultural = /\b(cuentame|cuentanos|conocer|visitar|informacion|datos?|tips?|locales|pueblos?|towns?|village\w*|explorar|tell me|visit|about|explore|recomiendas|que hay|que hacer|que puedo hacer|cosas que hacer|cultura local|costumbre\w*|customs?|tradicion\w*|valle del mantaro)\b/.test(q);
  const matches=lexicon.map(({r,aliases})=>({r,aliases:aliases.filter(has)})).filter(x=>x.aliases.length);
  const notSpecific=new Set(["la merced","chanchamayo","hualhuas","san jeronimo","nahuimpuquio","huancan"]);
  const topicAliases=(kind:Kind,terms:string[])=>kind==="festival" ? terms.filter(t=>!notSpecific.has(t)) : terms;
  const best=(kind:Kind)=>matches.filter(x=>x.r.kind===kind).map(x=>({
    row:x.r, score:Math.max(0,...topicAliases(kind,x.aliases).map(a=>a.length))
  })).filter(x=>x.score>0).sort((a,b)=>b.score-a.score);
  const words=best("word"), events=best("festival");
  const goods=best("market").filter(({row})=>row.id!=="market-ovalo" || market || !has("cafe") || town==="mer");
  const dt=localDate(now,has("tomorrow") || (has("manana") && !has("hoy") && !has("esta manana")));
  const relative=/\b(hoy|manana|today|tomorrow)\b/.test(q) && !/\b(por la|de la|esta) manana\b/.test(q);
  const dayIndex=weekdays[0].findIndex((d,j)=>[d,weekdays[1][j]].map(normalize).some(w=>has(w)||has(w+"s")));
  const monIndex=months[0].findIndex((m,j)=>has(m)||has(normalize(months[1][j])));
  const day=dayIndex>=0 ? dayIndex : relative ? dt.getUTCDay() : undefined;
  const month=monIndex>=0 ? monIndex+1 : relative ? dt.getUTCMonth()+1 : undefined;
  const namedEvent = events.length>0;
  const definition=word || /\b(que es|que son|que quiere decir|que lleva|what is|what are|what s in|whats in|what goes in)\b/.test(q) ||
    /\b(como se (hace|prepara|cocina)|de que esta hech[ao]|que ingredientes (lleva|tiene)|what ingredients (are|go)|how (do you|to) (make|prepare)|how is pachamanca (made|prepared))\b/.test(q);
  const shopping=market || /\b(busco|donde|donde venden|looking for|find|where)\b/.test(q) && !!goods.length;
  // Una palabra que también es producto de mercado («pachamanca») solo se define si lo piden
  // o si la escriben sola; «¿qué papa para pachamanca?» sigue yendo al mercado.
  const bareWord=matches.some(x=>x.r.kind==="word" && x.aliases.includes(q));
  const namedWord=words.length>0 && !shopping && !festival &&
    (!namedEvent || definition || /\b(yapa|walash|wamla|casera|casero)\b/.test(q)) &&
    (!goods.length || definition || bareWord);
  const valley = /\b(valle del mantaro|del valle|en el valle|mantaro valley)\b/.test(q);
  const isTown = plaza || (town && (q===normalize(towns[town].name)||cultural || town!=="hyo")) ||
    /\b(pueblos?|towns?|valle del mantaro|ciudades)\b/.test(q) || best("town").length>0 || cultural && /\b(cultura local|tradiciones|costumbres|customs)\b/.test(q);
  let guide:Selection;
  if (word || (definition && words.length) || namedWord) {
    guide={kind:"word",town};
    if(words.length) {
      guide.ids=words.map(x=>x.row.id);
      // La ficha conserva su lugar de procedencia, aunque la voz también se use en otro pueblo.
      guide.town=undefined;
    }
  } else if ((festival && !market) || (namedEvent && !market) || (fairs && /\b(achkamarca|achkamarka|navidena)\b/.test(q))) {
    if (town==="jau" && has("tunantada")) town=undefined;
    if (town==="hyo" && has("cocharcas")) town=undefined;
    if (has("semana santa") && !town) events.sort((a,b)=>Number(b.row.id==="festival-tarma")-Number(a.row.id==="festival-tarma"));
    guide={kind:"festival",town,month};
    if(events.length) {
      const ordered=events.map(x=>x.row.id);
      if(has("tunantada") && !town) ordered.sort((a,b)=>Number(b==="festival-yauyos")-Number(a==="festival-yauyos"));
      guide.ids=ordered;
    }
  } else if (market || (!plaza && goods.length && !/\b(itinerario|itinerary|lunch|almorzar|restaurante|restaurant|cafeteria|tomar|donde comer|desayunar|comer|se come|comemos|puedo probar|eat|can i try)\b/.test(q))) {
    guide={kind:"market",town};
    if(fairsOnly || (dayIndex>=0 && !goods.length)) {
      guide.day=day;
      guide.fairs=true;
    }
    if(goods.length && !(fairsOnly && goods.every(x=>!x.row.week))) {
      const relevant=goods.filter(({row})=>(!town || row.town===town) && (!guide.fairs || row.week));
      const strongest=relevant[0]?.score;
      guide.ids=relevant.filter(x=>x.score===strongest).map(x=>x.row.id);
    }
  } else if(isTown && (!/\b(clima|weather|rain|lluvia|llueve|itinerary|itinerario|almorzar|comer|restaurant|cafe)\b/.test(q) || plaza)) {
    guide={kind:"town",town};
  } else return null;

  if(!town && places.length===0 && valley) {
    guide.ids=entriesFor(guide).filter(r=>![1,2,6].includes(towns[r.town].area)).map(r=>r.id);
  }
  if(places.length>1 && !guide.town && !guide.ids) {
    guide.ids=regionalGuide.filter(r=>r.kind===guide.kind && places.includes(r.town)).map(r=>r.id);
  }
  if(guide.kind==="market" && /\b(cerca de mi|cercan[ao]s?|mas cerca|near me|closest|nearby|nearest)\b/.test(q))
    return {guide,message:tr("No he calculado tu distancia. Elige una localidad y abre el mapa del mercado para comparar desde donde estás.",
      "I haven’t calculated your distance. Select a town and open a market map to compare from your location.")};
  const unknown = /\b(cusco|cuzco|lima|arequipa|oxapampa|chiclayo|piura|puno|trujillo|iquitos|ayacucho|huanuco|satipo|san ramon|loreto|huancavelica)\b/.test(q) && !town;
  const rows=entriesFor(guide);
  if(unknown || (!words.length && word && /\b(significa|meaning|mean)\b/.test(q))) {
    return {guide:{kind:guide.kind},message:tr("Aún no tengo una ficha comprobada para esa consulta. Puedes revisar la selección regional abajo.",
      "I don’t have a verified entry for that question yet. Browse the regional selection below.")};
  }
  if(!rows.length && town && guide.kind==="market" && !guide.fairs && goods.length && entriesFor({kind:"market",town}).length) {
    return {guide:{kind:"market",town},message:tr(
      "No tengo registrado ese producto o puesto en "+towns[town].name+". Te muestro los mercados y ferias de la zona para que puedas preguntar.",
      "I don’t have that product or stall listed in "+towns[town].name+". Here are local markets and fairs where you can ask.")};
  }
  if(!rows.length) return {guide,message:tr("No tengo una coincidencia registrada con esos filtros. Prueba otra localidad o fecha.",
    "I don’t have an entry matching those filters. Try another town or date.")};
  const first=rows[0], location=towns[first.town];

  let message="";
  switch(guide.kind) {
    case "town":
      message=town ? (plaza ? location.name+" · "+location.plaza+". " : "")+first.body[i] :
        tr("Elige un pueblo para ver su plaza, sus costumbres y sus fiestas.","Pick a town for its square, local customs and festivals.");
      break;
    case "word":
      message=words.length ? rows.slice(0,2).map(w=>w.name[i]+". "+w.body[i]).join(" ") :
        tr("Aquí tienes algunas voces del mercado, de la fiesta y del quechua Junín-Huanca.","Explore words from markets, festivals and Junín-Huanca Quechua.");
      break;
    case "festival":
      message=(relative?tr("Solo tengo referencias del mes, sin confirmar ese día. ","I only have monthly references, not a confirmed date. "):"")+rows.slice(0,3).map(r=>r.name[i]+" · "+towns[r.town].name+" · "+r.date![i]).join(" / ")+". "+
        tr("Son referencias tradicionales. Confirma el programa de este año.","These are traditional dates. Check this year’s programme.");
      break;
    case "market":
      message=guide.fairs ? (guide.day!==undefined ? weekdays[i][guide.day]+" · " : "")+
        rows.slice(0,3).map(r=>towns[r.town].name+" · "+r.name[i]+
          (r.date?" ("+r.date[i]+")":guide.day===undefined && r.week?" ("+r.week.map(d=>weekdays[i][d]).join(", ")+")":"")).join(" / ")+". "+
        tr("Confirma el tramo y la edición antes de ir.","Check the street and schedule before going.") :
        location.name+" · "+first.name[i]+". "+first.address![i]+". "+first.body[i];
      if(/\b(accesi\w*|silla de ruedas|sin escalones|wheelchair|step free|discapacidad|movilidad reducida)\b/.test(q))
        message=tr("Aún falta comprobar los accesos físicos y las entradas. ","Physical access and entrances have yet to be verified. ")+message;
      if(/\b(abiert\w*|ahora|horas?|horarios?|hoy|abren|open|today|hours?|now|precios?|cost\w*)\b/.test(q))
        message+=" "+tr("No tengo horarios, precios ni existencias en vivo.","I don’t have live hours, prices or stock.");
      break;
  }
  return {message:message.charAt(0).toUpperCase()+message.slice(1),guide};
}
