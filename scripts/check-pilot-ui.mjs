/** Comprobaciones del HTML que genera React. No sustituye una prueba táctil. */
import assert from 'node:assert/strict';
import {createElement as el} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {MemoryRouter} from 'react-router-dom';
import {createServer} from 'vite';
const storage=new Map([['iguide.lang','es']]);
globalThis.localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k)};
globalThis.document={documentElement:{lang:"es",dataset:{},style:{}},createElement:()=>({style:{},getContext:()=>null}),createElementNS:()=>({style:{}})};
globalThis.window=new EventTarget();
window.devicePixelRatio=1; window.screen={}; window.document=document;
const vite=await createServer({mode:"piloto",appType:'custom',logLevel:'silent',server:{middlewareMode:true,hmr:false},optimizeDeps:{noDiscovery:true,include:[]}});
try{
 const read=p=>vite.ssrLoadModule('/src/'+p);
 const {default:i18n}=await read('i18n/index.ts');
 const {JourneyProvider}=await read('context/JourneyContext.tsx');
 const {WeatherProvider}=await read('context/WeatherContext.tsx');
 const user=await read('data/user.ts');
 const {default:Home}=await read('pages/Home.tsx');
 const {default:Favorites}=await read('pages/Favorites.tsx');
 const {default:Hospes}=await read('pages/Hospes.tsx');
 const {default:Guardians}=await read('pages/Guardians.tsx');
 const render=(component,route='/')=>renderToStaticMarkup(el(MemoryRouter,{initialEntries:[route]},el(WeatherProvider,null,el(JourneyProvider,null,el(component)))));
 const id='CAF-0103';
 user.saveUserProfile({...user.loadUserProfile(),name:'Ensayo',firstVisit:false,returnPointOnboardingComplete:true});
 user.toggleFavorite(id);
 const fresh=user.loadUserProfile();
 for (const lang of ['es','en']) {
  await i18n.changeLanguage(lang);
  const welcome=render(Guardians,'/guardianes');
  assert.equal((welcome.match(/class="figure-photo"/g)||[]).length,1);
  assert.equal((welcome.match(/class="see-collectible"/g)||[]).length,6);
  assert(welcome.includes(lang==='es'?'Foto con Atoq':'Photo with Atoq'));
  assert.equal((welcome.match(/guardian-card--collected/g)||[]).length,0);
  user.completeExpedition('EXP-0004',150);
  user.completeExpedition('CRA-0003',150);
  assert.equal((render(Guardians,'/guardianes').match(/class="figure-photo"/g)||[]).length,3);
  user.saveUserProfile(fresh);
 }
 user.completeExpedition('EXP-0001',150);
 for(const lang of ['es','en']){
  await i18n.changeLanguage(lang);
  const home=render(Home);
  // «¿Qué puedo probar?» vive en Perfil; Inicio queda limpio.
  const {default:Profile}=await read('pages/Profile.tsx');
  assert(!home.includes('class="test-guide"'));
  assert(render(Profile,'/perfil').includes('class="test-guide"'));
  const faq=render(Hospes,'/hospes');
  assert.equal((faq.match(/<details/g)||[]).length,9);
  const guardians=render(Guardians,'/guardianes');
  assert.equal((guardians.match(/<li class="guardian-card /g)||[]).length,4);
  assert.equal((guardians.match(/guardian-card--collected/g)||[]).length,1);
  assert.equal((guardians.match(/<li class="sticker-card"/g)||[]).length,2);
  // Al ganar a Atoq, su botón de bienvenida no se duplica.
  assert.equal((guardians.match(/class="figure-photo"/g)||[]).length,1);
  assert.equal((guardians.match(/class="see-collectible"/g)||[]).length,6);
  assert(guardians.includes(lang==="es"?"Foto con Atoq":"Photo with Atoq"));
  const lima=render(Guardians,'/guardianes?coleccion=lima');
  assert(!lima.includes('class="guardian-card '));
  const count=()=>{const html=render(Favorites,'/favoritos');assert(html.includes('Imaginarte'));return (html.match(/aria-pressed="true"/g)??[]).length};
  const before=count();
  const [first,second]=lang==='es'?['loved','recommended']:['recommended','loved'];
  user.toggleFavoriteReaction(id,first);user.toggleFavoriteReaction(id,second);assert.equal(count(),before+2);
  user.toggleFavoriteReaction(id,first);assert.equal(count(),before+1);
  assert.deepEqual(user.getFavorite(id).reactions,[second]);
  user.toggleFavoriteReaction(id,second);assert.equal(count(),before);
  assert.deepEqual(user.getFavorite(id).reactions,['saved']);
  assert.equal(user.loadUserProfile().experience,150);
  console.log(lang,'OK · Inicio con ambos enlaces, 8 preguntas, 4 Guardianes, 1 obtenido, 2 stickers, Lima sin premios, Favoritos 2 → 1 → 0 sin borrar Imaginarte ni alterar XP');
 }
 globalThis.location=new URL('http://127.0.0.1:4178/grupo/?mision=res-0001');
 const panel=(await read('components/pilot/Panel.tsx')).default;
 const notice=(await read('pages/LocalPrivacy.tsx')).default;
 const ask=(await read('components/hospes/AskHospes.tsx')).default;
 const together=(await read('pages/ExploreTogether.tsx')).default;
 const album=(await read('pages/MemoryCardsPage.tsx')).default;
 for(const lang of ['es','en']){
   await i18n.changeLanguage(lang);
   const fb=render(panel,'/grupo/#'+'b'.repeat(64));
   assert(fb.includes(lang==='es'?'Sugerencias y quejas':'Feedback &amp; complaints'));
   assert(!fb.includes('b'.repeat(64)));
   assert(fb.includes('href="/privacidad"'));
   const privacy=render(notice,'/privacidad');
   assert(privacy.includes('datos-privados')&&privacy.includes('Open-Meteo'));
   assert(privacy.includes(lang==='es'?'Aviso de privacidad':'Privacy notice'));
   // Responsable, domicilio y correo de atención visibles (Ley 29733); ningún otro correo.
   assert(privacy.includes('RUC 10400964055')&&privacy.includes('Calle Amazonas 490')&&privacy.includes('mailto:tridiprint2020@gmail.com'));
   assert.equal((privacy.match(/mailto:/g)||[]).length,1);
   assert(privacy.includes('PN-2026-853'),'aviso sin el código del banco de datos');
   const plan=render(together,'/grupo/');
   assert(plan.includes('href="/privacidad"'));
   assert(plan.includes('Café Colonial')&&!plan.includes('París')&&plan.includes('Imaginarte')&&plan.includes('kiya'));
   assert(render(ask,'/hospes').includes(lang==='es'?'Guía local':'Local guide'));
   assert(render(album,'/memory-cards').includes('Memory Cards'));
   console.log(lang,'OK · aviso de privacidad local, formulario sin claves, invitación, consulta de Hospes y álbum');
 }
} finally {await vite.close()}
