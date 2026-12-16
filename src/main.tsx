import React from "react";
import ReactDOM from "react-dom/client";
import {
  BrowserRouter,
} from "react-router-dom";
import {
  Analytics,
} from "@vercel/analytics/react";

import App from "./App";
import { JourneyProvider } from "./context/JourneyContext";
import { WeatherProvider } from "./context/WeatherContext";

import "./i18n";
import "./index.css";

if(import.meta.env.MODE==="piloto") {
  void import("./pilot.css");
  try {
    if(localStorage.getItem("iguide.apariencia")==="light") document.documentElement.dataset.guide="light";
  } catch { /* Preferencia opcional. */ }
}

ReactDOM.createRoot(
  document.getElementById("root")!
).render(
  <React.StrictMode>
    <BrowserRouter>
      <WeatherProvider>
        <JourneyProvider>
          <App />
          {import.meta.env.VITE_ANALYTICS_ENABLED === "true" && import.meta.env.MODE !== "piloto" && <Analytics />}
        </JourneyProvider>
      </WeatherProvider>
    </BrowserRouter>
  </React.StrictMode>
);
