import test from "node:test";
import assert from "node:assert/strict";
import {reportText,parseReportText,screenKey,whatsappReport} from "../src/components/pilot/reportScreen.ts";
import {cleanReport} from "../server/inbox.mjs";

const item={id:crypto.randomUUID(),kind:"dato",version:"2.0-abc87213",screen:"expedition",language:"es",place:"CAF-0103",message:"La dirección cambió.\nRevisen el mapa."};
test("El texto preparado en un celular identifica una ficha y admite pegarlo una sola vez, en ambos idiomas",async()=>{
  for(const language of ["es","en"]){
    const summary=reportText({...item,language},"Imaginarte");
    const imported=await parseReportText(summary);
    assert.equal(imported.id.slice(0,8),item.id.slice(0,8));
    assert.deepEqual({...cleanReport(imported),id:item.id},{...item,language});
    assert.equal((await parseReportText(summary.replaceAll("\n","\r\n"))).id,imported.id);
    assert.notEqual((await parseReportText(reportText({...item,language,id:crypto.randomUUID()}))).id,imported.id);
  }
});
test("Los informes previos siguen siendo legibles sin confiar en encabezados o destinos arbitrarios",async()=>{
  const legacy="I.GUIDE 2.0-e1e6488a · Hospes · ES\nTengo una idea\nMás horarios";
  assert.equal((await parseReportText(legacy.replace("I.GUIDE","I·GUIDE"))).screen,"hospes");
  const checked=cleanReport(await parseReportText(legacy));
  assert.equal(checked.screen,"hospes");assert.equal(checked.kind,"idea");
  for(const value of ["Copia incompleta",legacy.replace("Hospes","__proto__"),legacy.replace("idea","idea · ../../privado"),legacy.replace("ES","FR")])
    await assert.rejects(()=>parseReportText(value));
  assert.equal(cleanReport(await parseReportText(legacy+" 999 888 777")),null);
  assert.equal(screenKey("admin/piloto"),"otra");
});

test("WhatsApp conserva un solo informe bilingüe sin agregar al enlace otros datos de la sesión",async()=>{
  const number="15550100100";
  for(const language of ["es","en"]){
    const body={...item,language,message:"Café & pan + té 😃\n¿Qué pasó? #1",gps:"oculto",cookie:"privado"};
    const url=new URL(whatsappReport(number,body,"Café"));
    assert.equal(url.origin,"https://wa.me");assert.equal(url.pathname,"/"+number);
    assert.deepEqual([...url.searchParams.keys()],["text"]);assert.equal(url.hash,"");
    const text=url.searchParams.get("text");
    assert.equal(text,reportText(body,"Café"));
    assert.equal((await parseReportText(text)).message,body.message);
    assert(!text.includes("oculto")&&!text.includes("privado"));
  }
  for(const bad of ["","//example.invalid","123?text=abc","55555555#","012345678"])assert.equal(whatsappReport(bad,item),null);
});

test("El correo de sugerencias lleva un asunto buscable y el informe completo",async()=>{
  const {mailReport,reportSubject,validEmail}=await import("../src/components/pilot/reportScreen.ts");
  const item={id:"0b1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c4d",version:"2.0-ab4a5871",language:"es",kind:"error",screen:"ar",place:"EXP-0001",message:"La foto salió oscura"};
  assert.equal(reportSubject(item),"I·GUIDE · Algo falló · #IG-0B1C2D3E");
  assert.equal(reportSubject({...item,language:"en"}),"I·GUIDE · Something broke · #IG-0B1C2D3E");
  const url=new URL(mailReport("sugerencias@example.com",item,"Torre Torre"));
  assert.equal(url.protocol,"mailto:");
  assert.equal(url.pathname,"sugerencias@example.com");
  assert.equal(url.searchParams.get("subject"),"I·GUIDE · Algo falló · #IG-0B1C2D3E");
  assert.equal(url.searchParams.get("body"),reportText(item,"Torre Torre"));
  for(const bad of ["","a@b","a b@c.com","a@b.com?cc=x@y.com","a@b.com#x"]){assert.equal(validEmail(bad),false);assert.equal(mailReport(bad,item),null);}
});
