import { isRetiredPlace } from "./data/catalog";
import { currentSlug } from "./data/legacySlugs";
import { noteTrial } from "./engine/trial.ts";
import {
  useEffect,
  useState,
  lazy,
  Suspense,
} from "react";
import type { FieldPortrait } from "./components/guardians/GuardianPhoto";
import { useTranslation } from "react-i18next";

import {
  Link,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useParams,
} from "react-router-dom";

if(import.meta.env.MODE==="piloto")void import("./components/pilot/pilot.css");
const Studio = import.meta.env.MODE === "piloto" && import.meta.env.VITE_PILOT_WEB !== "1" ? lazy(()=>import("./pages/PilotStudio")) : null;
const WebFeedback = import.meta.env.MODE === "piloto" ? lazy(()=>import("./components/pilot/WebFeedback")) : null;
const PilotPanel = import.meta.env.MODE === "piloto" ? lazy(() => import("./components/pilot/Panel")) : null;
const Photo = import.meta.env.MODE === "piloto" ? lazy(() => import("./components/guardians/GuardianPhoto")) : null;
const FieldAR = import.meta.env.MODE === "piloto" ? lazy(() => import("./pages/ARPage")) : null;
const Missions = import.meta.env.MODE === "piloto" ? lazy(() => import("./pages/MissionsPage")) : null;
const Album = import.meta.env.MODE === "piloto" ? lazy(() => import("./pages/MemoryCardsPage")) : null;
const ExploreTogether = import.meta.env.MODE === "piloto" && import.meta.env.VITE_PILOT_WEB !== "1" ? lazy(() => import("./pages/ExploreTogether")) : null;
const Expedition = lazy(() => import("./pages/Expedition"));
const CultureStory = lazy(() => import("./pages/CultureStory"));
const StampRoute = lazy(() => import("./pages/StampRoute"));
const Explorer = lazy(() => import("./pages/Explorer"));
const ItineraryPage = lazy(() => import("./pages/ItineraryPage"));
const Hospes = lazy(() => import("./pages/Hospes"));
const MapPage = lazy(() => import("./pages/MapPage"));
const Favorites = lazy(() => import("./pages/Favorites"));
const Profile = lazy(() => import("./pages/Profile"));
const Friends = lazy(() => import("./pages/FriendsPage"));
const Guardians = lazy(() => import("./pages/Guardians"));
const ClientExample = import.meta.env.MODE === "piloto" && import.meta.env.VITE_VERCEL_ENV !== "production" ? lazy(() => import("./pages/ClientExample")) : null;
const TasteRoute = import.meta.env.MODE === "piloto" && import.meta.env.VITE_VERCEL_ENV !== "production" ? lazy(() => import("./pages/TasteRoute")) : null;
const RepRoute = import.meta.env.MODE === "piloto" && import.meta.env.VITE_VERCEL_ENV !== "production" ? lazy(() => import("./pages/RepRoute")) : null;
const NotFound = lazy(() => import("./pages/NotFound"));
const LocalPrivacy = import.meta.env.MODE === "piloto" ? lazy(() => import("./pages/LocalPrivacy")) : null;
const PrivacyNotice = lazy(() => import("./pages/PrivacyNotice"));
import {
  MainContainer,
} from "./pages/MainContainer";

const WalkingView = lazy(() => import("./components/journey/WalkingView").then(module => ({ default: module.WalkingView })));

import ActiveJourneyBubble from "./components/journey/ActiveJourneyBubble";

import {
  useJourney,
} from "./context/useJourney";
import { useLoadPublicPlaceCovers } from "./hooks/usePlaceCover";
import { privacyContact } from "./data/privacyContact";
const MerchantPhotos = import.meta.env.VITE_PILOT_WEB === "1" ? null : lazy(() => import("./pages/MerchantPhotos"));

/**
 * Coordina únicamente efectos de UI globales del Journey.
 *
 * JourneyContext conserva la lógica de dominio y persistencia.
 * App decide cuándo navegar a la pantalla de cierre y cuándo
 * mostrar la burbuja de misión activa.
 */
function JourneyUiCoordinator() {
  const {
    journey,
  } = useJourney();

  const navigate =
    useNavigate();

  const location =
    useLocation();

  useEffect(() => {
    if (
      journey.screen !== "completed" ||
      location.pathname === "/journey"
    ) {
      return;
    }

    navigate(
      "/journey",
      {
        replace: false,
      }
    );
  }, [
    journey.screen,
    location.pathname,
    navigate,
  ]);

  /*
   * La misión es global: la burbuja permanece visible al
   * navegar por la app, incluso si la última subpantalla del
   * Journey fue la cámara o la MemoryCard.
   *
   * El estado de la misión es la fuente de verdad. La pantalla
   * interna no debe apagar el indicador global cuando el usuario
   * vuelve con el botón Atrás del navegador.
   */
  const hasActiveJourney =
    journey.experience !== null &&
    (
      journey.state === "WALKING" ||
      journey.state === "CAMERA_OPEN" ||
      journey.state === "POINT_SAVED"
    );

  const isJourneyRoute =
    location.pathname === "/journey" ||
    location.pathname.startsWith("/journey/");

  const showGlobalBubble =
    hasActiveJourney &&
    !isJourneyRoute && location.pathname.replace(/\/$/,"") !== "/ar" &&
    // Las historias de los QR ocupan toda la pantalla.
    !location.pathname.startsWith("/q/") && !location.pathname.startsWith("/ruta/");

  return showGlobalBubble
    ? <ActiveJourneyBubble />
    : null;
}

