import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import {execFileSync} from "node:child_process";

// En la vista previa solo se publican los recursos estáticos del piloto.
const web = process.env.VITE_PILOT_WEB === "1";
if (web && process.env.VERCEL_ENV === "production") {
  throw new Error("El piloto web solo se puede desplegar en Preview.");
}

function revision(){
  const sha = process.env.VERCEL_GIT_COMMIT_SHA;
  if (web && sha && /^[0-9a-f]{40}$/.test(sha)) return sha.slice(0, 8);
  try{return execFileSync("git",["rev-parse","--short=8","HEAD"],{encoding:"utf8",stdio:["ignore","pipe","ignore"]}).trim()}
  catch{return "local"}
}
export default defineConfig({
  plugins:[react()],
  // No heredar credenciales, servicios ni datos de contacto del proyecto.
  envPrefix: web ? [] : "VITE_",
  define: {
    "import.meta.env.VITE_PILOT_REVISION": JSON.stringify(revision()),
    "import.meta.env.VITE_PILOT_WEB": JSON.stringify(web ? "1" : "0"),
  },
  server:{
    host:"127.0.0.1",
    port:5173,
    proxy:{"/api":"http://127.0.0.1:4178"},
    allowedHosts:[".ngrok-free.app",".ngrok-free.dev"],
  },
});
