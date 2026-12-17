import {test} from "node:test";
import assert from "node:assert/strict";
import {applyDraft,assertPhotoRoom,otherPhotoDrafts,parseSpot,readDraft,saveDraft,validateDraft} from "../src/engine/pilotDraft.ts";
import {arrivalRadius,getMissionArrivalPoint} from "../src/engine/missionArrival.ts";
import {reportScreen} from "../src/components/pilot/reportScreen.ts";
import {getLocalityProgress} from "../src/engine/localityIndexEngine.ts";

test("El nivel final sirve en todas las ciudades y conserva el umbral de XP",()=>{
  assert.equal(getLocalityProgress({experience:2099}).currentTier.id,"neighbor");
  const progress=getLocalityProgress({experience:2100});
  assert.equal(progress.currentTier.id,"honorary");
  assert.equal(progress.currentTier.label,"Local de corazón");
  assert.equal(progress.remainingXp,0);
});

test("Las sugerencias solo incluyen el nombre de una pantalla conocida",()=>{
  assert.equal(reportScreen("expedition",false),"Ficha del lugar");
  assert.equal(reportScreen("perfil",true),"Profile");
  for(const value of ["__proto__","/grupo/#secreto","constructor","?user=abc"])assert.equal(reportScreen(value,false),"Otra pantalla");
});

test("El selector admite coma decimal y rechaza coordenadas vacías o imposibles",()=>{
  assert.deepEqual(parseSpot(" -12,055 "," -75.19 "),{latitude:-12.055,longitude:-75.19});
  for(const [lat,lng] of [["","0"],[" ", "1"],["-90.02","10"],["0","181"],["12","3e3"],["0","NaN"]])
    assert.equal(parseSpot(lat,lng),null);
  assert.throws(()=>validateDraft({pin:{latitude:21,longitude:-181}}));
});

test("Una posición de prueba mueve el mapa y el destino sin alterar radio, políticas ni original",()=>{
  const original={experienceId:"EXP-0004",latitude:-12,longitude:-75,arrivalLatitude:-12.11,arrivalLongitude:-75.22,
    certificationRadiusMeters:80,advancePlanning:{departureUntil:"06:30"}};
  const pin={latitude:-12.049,longitude:-75.198};
  const draft=validateDraft({pin,certificationRadiusMeters:900,experienceId:"otro",advancePlanning:null,isActive:true});
  const changed=applyDraft(Object.freeze(original),draft);
  assert.deepEqual(getMissionArrivalPoint(changed),pin);
  assert.equal(changed.latitude,pin.latitude);
  assert.equal(changed.longitude,pin.longitude);
  assert.equal(arrivalRadius(changed),80);
  assert.equal(changed.advancePlanning,original.advancePlanning);
  assert.equal(changed.experienceId,original.experienceId);
  assert.equal(original.latitude,-12);
});

test("Un borrador descarta enlaces como fotos, condiciones vacías y campos no admitidos",()=>{
  for (const photo of ["https://example.invalid/a.jpg","data:image/svg+xml;base64,YQ==","x".repeat(690000)])
    assert.throws(()=>validateDraft({photo}));
  assert.throws(()=>validateDraft({promotion:{gift:"regalo",condition:" "}}));
  assert.deepEqual(validateDraft({address:" Jr. Loreto ",id:"otro",rating:5}),{address:"Jr. Loreto"});
  assert.equal(readDraft("RES-0003"),undefined);
  assert.throws(()=>saveDraft("RES-0003",null));
});

test("Los borradores con foto tienen tope para no llenar el espacio de misiones y recuerdos",()=>{
  const photo="data:image/jpeg;base64,YQ==";
  const fake=entries=>({length:entries.length,key:i=>entries[i]?.[0]??null,getItem:n=>entries.find(e=>e[0]===n)?.[1]??null});
  const withPhoto=id=>["iguide.draft."+id,JSON.stringify({photo})];
  const two=fake([withPhoto("A"),withPhoto("B"),["iguide.draft.C",JSON.stringify({address:"Jr. Ica"})],["otra.clave",photo]]);
  assert.deepEqual(otherPhotoDrafts("C",two),["A","B"]);
  assert.throws(()=>assertPhotoRoom("C",{photo},two),/2 lugares/);
  assert.doesNotThrow(()=>assertPhotoRoom("A",{photo},two));
  assert.doesNotThrow(()=>assertPhotoRoom("C",{address:"Jr. Ica"},two));
  assert.doesNotThrow(()=>assertPhotoRoom("C",null,two));
  assert.doesNotThrow(()=>assertPhotoRoom("C",{photo},fake([withPhoto("A")])));
});

test("Se corrigen textos y horas de un local conservando sus turnos, días y restricciones",()=>{
  const source={title:"Original",type:"cafe",description:"Texto",slug:"cafe",weeklySchedule:{days:[1,2],opensAt:"08:00",closesAt:"16:00",
    closedOnHolidays:true,additionalPeriods:[{days:[5],opensAt:"09:00",closesAt:"18:00"}]}};
  const draft=validateDraft({title:" Nuevo ",description:" Nuevo texto ",slug:"otro",
    hours:[{opensAt:"07:45",closesAt:"16:15",days:[0],closedOnHolidays:false},{opensAt:"08:30",closesAt:"17:30"}]});
  const copy=applyDraft(source,draft);
  assert.equal(copy.title,"Nuevo");assert.equal(copy.description,"Nuevo texto");assert.equal(copy.slug,"cafe");
  assert.deepEqual(copy.weeklySchedule,{days:[1,2],opensAt:"07:45",closesAt:"16:15",closedOnHolidays:true,
    additionalPeriods:[{days:[5],opensAt:"08:30",closesAt:"17:30"}]});
  assert.equal(source.weeklySchedule.additionalPeriods[0].opensAt,"09:00");
  const local={type:"restaurant",openingHours:"09:00-21:00"};
  assert.equal(applyDraft(local,validateDraft({hours:[{opensAt:"10:00",closesAt:"00:00"}]})).openingHours,"10:00-00:00");
  assert.equal(applyDraft(local,draft).openingHours,local.openingHours);
  assert.equal(applyDraft({...local,type:"expedition"},draft).openingHours,local.openingHours);
});
test("El editor filtra textos vacíos, horas imposibles e intentos de cambiar políticas",()=>{
  for(const data of [{title:" "},{title:"a".repeat(101)},{description:" "},{description:"a".repeat(601)},
    {hours:[]},{hours:[{opensAt:"25:90",closesAt:"18:00"}]},{hours:[{opensAt:"11:00",closesAt:"11:00"}]}])assert.throws(()=>validateDraft(data));
  assert.deepEqual(validateDraft({slug:"otro",operationalVerification:{},weeklySchedule:{},type:"bar",title:"  Local  "}),{title:"Local"});
});
