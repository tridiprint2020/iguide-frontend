import assert from "node:assert/strict";
import {test} from "node:test";
import {regionalGuide, towns, references} from "../src/data/hospesRegion.ts";
import {askRegion, entriesFor, mapLink, townKeys} from "../src/engine/hospesRegion.ts";

test("Todas las fichas tienen fuentes, dos idiomas y enlaces de mapa sin ubicación del turista",()=>{
  const pins=new Set();
  assert.equal(new Set(regionalGuide.map(r=>r.id)).size, regionalGuide.length);
  for(const row of regionalGuide) {
    assert(towns[row.town] && row.refs.length);
    for(const id of row.refs) assert.match(references[id].url,/^https:\/\//);
    assert(row.name.every(Boolean)&&row.body.every(Boolean));
    if(row.kind==="market"){
      assert(row.address.every(Boolean)&&row.question.every(Boolean));
      if(!row.week) assert(row.pin);
      if(row.week)assert(row.week.every(d=>d>=0&&d<7));
    }
    if(row.kind==="festival")assert(row.date.every(Boolean)&&row.months.every(m=>m>=1&&m<=12));
    const url=new URL(mapLink(row.town,row));
    assert.equal(url.origin,"https://www.google.com");
    assert.equal(url.searchParams.get("query_place_id"),row.pin??towns[row.town].place);
    assert(!url.searchParams.has("origin"));
    assert.match(url.searchParams.get("query_place_id"),/^ChIJ[\w-]+$/);
    pins.add(towns[row.town].place);
  }
  assert.equal(pins.size,townKeys.length);
});
test("Cada localidad se encuentra por tema y tiene plaza y fiesta",()=>{
  for (const town of townKeys) {
    const name=towns[town].name;
    for(const [kind,prefix] of [["town","Costumbres de "],["festival","Fiestas de "],["town","Plaza de "],["market","Mercados de "]]) {
      const guide=askRegion(prefix+name).guide;
      assert.equal(guide.kind,kind); assert.equal(guide.town,town);
      assert.equal(entriesFor(guide).length, entriesFor({kind,town}).length);
      if(kind!=="market") assert(entriesFor(guide).length);
    }
  }
});
test("Se puede consultar individualmente cada ficha por nombre",()=>{
  for (const row of regionalGuide) {
    const q={word:"Qué significa ",market:"Mercado ",festival:"Fiesta de ",town:"Costumbres de "}[row.kind]+
      (row.kind==="town"?towns[row.town].name:row.name[0]);
    const a=askRegion(q);
    assert(a && entriesFor(a.guide).includes(row),q);
  }
});
const probes=[
  ["¿Dónde compro los ingredientes de la papa a la huancaína?", "market-modelo",/ají amarillo/],
  ["¿Dónde compro papa en Huancayo?","market-modelo",/huayro/],
  ["¿Qué lleva el patachi?","word-patachi",/trigo/],
  ["¿Dónde compro insumos para el patachi?", "market-tambo",/Antonio Lobato/],
  ["¿Qué feria hay el jueves?", "market-jueves",/Sapallanga/],
  ["¿Qué día hay feria en Jauja?", "market-feriaj",/domingo.*miércoles/],
  ["Ferias el sábado", "market-sabado",/Chupaca/],
  ["¿Dónde encuentro queso de Concepción?","market-rosa",/leche/],
  ["¿Dónde veo la Tunantada de Jauja?", "festival-yauyos",/Yauyos.*20 de enero/],
  ["Semana Santa en Tarma", "festival-tarma",/Viernes Santo/],
  ["¿Qué significa yapa?", "word-yapa",/extra/],
  ["¿Cómo se dice muchacho en quechua huanca?", "word-walash",/Walash/],
  ["¿Qué significa wamla?", "word-wamla",/muchacha/],
  ["¿Cuándo se celebra la huaconada?", "festival-huacon",/1 al 3 de enero/],
  ["¿Qué es el cortamonte?","word-corta",/árbol/],
  ["¿Cuándo es el cortamonte en Jauja?","festival-cortamonte",/Febrero/],
  ["Fiestas en La Merced","festival-merced",/24 de septiembre/],
  ["¿Qué mercado vende fruta en La Merced?", "market-frutas", /Amazonas/],
  ["¿Dónde encuentro café en La Merced?", "market-ovalo", /café/],
  ["Plaza de San Jeronimo de Tunan", "town-sje", /Plaza de Armas/],
  ["What does yapa mean?", "word-yapa",/little extra/,true],
  ["Thursday fairs", "market-jueves", /Thursday/,true],
  ["Holy Week in Tarma","festival-tarma",/Good Friday/,true],
  ["Where can I buy fruit in La Merced?", "market-frutas",/green and ripe plantains/,true]
];
for (const [q,id,pattern,en] of probes) test("Hospes · "+q,()=>{
  const answer=askRegion(q,en);
  assert.equal(entriesFor(answer.guide)[0]?.id,id);
  assert.match(answer.message,pattern);
});
test("Días y meses, con hora peruana al pasar la medianoche UTC",()=>{
  const time=new Date("2026-12-17T03:05:00Z");
  assert.equal(askRegion("¿Qué ferias hay hoy?",false,time).guide.day,3);
  assert.equal(askRegion("¿Qué ferias hay mañana?",false,time).guide.day,4);
  assert.equal(askRegion("fiestas en setiembre").guide.month,9);
  assert.equal(askRegion("¿Hay ferias los domingos?").guide.day,0);
  assert.equal(askRegion("Fiestas de octubre").guide.month,10);
  assert.deepEqual(entriesFor(askRegion("Virgen de Cocharcas").guide).map(r=>r.town),["orc","sap"]);
  for(let day=0;day<7;day++)assert(entriesFor({kind:"market",day}).length);
  for(let month=1;month<=12;month++)assert(entriesFor({kind:"festival",month}).length);
});
test("No presupone una sede, apertura, distancia o plaza de otra ciudad",()=>{
  assert.match(askRegion("¿Abre hoy el Mercado Modelo de Tarma?").message,/No tengo horarios/);
  assert.match(askRegion("¿Qué mercado está más cerca de mí?").message,/No he calculado/);
  assert.match(askRegion("Mercados de Cusco").message,/no tengo/i);
  assert.match(askRegion("¿Qué fiesta hay hoy en Jauja?",false,new Date("2026-12-16T15:00:00Z")).message,/No tengo/);
  assert(!entriesFor(askRegion("mercados del valle del Mantaro").guide).some(r=>["mer","tar","nah"].includes(r.town)));
  assert(!entriesFor(askRegion("Mercados de Huancayo").guide).some(r=>r.town!=="hyo"));
});
test("Las preguntas de riesgo, horarios o funciones de la app conservan su motor",()=>{
  for(const q of ["¿Dónde está mi amiga en la feria?","Iniciar misión de Hualhuas", "Reserva en un mercado de Jauja",
    "GPS Huancayo", "Quiero comer y ver arte con lluvia", "Misión al Huaytapallana","Ruta del lechón en martes"])assert.equal(askRegion(q),null,q);
});
test("Los mercados y las ferias juntos conservan las opciones permanentes",()=>{
  const list=q=>entriesFor(askRegion(q).guide).map(r=>r.id);
  assert.deepEqual(list("Mercados y ferias de La Merced"),["market-frutas","market-ovalo"]);
  assert(list("Mercado de abastos de Huancayo").includes("market-modelo"));
  assert(!list("Feria del jueves en el valle").includes("market-feriat"));
  assert.match(askRegion("¿Qué mercados son accesibles en Huancayo?").message,/comprobar los accesos/);
  assert.match(askRegion("¿Dónde compro papa en La Merced?").message,/No tengo registrado/);
});
test("Hualhuas muestra los días en conflicto sin confirmar ninguno",()=>{
  for(const q of ["Feria en Hualhuas","Ferias el martes","Ferias el miércoles en Hualhuas"]) {
    const a=askRegion(q);
    assert.match(a.message,/Martes o miércoles · por confirmar/);
    assert(entriesFor(a.guide).some(r=>r.id==="market-feriah"));
  }
});

test("Quien busca artesanía llega a la Feria Dominical y no a un mercado de abastos",()=>{
  for (const [q,en] of [["¿Dónde compro artesanía en Cochas?",false],["Where can I buy crafts in Huancayo?",true],["quiero souvenirs",false]]) {
    const r=askRegion(q,en);
    assert.deepEqual(r?.guide.ids,["market-domingo"],q);
  }
});