function App() {
  useLoadPublicPlaceCovers();
  const { pathname } = useLocation();
  useEffect(()=>{
    if(import.meta.env.MODE!=="piloto")return;
    if(pathname==="/mapa")noteTrial("map");
    if(pathname==="/itinerario"||pathname.startsWith("/i/"))noteTrial("plan");
  },[pathname]);
  const { journey } = useJourney();
  const [portrait, setPortrait] = useState<FieldPortrait | null>(null);
  const inMission = Boolean(journey.experience && journey.startedAt && ["WALKING","CAMERA_OPEN","POINT_SAVED"].includes(journey.state));
  /*
   * La suscripción global vuelve a renderizar todas las rutas
   * cuando el usuario cambia entre español e inglés.
   */
  const { t } = useTranslation();

  return (
    <>
      <JourneyUiCoordinator />
      {/* La llegada puede cerrar AR mientras se está acomodando una foto ya tomada. */}
      {portrait && Photo && <Suspense fallback={null}>
        <Photo {...portrait} close={() => setPortrait(null)}/>
      </Suspense>}

      <Suspense fallback={<p role="status" style={{ padding: 24, color: "var(--c-text)" }}>{t("Cargando…")}</p>}>
      <Routes>
        {Studio && <Route path="/admin/piloto" element={<Studio/>}/>}
        {WebFeedback && <Route path="/comentarios" element={<WebFeedback/>}/>}
        {FieldAR && <Route path="/ar" element={inMission ? <FieldAR onPortrait={setPortrait}/> : <Navigate to="/" replace/>} />}
        {Missions && <Route path="/misiones" element={<Missions/>} />}
        {Album && <Route path="/memory-cards" element={<Album/>} />}
        {ExploreTogether && <Route path="/grupo" element={<ExploreTogether />} />}
        {import.meta.env.VITE_PILOT_WEB === "1" && <Route path="/grupo" element={<Navigate to="/" replace />} />}
        <Route path="/admin/locales" element={MerchantPhotos ? <MerchantPhotos /> : <Navigate to="/" replace />} />
        <Route path="/amigos" element={<Friends />} />
        <Route path="/guardianes" element={<Guardians />} />
        {TasteRoute && <Route path="/ruta-del-sabor" element={<TasteRoute />} />}
        {RepRoute && <Route path="/representante/:id?" element={<RepRoute />} />}
        {ClientExample && <Route path="/ejemplo-cliente" element={<ClientExample />} />}
        <Route path="/privacidad" element={LocalPrivacy ? <LocalPrivacy /> : privacyContact ? <PrivacyNotice /> : <NotFound />} />
        <Route
          path="/"
          element={<MainContainer />}
        />

        {/* QR con procedencia: /desde/lalos abre el inicio y la visita queda contada como «desde Lalo's». */}
        <Route
          path="/desde/:source"
          element={<MainContainer />}
        />

        <Route
          path="/journey"
          element={journey.screen === "idle" ? <Navigate replace to="/" /> : <WalkingView />}
        />

        <Route
          path="/expedition/:slug"
          element={<ExpeditionRoute />}
        />

        <Route
          path="/m/:slug"
          element={<ShortMissionLink />}
        />
        {/* Invitación de un amigo: abre la misma ficha y Analytics la cuenta aparte. */}
        <Route
          path="/invita/:slug"
          element={<ExpeditionRoute />}
        />

        <Route
          path="/q/:id"
          element={<CultureStory />}
        />

        <Route
          path="/ruta/:id"
          element={<StampRoute />}
        />

        <Route
          path="/perfil"
          element={<Profile />}
        />

        <Route
          path="/explorer"
          element={<Explorer />}
        />

        <Route
          path="/favoritos"
          element={<Favorites />}
        />

        <Route
          path="/itinerario"
          element={<ItineraryPage />}
        />

        {/* Enlace corto de un itinerario compartido. */}
        <Route path="/i/:code" element={<ItineraryPage />} />

        <Route
          path="/hospes"
          element={<Hospes />}
        />

        <Route
          path="/mapa"
          element={<MapPage />}
        />

        {/* Compatibilidad con enlaces antiguos. */}
        <Route
          path="/map"
          element={
            <Navigate
              to="/mapa"
              replace
            />
          }
        />

        <Route
          path="*"
          element={<NotFound />}
        />
      </Routes>
      </Suspense>
      {PilotPanel && pathname !== "/" && !pathname.startsWith("/desde/") && !/^\/(q|ruta)\//.test(pathname) && !/^\/(ar|comentarios|admin\/piloto|privacidad)\/?$/.test(pathname) &&
        <Suspense fallback={null}><PilotPanel key={pathname}/></Suspense>}
      {(LocalPrivacy || privacyContact) && !/^\/(privacidad|ar)\/?$/.test(pathname) && (!PilotPanel || pathname.startsWith("/admin/")) && (
        <footer className="privacy-footer">
          <Link to="/privacidad">{t("Aviso de privacidad")}</Link>
        </footer>
      )}
    </>
  );
}

export default App;

/** Los slugs antiguos redirigen al nuevo; el resto abre la ficha. */
function ExpeditionRoute() {
  const { slug } = useParams();
  const current = currentSlug(slug);
  if (isRetiredPlace(current)) return <Navigate replace to="/mapa" />;
  return current !== slug ? <Navigate replace to={`/expedition/${encodeURIComponent(current!)}`} /> : <Expedition />;
}

/** Enlace corto compartido: /m/<slug> abre la misión. */
function ShortMissionLink() {
  const { slug } = useParams();
  return <Navigate replace to={slug ? `/expedition/${encodeURIComponent(slug)}` : "/"} />;
}
