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

import { i18nReady } from "./i18n";
import "./index.css";

import "./styles/skin.css";
import { rememberArFieldDebug } from "./engine/arDebugFlag";

rememberArFieldDebug(window.location.search);
import { initSkin } from "./styles/skin";

initSkin();

// En inglés se espera al diccionario para no mostrar un instante en español.
void i18nReady.catch(() => undefined).then(() => ReactDOM.createRoot(
  document.getElementById("root")!
).render(
  <React.StrictMode>
    <BrowserRouter>
      <WeatherProvider>
        <JourneyProvider>
          <App />
          {/* Lo que va después de «#» (nombre en el QR de amigos) no se mide nunca. */}
          {/* Producción se compila en modo piloto: el medidor depende del entorno de Vercel, no del modo. */}
          {(import.meta.env.VITE_ANALYTICS_ENABLED === "true" || import.meta.env.VITE_VERCEL_ENV === "production") && <Analytics beforeSend={event => ({ ...event, url: event.url.split("#")[0] })} />}
        </JourneyProvider>
      </WeatherProvider>
    </BrowserRouter>
  </React.StrictMode>
));
