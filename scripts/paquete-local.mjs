// Ejecutar con Node 24 desde la raíz del repositorio, después de build:pilot.
import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
import {mkdir,readFile,readdir,writeFile} from "node:fs/promises";
import {dirname,join,relative,resolve,sep} from "node:path";
import assert from "node:assert/strict";

const revision=execFileSync("git",["rev-parse","--short=8","HEAD"],{encoding:"utf8"}).trim();
const dest=process.argv[2];
if (!dest) throw new Error("Indica una carpeta nueva como destino.");
const visitor=process.argv.includes("--visitante");
if(visitor)await import("./check-web.mjs");
const entries=new Map();
for (const file of await readdir("dist-piloto",{recursive:true,withFileTypes:true})) {
  if(!file.isFile())continue;
  const path=join(file.parentPath,file.name);
  entries.set(relative(".",path).split(sep).join("/"),await readFile(path));
}
for(const path of visitor?["server/visitante.mjs"]:["server/local.mjs","server/inbox.mjs","server/survey.mjs","server/groups.mjs","server/hospes.mjs","server/privacy.mjs","scripts/check-package.mjs"]){
  entries.set(path,await readFile(path));
}
assert([...entries].some(([name,data])=>name.endsWith(".js")&&data.includes(revision)),"Vuelve a compilar el piloto desde este commit");
if(!visitor)assert([...entries.keys()].some(name=>name.includes("PilotStudio-")),"Vuelve a compilar el piloto local");
for(const [name,path] of visitor?[["ABRIR.cmd","ABRIR.cmd"],["LEEME.txt","docs/PILOTO_VISITANTE.txt"]]:[["INICIAR.cmd","INICIAR.cmd"],["LEEME.txt","docs/PILOTO_LOCAL.txt"]]){
  const text=(await readFile(path,"utf8")).replaceAll("{REVISION}",revision).replace(/\r?\n/g,"\r\n");
  entries.set(name,Buffer.from((name==="LEEME.txt"?"\uFEFF":"")+text));
}
await mkdir(resolve(dest));
let sums="";
for(const name of [...entries.keys()].sort()){
  const data=entries.get(name);
  await mkdir(dirname(resolve(dest,name)),{recursive:true});
  await writeFile(resolve(dest,name),data,{flag:"wx"});
  sums+=createHash("sha256").update(data).digest("hex")+"  "+name+"\n";
}
await writeFile(join(dest,"SHA256SUMS"),sums,{flag:"wx"});
console.log(revision,entries.size,"archivos y un manifiesto SHA-256");
