/** Desde la raíz del frontend. Vite reconstruye en memoria, sin publicar nada. */
import {build} from 'vite';
import {gzipSync} from 'node:zlib';
const mode=process.argv[2]||'production';
const r=await build({mode,logLevel:'silent',build:{write:false}});
const list=(Array.isArray(r)?r:[r]).flatMap(x=>x.output).filter(f=>f.type==='chunk');
const files=Object.fromEntries(list.map(x=>[x.fileName,x]));
const entry=new Set();
function add(f){
 if(entry.has(f)||!files[f])return;
 entry.add(f);
 for(const v of files[f].imports)add(v);
}
for(const f of list.filter(x=>x.isEntry))add(f.fileName);
const size=chunks=>chunks.map(c=>gzipSync(Buffer.from(c.code),{level:6}).length).reduce((a,b)=>a+b,0);
const all=list.filter(c=>Object.keys(c.modules).some(m=>m.includes('/three/')));
console.log('JS gzip, bytes · entrada + importaciones estáticas',size(list.filter(c=>entry.has(c.fileName))),'• total',size(list));
for(const chunk of all)console.log('Incluye módulos de three',chunk.fileName,size([chunk]),'• en entrada estática',entry.has(chunk.fileName));
if (all.some(c=>entry.has(c.fileName))) throw new Error("Three se cargó al inicio");
if ((mode==="piloto") !== (all.length>0)) throw new Error("AR en compilación equivocada");
console.log('Módulos de prueba en '+mode+':',list.filter(c=>Object.keys(c.modules).some(m=>m.endsWith('/ExploreTogether.tsx')||m.endsWith('/Panel.tsx')||m.endsWith('/AskHospes.tsx'))).map(c=>c.name).join(", ")||"ninguno");
