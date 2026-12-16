import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import {execFileSync} from "node:child_process";

function revision(){
  try{return execFileSync("git",["rev-parse","--short=8","HEAD"],{encoding:"utf8",stdio:["ignore","pipe","ignore"]}).trim()}
  catch{return "local"}
}
export default defineConfig({
  plugins:[react()],
  define:{ "import.meta.env.VITE_PILOT_REVISION": JSON.stringify(revision()) },
  server:{
    host:"127.0.0.1",
    port:5173,
    proxy:{"/api":"http://127.0.0.1:4178"},
    allowedHosts:[".ngrok-free.app",".ngrok-free.dev"],
  },
});
