import React from "react";
import ReactDOM from "react-dom/client";
import {
  BrowserRouter,
} from "react-router-dom";

import App from "./App";

import "./i18n";
import "./index.css";

const placeStatus = document.querySelector<HTMLElement>("[data-place-status]");
let canStart = true;
if (placeStatus) {
  try { window.localStorage.getItem("iguide_user_profile"); }
  catch {
    canStart = false;
    placeStatus.textContent = "Para abrir los controles del piloto, permite el almacenamiento del sitio en tu navegador.";
  }
}

if (canStart) ReactDOM.createRoot(
  document.getElementById("root")!
).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>
);
