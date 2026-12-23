import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import {execFileSync} from "node:child_process";

// MAIN 2.0: la versión web del piloto es también la versión principal (decisión del Fundador, 21 dic 2026).
const web = process.env.VITE_PILOT_WEB === "1";

function revision(){
  const sha = process.env.VERCEL_GIT_COMMIT_SHA;
  if (web && sha && /^[0-9a-f]{40}$/.test(sha)) return sha.slice(0, 8);
  try{return execFileSync("git",["rev-parse","--short=8","HEAD"],{encoding:"utf8",stdio:["ignore","pipe","ignore"]}).trim()}
  catch{return "local"}
}
export default defineConfig(({mode})=>{
  // Solo el número público elegido para el piloto. La vista web no hereda VITE_*.
  const env=mode==="piloto"?loadEnv(mode,process.cwd(),["IGUIDE_PILOT_WHATSAPP","IGUIDE_PILOT_EMAIL"]):{};
  const number=(env.IGUIDE_PILOT_WHATSAPP||"").trim().replace(/^\+/,"");
  if(number&&!/^[1-9]\d{7,14}$/.test(number))throw Error("Revisa IGUIDE_PILOT_WHATSAPP. Usa código de país y número sin espacios.");
  const email=(env.IGUIDE_PILOT_EMAIL||"").trim();
  if(email&&!/^[^@\s?&#]+@[^@\s?&#]+\.[a-z]{2,}$/i.test(email))throw Error("Revisa IGUIDE_PILOT_EMAIL. Escribe un solo correo, sin espacios.");
  return {
    plugins:[react()],
    // No heredar credenciales, servicios ni datos de contacto del proyecto.
    envPrefix: web ? [] : "VITE_",
    define: {
      "import.meta.env.PILOT_WHATSAPP": JSON.stringify(number),
      "import.meta.env.PILOT_EMAIL": JSON.stringify(email),
      "import.meta.env.VITE_PILOT_REVISION": JSON.stringify(revision()),
      "import.meta.env.VITE_PILOT_WEB": JSON.stringify(web ? "1" : "0"),
      // Solo el nombre del entorno de Vercel (production / preview): enciende el medidor de visitas en producción.
      "import.meta.env.VITE_VERCEL_ENV": JSON.stringify(process.env.VERCEL_ENV || ""),
    },
    server:{
      host:"127.0.0.1",
      port:5173,
      proxy:{"/api":"http://127.0.0.1:4178"},
      allowedHosts:[".ngrok-free.app",".ngrok-free.dev"],
    },
  };
});
