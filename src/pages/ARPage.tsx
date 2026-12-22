import { noteTrial } from "../engine/trial.ts";
import { loadBrand } from "../components/sharing/brandWatermark";
import { canPose } from "../engine/photoAccess";
import { useCollectibleCollection } from "../hooks/useCollectibleCollection";
import FeedbackButton from "../components/pilot/FeedbackButton";
import type { FieldPortrait } from "../components/guardians/GuardianPhoto";
import { figureForMission, nearbyFigure } from "../engine/arCollection";
import { getMissionArrivalPoint } from "../engine/missionArrival";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  ArrowLeft,
  Camera,
  Footprints,
  Info,
  LocateFixed,
  ShieldCheck,
} from "lucide-react";

import {
  Link,
  useNavigate,
  useSearchParams,
  useLocation,
} from "react-router-dom";

import {
  ArMissionDirectionGuide,
} from "../components/ar/ArMissionDirectionGuide";

import {
  ArPinScene,
} from "../components/ar/ArPinScene";

import "../components/ar/ArPilot.css";
import { getArDeviceQuaternion } from "../engine/arPoseEngine";
import { getArParisGpsMode } from "../engine/arParisGpsQuality";
import { arFieldDebugEnabled } from "../engine/arDebugFlag";
import { AR_MAX_GPS_AGE_MS, AR_MAX_ORIENTATION_AGE_MS } from "../engine/arSensorEngine";
import { getArCompassGuide } from "../engine/arCompassGuide";
import { ArCompassGuide } from "../components/ar/ArCompassGuide";
import { formatArDistance, normalizeDegrees } from "../engine/arGeoEngine";
import { getWalkInstruction, getWalkStage, WALK_ARRIVAL_METERS } from "../engine/arWalkGuide";
import { ArWalkArrow } from "../components/ar/ArWalkArrow";
import { pickWalkStory, type WalkStory } from "../engine/walkStories";
import { getRecommendations } from "../engine/recommendationEngine";
import { loadUserProfile } from "../data/user";
import type { Experience } from "../types/experience";
import { ArLevelGuide } from "../components/ar/ArLevelGuide";
import { FacadeContribution } from "../components/ar/FacadeContribution";
import type { FacadeDraft } from "../components/ar/FacadeContribution";
import { describeFacade, readFacadeCrop } from "../engine/facadeCapture";
import { matchFacadeSignature } from "../engine/facadeVision";
import { canUseFacade, facadeConfigured, FACADE_PILOT_ID, FACADE_RANGE_METERS, getFacadeReferences } from "../engine/facadeService";
import { ArHorizonDiagnostics } from "../components/ar/ArHorizonDiagnostics";

import type {
  ArPinSceneHandle,
} from "../components/ar/ArPinScene";

import {
  calculateArBearingDegrees,
  calculateArDistanceMeters,
  calculateArViewerWorldPosition,
  getArMissionPlacements,
  getSignedAngleDifference,
} from "../engine/arGeoEngine";

import {
  captureArCompositeBlob,
} from "../engine/arCaptureEngine";

import {
  deletePhoto,
  storePhotoBlob,
} from "../engine/mediaStorage";

import {
  sensoryFeedbackEngine,
} from "../engine/sensoryFeedbackEngine";

import {
  getMemoryCardDescriptor,
} from "../engine/experiencePresentation";

import type { PlaceMarkerState } from "../engine/placeMarkerVisualEngine";

import {
  useArSession,
} from "../hooks/useArSession";

import {
  useJourney,
} from "../context/useJourney";

import {
  tx,
} from "../i18n";

function isJourneyActive(
  state: string
): boolean {
  return (
    state === "WALKING" ||
    state === "CAMERA_OPEN" ||
    state === "POINT_SAVED"
  );
}

const MISSION_DIRECTION_THRESHOLD_DEGREES =
  24;

function ARPage({ onPortrait }: { onPortrait: (photo: FieldPortrait) => void }) {
  const location = useLocation();
  const [params] = useSearchParams();
  const fieldDiagnostics = params.get("arParisDebug") === "1" || params.get("arFieldDebug") === "1" || arFieldDebugEnabled();
  const horizonDiagnostics = params.get("arDebug") === "1";
  const navigate = useNavigate();

  const {
    journey,
    savePoint,
  } = useJourney();

  const [alignmentOpen, setAlignmentOpen] = useState(false);
  const [offerFacade, setOfferFacade] = useState(false);
  const [draft, setDraft] = useState<FacadeDraft | null>(null);
  const [checkingFacade, setCheckingFacade] = useState(false);
  const checkRef = useRef<AbortController | null>(null);
  const [alignmentDiagnostic, setAlignmentDiagnostic] = useState<string | null>(null);
  const [missionVisible, setMissionVisible] = useState(false);
  const [graphicsAvailable, setGraphicsAvailable] = useState(true);
  const activeMission = useMemo(() => {
    const place = journey.experience;
    return place && isJourneyActive(journey.state) ? { ...place, ...getMissionArrivalPoint(place) } : null;
  }, [journey.experience, journey.state]);
  const activeMissionId = activeMission?.experienceId ?? null;

  const fieldTarget = activeMission;
  const session = useArSession(horizonDiagnostics, false, fieldTarget);
  const {
    phase,
    coordinates,
    measuredCoordinates,
    referenceCoordinates,
    headingDegrees,
    referenceHeadingDegrees,
    headingIsAbsolute,
    viewQuaternion,
    calibrationRevision,
    cameraStream,
    measuredAccuracyMeters,
    errorMessage,
    recalibrate,
    start,
  } = session;

  // «Camina y te guío»: la caminata mide el desvío de la brújula; con certeza se corrige el faro.
  const correction = session.compassCorrection;
  const walkOffset = correction?.confident && !session.alignmentSource ? correction.offsetDegrees : 0;
  const correctedHeading = referenceHeadingDegrees === null ? null : normalizeDegrees(referenceHeadingDegrees + walkOffset);

  const videoRef =
    useRef<HTMLVideoElement | null>(null);

  const sceneRef =
    useRef<ArPinSceneHandle | null>(
      null
    );

  const [selectedExperienceId,
    setSelectedExperienceId] =
    useState<string | null>(null);

  const [calibrationMessage,
    setCalibrationMessage] =
    useState<string | null>(null);

  // Aviso previo (pedido del Fundador, 20 dic): imanes y metal desvían la brújula.
  // Sale al abrir la cámara, no tapa el faro y se va solo a los 8 s.
  const [magnetTipHidden, setMagnetTipHidden] = useState(false);

  const [captureMessage,
    setCaptureMessage] =
    useState<string | null>(null);

  const [isCapturing,
    setIsCapturing] =
    useState(false);

  const [isFlashing,
    setIsFlashing] =
    useState(false);

  const placements = useMemo(() => {
    if (!referenceCoordinates || correctedHeading === null) return [];
    const anchoredPlacements = getArMissionPlacements(activeMission, referenceCoordinates, correctedHeading);

    if (!measuredCoordinates) {
      return anchoredPlacements;
    }

    return anchoredPlacements.map(
      (placement) => ({
        ...placement,
        spatialDistanceMeters:
          placement.distanceMeters,
        distanceMeters: calculateArDistanceMeters(measuredCoordinates, placement.experience),
      })
    );
  },
    [
      activeMission,
      measuredCoordinates,
      referenceCoordinates,
      correctedHeading,
    ]
  );

  const viewerPosition = useMemo(
    () =>
      coordinates &&
      referenceCoordinates &&
      correctedHeading !== null
        ? calculateArViewerWorldPosition(
            referenceCoordinates,
            coordinates,
            correctedHeading
          )
        : { x: 0, z: 0 },
    [
      coordinates,
      referenceCoordinates,
      correctedHeading,
    ]
  );

  const activeMissionPlacement = placements[0] ?? null;

  const [clockMs, setClockMs] = useState(0);
  useEffect(() => {
    if (!cameraStream) return;
    const timer = window.setInterval(() => setClockMs(performance.now()), 250);
    return () => window.clearInterval(timer);
  }, [cameraStream]);

  useEffect(() => {
    if (!cameraStream || magnetTipHidden) return;
    const timer = window.setTimeout(() => setMagnetTipHidden(true), 8000);
    return () => window.clearTimeout(timer);
  }, [cameraStream, magnetTipHidden]);

  const now = Math.max(clockMs, session.gpsMeasuredAtMs ?? 0, session.orientationReceivedAtMs ?? 0);
  const fieldDistance = fieldTarget && measuredCoordinates
    ? calculateArDistanceMeters(measuredCoordinates, fieldTarget) : null;
  const gpsAge = session.gpsMeasuredAtMs === null ? Infinity : now - session.gpsMeasuredAtMs;
  const fieldGpsMode = fieldDistance !== null && gpsAge >= 0 && gpsAge <= AR_MAX_GPS_AGE_MS
    ? getArParisGpsMode(fieldDistance, measuredAccuracyMeters) : "map";
  // Comportamiento del hito de París (11 dic): con una lectura reciente el faro se dibuja siempre
  // y se queda en su sitio; si la señal es mala se avisa «dirección aproximada» en vez de esconderlo.
  const hasFreshFieldFix = fieldDistance !== null && gpsAge >= 0 && gpsAge <= AR_MAX_GPS_AGE_MS;
  const walkStage = !fieldTarget || fieldDistance === null || session.alignmentSource || fieldDistance <= WALK_ARRIVAL_METERS
    ? "beacon" : getWalkStage(fieldDistance, correction);
  const showBeacon = (!fieldTarget || hasFreshFieldFix) && walkStage === "beacon";
  const walkGuide = fieldTarget && hasFreshFieldFix && walkStage === "arrow" && measuredCoordinates && fieldDistance !== null
    ? { ...getWalkInstruction(session.walkCourseDegrees, measuredCoordinates, fieldTarget), distanceMeters: fieldDistance } : null;
  const beaconByWalk = !!fieldTarget && showBeacon && !!correction?.confident && !session.alignmentSource && !!fieldDistance && fieldDistance > WALK_ARRIVAL_METERS;
  const beaconApproximate = !!fieldTarget && hasFreshFieldFix && (fieldGpsMode !== "beacon" || beaconByWalk);
  const collectible = figureForMission(activeMissionId ?? undefined);
  const { guardians, stickers } = useCollectibleCollection("mantaro");
  const encounter = activeMissionId && showBeacon && graphicsAvailable && !session.orientationStale &&
    !alignmentOpen && !draft && fieldDistance !== null
      ? nearbyFigure(activeMissionId,fieldDistance,measuredAccuracyMeters) : undefined;
  const photoLocked = !!encounter && !canPose(encounter.id,
    [...guardians, ...stickers].some(item => item.id === encounter.id && item.collected));
  const scenePlacements = useMemo(() => showBeacon ? placements : [], [showBeacon, placements]);
  const compassGuide = showBeacon ? getArCompassGuide(activeMission, session, now, graphicsAvailable) : null;
  // Como en el hito de París (11 dic): la brújula guía también mientras el GPS converge.
  const useCompassGuide = !!compassGuide && (phase === "locating" || !graphicsAvailable || !missionVisible);

  const orientationAge = session.orientationReceivedAtMs === null ? Infinity : now - session.orientationReceivedAtMs;
  const approximateTurn = fieldGpsMode === "approximate" && fieldTarget && measuredCoordinates &&
    headingIsAbsolute && headingDegrees !== null && !session.orientationStale &&
    orientationAge >= 0 && orientationAge <= AR_MAX_ORIENTATION_AGE_MS
    ? getSignedAngleDifference(calculateArBearingDegrees(measuredCoordinates, fieldTarget), headingDegrees)
    : null;

  const showFieldDiagnostics = fieldDiagnostics && fieldTarget !== null;

  function getFieldDiagnostic(now: number) {
    const fix = measuredCoordinates ?? coordinates;
    const bearing = fix && activeMission ? calculateArBearingDegrees(fix, activeMission) : null;
    const anchorBearing = referenceCoordinates && activeMission
      ? calculateArBearingDegrees(referenceCoordinates, activeMission)
      : null;
    const difference = bearing !== null && headingDegrees !== null
      ? getSignedAngleDifference(bearing, headingDegrees)
      : null;
    const degrees = (value: number | null) => value === null ? "—" : value.toFixed(1) + "°";
    const accuracy = (value: number | null | undefined) =>
      value == null ? "—" : "±" + value.toFixed(1) + " m";
    const age = (timestamp: number | null) =>
      timestamp === null ? "—" : Math.max(0, now - timestamp).toFixed(0) + " ms";
    let sceneStatus = "Sin visibilidad informada por la escena";
    if (phase !== "ready") sceneStatus = "Sesión aún no lista";
    else if (!activeMissionPlacement) sceneStatus = "Sin destino proyectado desde el ancla";
    else if (!sceneQuaternion) sceneStatus = "Sin orientación para la escena";
    else if (!graphicsAvailable) sceneStatus = "Renderizado 3D no disponible";
    else if (missionVisible) sceneStatus = "Faro 3D visible";

    return [
      "Fase: " + phase + " · GPS estables: " + session.stableGpsSamples,
      "Rumbo estable: " + (session.stableHeadingReady ? "sí" : "no"),
      "GPS→destino: " + degrees(bearing) + " · diferencia: " + degrees(difference),
      "Rumbo recibido: " + degrees(headingDegrees) +
        " · " + (headingDegrees === null ? "sin rumbo" : headingIsAbsolute ? "absoluto" : "relativo"),
      "Edad orientación: " + age(session.orientationReceivedAtMs) +
        (session.orientationStale ? " (vencida)" : ""),
      "GPS: " + accuracy(measuredAccuracyMeters) + " · edad: " + age(session.gpsMeasuredAtMs),
      "Ancla: " + accuracy(referenceCoordinates?.accuracyMeters) +
        " · rumbo de referencia: " + degrees(referenceHeadingDegrees),
      "Ancla→destino: " + degrees(anchorBearing) + " · alineación: " + (session.alignmentSource ?? "automática"),
      "Escena: " + sceneStatus + " · missionVisible: " + missionVisible,
      "Guía: " + (useCompassGuide ? compassGuide?.direction : "inactiva") + " · calidad GPS: " + fieldGpsMode,
      "Caminata: " + degrees(session.walkCourseDegrees) + " · corrección: " +
        (correction ? degrees(correction.offsetDegrees) + " (" + correction.segments + " tramos, ±" + correction.spreadDegrees.toFixed(0) + "°" + (correction.confident ? ", segura)" : ")") : "—") +
        " · etapa: " + walkStage,
      "Brújula vs giroscopio: " + (!session.gyroAvailable ? "sin giroscopio (solo brújula)" : session.compassMismatchDegrees === null ? "coinciden" : degrees(session.compassMismatchDegrees) + " (desviada)"),
    ].join("\n");
  }

  const facadePilot = facadeConfigured && activeMissionId === FACADE_PILOT_ID;
  const withinFacadeRange = canUseFacade(activeMissionId, activeMissionPlacement?.distanceMeters, session);
  const latestFacade = useRef({ session, placement: activeMissionPlacement });
  useEffect(() => { latestFacade.current = { session, placement: activeMissionPlacement }; }, [session, activeMissionPlacement]);
  useEffect(() => () => { checkRef.current?.abort(); }, [activeMissionId, alignmentOpen]);
  async function recognizeFacade() {
    if (!activeMissionId || checkingFacade) return;
    checkRef.current?.abort();
    const controller = new AbortController();
    checkRef.current = controller; setCheckingFacade(true); setCalibrationMessage(null);
    try {
      const refs = await getFacadeReferences(activeMissionId, controller.signal);
      if (controller.signal.aborted) return;
      const { session: current, placement } = latestFacade.current;
      if (!videoRef.current || placement?.experience.experienceId !== activeMissionId ||
          !canUseFacade(activeMissionId, placement.distanceMeters, current)) {
        setCalibrationMessage(tx("Acércate a la entrada y espera una lectura GPS reciente.")); return;
      }
      if (!refs.length) { setCalibrationMessage(tx("Aún no hay fachadas aprobadas. Puedes alinear el faro a mano.")); return; }
      const signature = describeFacade(readFacadeCrop(videoRef.current));
      const matches = signature ? refs.map(ref => matchFacadeSignature(ref, signature)) : [];
      if (matches.includes("centered")) {
        const aligned = current.recalibrate(placement.experience);
        setCalibrationMessage(tx(aligned ? "Entrada reconocida. Faro alineado para esta visita." :
          "Entrada reconocida. El GPS o la brújula aún no permiten ajustar el rumbo."));
        if (aligned) setAlignmentOpen(false);
      } else {
        setCalibrationMessage(tx(matches.includes("off-center") ? "Se reconoce la fachada. Centra la entrada y prueba otra vez." :
          "Sin coincidencia suficiente. El faro sigue guiándote por GPS y brújula."));
      }
    } catch { if (!controller.signal.aborted) setCalibrationMessage(tx("No se pudo comparar la fachada. Puedes seguir con el faro.")); }
    finally { if (checkRef.current === controller) setCheckingFacade(false); }
  }

  const missionRelativeBearing =
    activeMissionPlacement &&
    coordinates &&
    headingDegrees !== null
      ? getSignedAngleDifference(
          calculateArBearingDegrees(
            coordinates,
            {
              latitude:
                activeMissionPlacement
                  .experience.latitude,
              longitude:
                activeMissionPlacement
                  .experience.longitude,
            }
          ),
          headingDegrees
        )
      : null;

  const missionTurnDirection =
    missionRelativeBearing !== null &&
    Math.abs(missionRelativeBearing) >
      MISSION_DIRECTION_THRESHOLD_DEGREES
      ? missionRelativeBearing < 0
        ? "left"
        : "right"
      : null;

  const markerStates = useMemo(
    () => new Map<string, PlaceMarkerState>(activeMissionId ? [[activeMissionId, "mission"]] : []),
    [activeMissionId]
  );

  const selectedPlacement = selectedExperienceId === activeMissionId ? activeMissionPlacement : null;

  useEffect(() => {
    const video = videoRef.current;

    if (!video || !cameraStream) {
      return;
    }

    video.srcObject = cameraStream;
    void video.play().catch(
      () => undefined
    );

    return () => {
      video.srcObject = null;
    };
  }, [cameraStream]);

  function handleRecalibrate(useFacade = false) {
    const landmark = useFacade && activeMissionPlacement ? activeMissionPlacement.experience : undefined;
    if (showFieldDiagnostics && landmark) {
      setAlignmentDiagnostic(getFieldDiagnostic(performance.now()));
    }
    const calibrated = recalibrate(landmark);
    if (calibrated) setAlignmentOpen(false);

    setCalibrationMessage(
      calibrated
        ? (landmark ? null : tx("Escena recentrada."))
        : tx(
            "Mantén el móvil quieto y espera lecturas recientes de brújula y GPS. Para alinear, sitúate fuera del margen de error GPS del destino."
          )
    );
  }

  useEffect(()=>{ void loadBrand(); },[]);
  useEffect(()=>{
    if (missionVisible && graphicsAvailable && showBeacon && activeMissionId) noteTrial("beacon");
  },[missionVisible, graphicsAvailable, showBeacon, activeMissionId]);
  // «La ciudad te habla»: mientras caminas, un lugar recomendado cercano a la vez.
  const storyCandidates = useMemo(() => activeMissionId
    ? getRecommendations({ profile: loadUserProfile() }).filter(place => place.type !== "hotel" && place.isActive !== false)
    : [], [activeMissionId]);
  const [story, setStory] = useState<(WalkStory<Experience> & { atMs: number }) | null>(null);
  const storyLog = useRef<{ shown: Set<string>; lastAt: number | null }>({ shown: new Set(), lastAt: null });
  const storyInput = useRef({ here: measuredCoordinates, course: session.walkCourseDegrees, walking: !!walkGuide });
  useEffect(() => {
    storyInput.current = { here: measuredCoordinates, course: session.walkCourseDegrees, walking: !!walkGuide };
  });
  useEffect(() => {
    if (!cameraStream || !activeMissionId) return;
    const timer = window.setInterval(() => {
      const nowMs = performance.now();
      const { here, course, walking } = storyInput.current;
      const shownAt = storyLog.current.lastAt;
      const visible = shownAt !== null && nowMs - shownAt < 7000;
      if (visible) return;
      const picked = walking && here ? pickWalkStory({ here, courseDegrees: course, candidates: storyCandidates,
        shownIds: storyLog.current.shown, targetId: activeMissionId, lastShownAtMs: shownAt, nowMs }) : null;
      if (!picked) { setStory(null); return; }
      storyLog.current.shown.add(picked.place.experienceId);
      storyLog.current.lastAt = nowMs;
      sensoryFeedbackEngine.placeNearby(picked.side === "left" ? -0.8 : picked.side === "right" ? 0.8 : 0);
      setStory({ ...picked, atMs: nowMs });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cameraStream, activeMissionId, storyCandidates]);

  // El faro «se enciende»: sonido suave la primera vez que aparece tras caminar.
  const beaconLitRef = useRef<string | null>(null);
  useEffect(() => {
    if (!fieldTarget || !showBeacon || !activeMissionId || beaconLitRef.current === activeMissionId) return;
    beaconLitRef.current = activeMissionId;
    if (correction?.confident) sensoryFeedbackEngine.missionStart();
  }, [fieldTarget, showBeacon, activeMissionId, correction?.confident]);

  function openPortrait() {
    if (photoLocked || !encounter || !missionVisible || !cameraStream || isCapturing) return;
    setCaptureMessage(null);
    onPortrait({
      id: encounter.id,
      name: encounter.name,
      mission: {
        stream: cameraStream,
        atShutter() {
          // Fijar la ubicación de la toma. Editar la composición no cambia la visita.
          const position = latestFacade.current.session.coordinates;
          if (!position) throw Error("ar-location-missing");
          const timestamp = Date.now();
          sensoryFeedbackEngine.shutter();
          return async photo => {
            const reference = await storePhotoBlob(photo);
            try {
              savePoint({ id: crypto.randomUUID(), type: "memory", lat: position.latitude,
                lng: position.longitude, timestamp, photo: reference, arCapture: true });
            } catch (error) {
              await deletePhoto(reference).catch(() => undefined);
              throw error;
            }
            setCaptureMessage(tx("Recuerdo AR guardado en tu MemoryCard."));
            sensoryFeedbackEngine.memorySaved();
          };
        },
      },
    });
  }

  async function handleArCapture() {
    if (photoLocked) return;
    const video = videoRef.current;
    const scene = sceneRef.current;

    if (
      !video ||
      !scene ||
      !coordinates ||
      !journey.experience ||
      isCapturing
    ) {
      return;
    }

    let storedPhotoReference:
      | string
      | null = null;

    setIsCapturing(true);
    setCaptureMessage(null);
    setIsFlashing(true);
    sensoryFeedbackEngine.prepare();
    sensoryFeedbackEngine.shutter();

    window.setTimeout(
      () => setIsFlashing(false),
      220
    );

    try {
      scene.renderFrame();

      const overlayCanvas =
        scene.getCanvas();

      if (!overlayCanvas) {
        throw new Error(
          "ar-overlay-not-ready"
        );
      }

      let facadeFrame: HTMLCanvasElement | null = null;
      if (offerFacade && facadePilot && canUseFacade(activeMissionId, activeMissionPlacement?.distanceMeters, session)) {
        try { facadeFrame = readFacadeCrop(video); } catch { /* A missing crop must not interrupt a personal memory. */ }
      }
      const capturedLabels = scene.getCaptureLabels();
      const fallback = useCompassGuide && compassGuide?.direction === "ahead" && !capturedLabels.length ? compassGuide : null;
      const photo =
        await captureArCompositeBlob({
          video,
          overlayCanvas,
          labels: fallback ? [{ title: journey.experience.title,
            distanceText: formatArDistance(fallback.distance), xRatio: fallback.x, yRatio: 0.50, mission: true }] : capturedLabels,
          compassBeamX: fallback?.x,
          brand: await loadBrand(),
        });

      storedPhotoReference =
        await storePhotoBlob(photo);

      savePoint({
        id: crypto.randomUUID(),
        type: "memory",
        lat: coordinates.latitude,
        lng: coordinates.longitude,
        timestamp: Date.now(),
        photo: storedPhotoReference,
        arCapture: true,
      });

      if (facadeFrame && activeMissionId && latestFacade.current.placement?.experience.experienceId === activeMissionId) {
        setDraft({ id: crypto.randomUUID(), missionId: activeMissionId, title: journey.experience.title, crop: facadeFrame });
      }
      sensoryFeedbackEngine.memorySaved();
      setCaptureMessage(
        tx(
          "Recuerdo AR guardado en tu MemoryCard."
        )
      );
    } catch {
      if (storedPhotoReference) {
        await deletePhoto(
          storedPhotoReference
        ).catch(() => undefined);
      }

      setCaptureMessage(
        tx(
          "No se pudo guardar la captura AR. Mantén la cámara abierta e inténtalo nuevamente."
        )
      );
    } finally {
      setIsCapturing(false);
    }
  }

  const sessionReady =
    phase === "ready";

  const alignmentStatus = session.alignmentSource && !session.orientationStale
    ? tx(session.alignmentSource === "relative" ? "Punto marcado · Giro del teléfono" : "Punto marcado · Brújula")
    : null;

  const measuringLevel = horizonDiagnostics && phase === "locating" && session.orientationSample !== null;
  const sceneQuaternion = viewQuaternion ??
    (measuringLevel && session.orientationSample ? getArDeviceQuaternion(session.orientationSample) : null);

  const isStarting =
    phase === "requesting" ||
    phase === "locating";

  return (
    <main
      style={{
        position: "fixed",
        inset: 0,
        // La burbuja flotante de misión no debe tapar los controles al marcar.
        zIndex: alignmentOpen ? 10003 : undefined,
        overflow: "hidden",
        background: "#05060B",
        color: "#FFFFFF",
      }}
    >
      <video
        ref={videoRef}
        muted
        playsInline
        aria-label={tx(
          "Cámara de realidad aumentada"
        )}
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          objectFit: "cover",
          opacity: cameraStream ? 1 : 0,
          transition: "opacity 240ms ease",
        }}
      />

      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: 0,
          background:
            "linear-gradient(180deg, rgba(4,5,12,0.68), transparent 24%, transparent 66%, rgba(4,5,12,0.78))",
          pointerEvents: "none",
        }}
      />

      {(sessionReady || measuringLevel) && (
        <ArPinScene
          ref={sceneRef}
          placements={scenePlacements}
          figureId={encounter?.id}
          markerStates={markerStates}
          selectedExperienceId={
            selectedExperienceId
          }
          viewQuaternion={sceneQuaternion}
          screenOrientationDegrees={session.orientationSample?.screenOrientationDegrees ?? 0}
          calibrationRevision={measuringLevel ? -1 : calibrationRevision}
          markedHeightMeters={session.markedHeightMeters}
          viewerPosition={viewerPosition}
          orientationReceivedAtMs={session.orientationReceivedAtMs}
          onRenderAvailability={setGraphicsAvailable}
          onMissionVisibility={setMissionVisible}
          onSelect={setSelectedExperienceId}
        />
      )}

      {showFieldDiagnostics && cameraStream && (
        <details style={{
          position: "absolute", top: "132px", left: "12px", zIndex: 32,
          maxWidth: "calc(100% - 24px)", maxHeight: "35dvh", overflow: "auto",
          background: "#101321", color: "#fff", padding: "8px", borderRadius: "8px",
        }}>
          <summary>Diagnóstico AR · {fieldTarget?.title}</summary>
          <pre style={{ margin: 0, whiteSpace: "pre-wrap", fontSize: "11px" }}>
            {"Lectura actual\n" + getFieldDiagnostic(now)}
            {alignmentDiagnostic && "\n\nAntes de «Alinear aquí»\n" + alignmentDiagnostic}
          </pre>
        </details>
      )}

      {horizonDiagnostics && cameraStream && (
        <ArHorizonDiagnostics session={session} sceneRef={sceneRef} />
      )}

      {draft && draft.missionId === activeMissionId && sessionReady && <FacadeContribution key={draft.id} draft={draft} onClose={sent => {
        setDraft(null);
        setCaptureMessage(tx(sent ? "Fachada enviada a revisión. Tu recuerdo está en el álbum." : "Tu recuerdo está en el álbum."));
      }} />}
      {sessionReady && !draft && facadePilot && withinFacadeRange && (offerFacade || alignmentOpen) &&
        <div aria-hidden="true" className="facade-crop-frame" />}
      {sessionReady && alignmentOpen && activeMissionPlacement && <>
        <span className="ar-aim" aria-hidden="true">+</span>
        <section className="ar-align-panel" aria-label={tx("Alinear el faro")}>
          <strong>{tx("Alinear el faro")}</strong>
          <p>{tx("Coloca la mira en la base de la entrada de {{title}}. Mantén el teléfono quieto y toca «Alinear aquí».", { title: activeMissionPlacement.experience.title })}</p>
          <button onClick={() => handleRecalibrate(true)}>{tx("Alinear aquí")}</button>
          <button onClick={() => handleRecalibrate()}>{tx("Usar la brújula")}</button>
          <button onClick={() => setAlignmentOpen(false)}>{tx("Cancelar")}</button>
          {facadePilot && <>
            <button type="button" disabled={checkingFacade || !withinFacadeRange} onClick={recognizeFacade}>{tx(checkingFacade ? "Comparando…" : "Reconocer entrada")}</button>
            {!withinFacadeRange && <p>{tx("La comparación está disponible a menos de {{distance}} m y con GPS reciente.", { distance: FACADE_RANGE_METERS })}</p>}
            <label className="facade-opt"><input type="checkbox" checked={offerFacade} onChange={e => setOfferFacade(e.target.checked)} />{tx("Revisar un aporte al capturar la entrada")}</label>
          </>}
          {calibrationMessage && <p role="status">{calibrationMessage}</p>}
        </section>
      </>}

      {isFlashing && (
        <div
          aria-hidden="true"
          style={{
            position: "absolute",
            inset: 0,
            zIndex: 40,
            background: "#FFFFFF",
            animation:
              "iguide-ar-flash 220ms ease-out forwards",
            pointerEvents: "none",
          }}
        />
      )}

      <header
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          zIndex: 20,
          display: "flex",
          alignItems: "center",
          justifyContent:
            "space-between",
          gap: "10px",
          padding:
            "max(12px, env(safe-area-inset-top)) max(12px, env(safe-area-inset-right)) 10px max(12px, env(safe-area-inset-left))",
          pointerEvents: "none",
        }}
      >
        <button
          type="button"
          aria-label={tx("Volver")}
          onClick={() => location.state?.fromMission ? navigate("/journey", {replace: true}) : navigate(-1)}
          style={{
            width: "42px",
            height: "42px",
            display: "grid",
            placeItems: "center",
            borderRadius: "14px",
            border:
              "1px solid rgba(255,255,255,0.18)",
            background:
              "rgba(7,8,17,0.76)",
            color: "#FFFFFF",
            cursor: "pointer",
            pointerEvents: "auto",
          }}
        >
          <ArrowLeft
            size={20}
            aria-hidden="true"
          />
        </button>
        <FeedbackButton variant="camera" place={activeMissionId??undefined}/>

        <div
          style={{
            minWidth: 0,
            order: 2,
            textAlign: "right",
            overflowWrap: "anywhere",
            flex: "0 1 auto",
            textShadow:
              "0 2px 9px rgba(0,0,0,0.85)",
          }}
        >
          <strong
            style={{
              display: "block",
              fontSize: "14px",
              letterSpacing: "0.08em",
            }}
          >
            I·GUIDE AR
          </strong>
          <span
            style={{
              display: "block",
              marginTop: "2px",
              color:
                "rgba(255,255,255,0.68)",
              fontSize: "9px",
            }}
          >
            {activeMission?.title ?? tx("Guía de misión")}
          </span>
        </div>

        <div
          title={tx("Precisión GPS")}
          style={{
            marginLeft: "auto",
            minWidth: "42px",
            height: "42px",
            display: "grid",
            placeItems: "center",
            borderRadius: "14px",
            border:
              "1px solid rgba(57,231,255,0.24)",
            background:
              "rgba(7,8,17,0.76)",
            color: "#39E7FF",
            fontSize: "9px",
            fontWeight: 900,
            pointerEvents: "auto",
          }}
        >
          {measuredAccuracyMeters !== null
            ? `±${Math.round(
                measuredAccuracyMeters
              )}m`
            : (
                <LocateFixed
                  size={18}
                  aria-hidden="true"
                />
              )}
        </div>
      </header>

      {sessionReady && (
        <div
          style={{
            position: "absolute",
            top:
              "max(70px, calc(env(safe-area-inset-top) + 58px))",
            right: "12px",
            zIndex: 19,
            display: "flex",
            flexDirection: "column",
            alignItems: "flex-end",
            gap: "6px",
          }}
        >
          <button
            type="button"
            onClick={() => { setCalibrationMessage(null); if (activeMissionPlacement && !horizonDiagnostics) setAlignmentOpen(!alignmentOpen); else handleRecalibrate(); }}
            aria-label={tx(
              activeMissionPlacement && !horizonDiagnostics ? "Alinear el faro" : "Recentrar escena"
            )}
            title={tx(activeMissionPlacement && !horizonDiagnostics ? "Alinear el faro" : "Recentrar escena")}
            style={{
              width: "34px",
              height: "34px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: 0,
              borderRadius: "11px",
              border:
                "1px solid rgba(57,231,255,0.26)",
              background:
                "rgba(7,8,17,0.68)",
              color:
                "rgba(138,244,255,0.76)",
              cursor: "pointer",
              backdropFilter: "blur(10px)",
            }}
          >
            <LocateFixed
              size={15}
              aria-hidden="true"
            />
          </button>

          {activeMissionId && !photoLocked && (
            <button
              type="button"
              disabled={isCapturing}
              onClick={() =>
                void handleArCapture()
              }
              aria-label={tx(
                "Guardar esta vista AR en la MemoryCard"
              )}
              style={{
                minHeight: "38px",
                display: "flex",
                alignItems: "center",
                gap: "7px",
                padding: "8px 11px",
                borderRadius: "12px",
                border:
                  "1px solid rgba(255,98,241,0.52)",
                background:
                  "rgba(38,5,42,0.86)",
                color: "#FF9AF6",
                fontSize: "10px",
                fontWeight: 900,
                cursor: isCapturing
                  ? "wait"
                  : "pointer",
                opacity: isCapturing
                  ? 0.68
                  : 1,
                backdropFilter: "blur(10px)",
              }}
            >
              <Camera
                size={16}
                aria-hidden="true"
              />
              {isCapturing
                ? tx("Guardando AR…")
                : tx("Capturar AR")}
            </button>
          )}

          {offerFacade && facadePilot && withinFacadeRange && !alignmentOpen && !draft &&
            <small className="ar-crop-hint">{tx("Centra la puerta en el recuadro antes de capturar.")}</small>}
          {(calibrationMessage || alignmentStatus) && !alignmentOpen && (
            <span
              role="status"
              style={{
                maxWidth: "210px",
                padding: "6px 8px",
                borderRadius: "9px",
                background:
                  "rgba(7,8,17,0.78)",
                color:
                  "rgba(255,255,255,0.78)",
                fontSize: "12px",
                lineHeight: 1.35,
                textAlign: "right",
              }}
            >
              {calibrationMessage || alignmentStatus}
            </span>
          )}

          {captureMessage && (
            <span
              role="status"
              style={{
                maxWidth: "220px",
                padding: "6px 8px",
                borderRadius: "9px",
                background:
                  "rgba(7,8,17,0.84)",
                color: "#E8FDFF",
                fontSize: "9px",
                lineHeight: 1.35,
                textAlign: "right",
              }}
            >
              {captureMessage}
            </span>
          )}
        </div>
      )}

      {story && walkGuide && cameraStream && !alignmentOpen && !draft && (
        <aside className={"ar-story is-" + (story.side ?? "near")} role="status" aria-live="polite">
          <small>{tx("Recomendado cerca")}</small>
          <strong>{story.place.title}</strong>
          <span>{tx(story.side === "left" ? "A tu izquierda" : story.side === "right" ? "A tu derecha" : story.side === "ahead" ? "Adelante" : "Por aquí")} · {formatArDistance(story.distanceMeters)}</span>
        </aside>
      )}
      {walkGuide && fieldTarget && cameraStream && !alignmentOpen && !draft && (
        <ArWalkArrow instruction={walkGuide.instruction} relativeDegrees={walkGuide.relativeDegrees}
          title={fieldTarget.title} distanceMeters={walkGuide.distanceMeters}
          learning={walkGuide.instruction !== "orient"} />
      )}
      {fieldTarget && !showBeacon && !walkGuide && cameraStream && !alignmentOpen && !draft && (
        <div className="ar-compass-guide">
          <div className="ar-compass-label" style={{ left: "50%", maxWidth: "75%" }}>
            <span>{approximateTurn === null ? "Orientación por mapa" : "Dirección aproximada"}</span>
            {approximateTurn !== null && fieldDistance !== null && <>
              <strong>{formatArDistance(fieldDistance)}</strong>
              <small>{approximateTurn < -20 ? "Gira a la izquierda" : approximateTurn > 20 ? "Gira a la derecha" : "Sigue al frente"}</small>
            </>}
            <small role="status">{fieldDistance === null || gpsAge > AR_MAX_GPS_AGE_MS
              ? "Esperando ubicación reciente."
              : "La precisión del GPS no alcanza para mostrar el faro a esta distancia."}</small>
            <Link to="/mapa">Ver en mapa</Link>
          </div>
        </div>
      )}
      {cameraStream && magnetTipHidden && session.compassMismatchDegrees !== null && activeMissionPlacement &&
        !alignmentOpen && !draft && (
        <div role="status" style={{
          position: "absolute", left: "12px", right: "12px", bottom: "92px", zIndex: 33,
          display: "flex", alignItems: "center", gap: "10px", padding: "10px 10px 10px 14px",
          borderRadius: "16px", background: "rgba(16,19,33,.94)", border: "1px solid rgba(255,212,121,.6)",
        }}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#ffd479" strokeWidth="2" strokeLinecap="round" aria-hidden="true" style={{ flex: "none" }}>
            <circle cx="12" cy="12" r="9" /><path d="M14.5 9.5l-1.8 4.3-4.2 1.7 1.8-4.3z" />
          </svg>
          <span style={{ flex: 1, fontSize: "13px", lineHeight: 1.4, color: "#ffe4a8" }}>
            {tx("La brújula parece desviada: el faro puede estar corrido unos {{d}}°.", { d: Math.round(Math.abs(session.compassMismatchDegrees)) })}
          </span>
          <button type="button" onClick={() => { setCalibrationMessage(null); setAlignmentOpen(true); }}
            style={{ flex: "none", minHeight: "44px", padding: "0 14px", border: 0, borderRadius: "12px", background: "#D80097", color: "#fff", fontWeight: 700, fontSize: "14px" }}>
            {tx("Ajustar")}
          </button>
        </div>
      )}
      {cameraStream && !magnetTipHidden && (
        <div role="note" style={{
          position: "absolute", left: "12px", right: "12px", bottom: walkGuide ? "232px" : "92px", zIndex: 33,
          display: "flex", alignItems: "center", gap: "10px", padding: "10px 10px 10px 14px",
          borderRadius: "16px", background: "rgba(16,19,33,.92)", border: "1px solid rgba(255,212,121,.55)",
        }}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#ffd479" strokeWidth="2" strokeLinecap="round" aria-hidden="true" style={{ flex: "none" }}>
            <circle cx="12" cy="12" r="9" /><path d="M14.5 9.5l-1.8 4.3-4.2 1.7 1.8-4.3z" />
          </svg>
          <span style={{ flex: 1, fontSize: "13px", lineHeight: 1.4, color: "#ffe4a8" }}>
            {tx("Antes de empezar: aléjate de imanes, parlantes, motores y metal. Desvían la brújula y el faro puede salir corrido.")}
          </span>
          <button type="button" onClick={() => setMagnetTipHidden(true)} aria-label={tx("Cerrar aviso")}
            style={{ flex: "none", minWidth: "44px", minHeight: "44px", border: 0, borderRadius: "12px", background: "rgba(255,255,255,.08)", color: "#fff", fontSize: "18px" }}>×</button>
        </div>
      )}
      {beaconApproximate && cameraStream && !alignmentOpen && !draft && !isStarting && (
        <div role="status" style={{
          position: "absolute", top: "96px", left: "50%", transform: "translateX(-50%)", zIndex: 31,
          padding: "6px 14px", borderRadius: "999px", background: "rgba(16,19,33,.82)", color: "#ffd479",
          fontSize: "13px", fontWeight: 700, whiteSpace: "nowrap", pointerEvents: "none",
        }}>
          {beaconByWalk
            ? tx("Faro aproximado · ±15° · se afina al caminar")
            : tx("Dirección aproximada · señal ±{{m}} m", { m: Math.round(measuredAccuracyMeters ?? 0) })}
        </div>
      )}
      {/* En misiones manda «Camina y te guío»: la guía de horizonte ya no aparece al abrir. */}
      {isStarting && !measuringLevel && !fieldTarget && <ArLevelGuide session={session} hasPlace={!!activeMission} />}
      {sessionReady && !alignmentOpen && !draft &&
        activeMission && useCompassGuide && compassGuide &&
        <ArCompassGuide guide={compassGuide} title={activeMission.title} waiting={isStarting} />}
      {!isStarting && !sessionReady && !measuringLevel && (
        <section
          style={{
            position: "absolute",
            inset: 0,
            zIndex: 15,
            display: "grid",
            placeItems: "safe center",
            overflowY: "auto",
            padding: "64px 20px 90px",
            background:
              "radial-gradient(circle at 50% 30%, rgba(0,230,255,0.11), transparent 31%), rgba(5,6,11,0.94)",
          }}
        >
          <div
            style={{
              width: "min(100%, 390px)",
              padding: "26px 22px",
              borderRadius: "26px",
              border:
                "1px solid rgba(57,231,255,0.18)",
              background:
                "rgba(12,13,27,0.92)",
              boxShadow:
                "0 0 42px rgba(0,230,255,0.08)",
              textAlign: "center",
            }}
          >
            <div
              style={{
                width: "76px",
                height: "76px",
                margin: "0 auto 16px",
                display: "grid",
                placeItems: "center",
                borderRadius: "25px",
                border:
                  "1px solid rgba(255,0,255,0.42)",
                background:
                  "linear-gradient(145deg, rgba(255,0,255,0.17), rgba(0,230,255,0.08))",
                color: "#FF62F1",
                boxShadow:
                  "0 0 28px rgba(255,0,255,0.16)",
              }}
            >
              <Camera size={34} aria-hidden="true" />
            </div>

            <h1
              style={{
                margin: 0,
                fontSize: "22px",
              }}
            >
              {tx(
                "Encuentra tu misión con el faro"
              )}
            </h1>

            <p
              style={{
                margin: "11px 0 18px",
                color:
                  "rgba(255,255,255,0.64)",
                fontSize: "12px",
                lineHeight: 1.55,
              }}
            >
              {tx(
                "Apunta al horizonte. Mantén el celular quieto unos segundos mientras se calibran el GPS y la brújula. Luego sigue la flecha y usa Capturar AR para guardar un recuerdo."
              )}
            </p>

            {collectible && <p className="ar-encounter">{tx("Al acercarte aparecerá {{name}}. El GPS confirma la llegada.", {name: tx(collectible.name)})}</p>}
            {errorMessage && (
              <p
                role="alert"
                style={{
                  margin: "0 0 14px",
                  padding: "10px",
                  borderRadius: "12px",
                  background:
                    "rgba(255,138,0,0.1)",
                  color: "#FFBC72",
                  fontSize: "11px",
                }}
              >
                {errorMessage} <Link className="ar-help-link" to="/mapa">{tx("Ver mapa")}</Link>
              </p>
            )}

            {facadePilot && <div className="facade-notice">
              <p>{tx("Tus recuerdos se guardan en este teléfono. Si quieres ayudar a otros a localizar la entrada, puedes aportar un recorte de la fachada. Verás qué se envía antes de compartirlo.")}</p>
              <label className="facade-opt"><input type="checkbox" checked={offerFacade}
                onChange={e => setOfferFacade(e.target.checked)} />{tx("Revisar un aporte al capturar la entrada")}</label>
            </div>}
            {activeMission || horizonDiagnostics ? <button
              type="button"
              disabled={isStarting}
              onClick={() => void start()}
              style={{
                width: "100%",
                minHeight: "48px",
                borderRadius: "15px",
                border:
                  "1px solid rgba(57,231,255,0.48)",
                background:
                  "linear-gradient(135deg, rgba(0,230,255,0.2), rgba(255,0,255,0.15))",
                color: "#FFFFFF",
                fontWeight: 900,
                cursor: isStarting
                  ? "wait"
                  : "pointer",
                opacity: isStarting
                  ? 0.64
                  : 1,
              }}
            >
              {tx("Activar vista AR")}
            </button> : <Link className="ar-mission-choice" to="/mapa">{tx("Elegir una misión en el mapa")}</Link>}

            <p
              style={{
                margin: "13px 0 0",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "6px",
                color:
                  "rgba(255,255,255,0.42)",
                fontSize: "9px",
              }}
            >
              <ShieldCheck
                size={13}
                aria-hidden="true"
              />
              {tx(
                "Requiere cámara, ubicación y orientación."
              )}
            </p>
          </div>
        </section>
      )}

      {(sessionReady && ((!graphicsAvailable && !useCompassGuide) || session.orientationStale || placements.length === 0) || measuringLevel) && (
        <aside className="ar-places-notice">
          <div role="status">{!graphicsAvailable ? tx("El navegador no pudo dibujar el faro.") :
            sessionReady && session.orientationStale ? tx("Si el faro dejó de seguir tus giros, toca la mira y vuelve a alinear o elige «Usar la brújula».") :
            measuringLevel ? tx("Midiendo el nivel. El faro necesita una lectura de brújula y GPS.") :
              activeMission ? tx("El destino aún no tiene coordenadas disponibles.") : tx("Elige una misión en el mapa para ver su faro.")}</div>
          {sessionReady && <Link className="ar-room-link" to="/mapa">{tx("Ver mapa")}</Link>}
        </aside>
      )}

      {sessionReady &&
        !headingIsAbsolute && (
          <p
            role="status"
            style={{
              position: "absolute",
              top:
                "max(76px, calc(env(safe-area-inset-top) + 64px))",
              left: "50%",
              zIndex: 18,
              margin: 0,
              padding: "7px 10px",
              transform:
                "translateX(-50%)",
              borderRadius: "10px",
              background:
                "rgba(255,138,0,0.82)",
              color: "#130A00",
              fontSize: "9px",
              fontWeight: 900,
              whiteSpace: "nowrap",
            }}
          >
            {tx(
              "Brújula aproximada · gira el teléfono para calibrar"
            )}
          </p>
        )}

      {sessionReady &&
        activeMissionPlacement && showBeacon &&
        !alignmentOpen && !draft && !useCompassGuide && !session.orientationStale && missionTurnDirection && (
          <ArMissionDirectionGuide
            direction={
              missionTurnDirection
            }
            distanceMeters={
              activeMissionPlacement
                .distanceMeters
            }
            onSelect={() =>
              setSelectedExperienceId(
                activeMissionPlacement
                  .experience.experienceId
              )
            }
          />
        )}

      {sessionReady &&
        !alignmentOpen && selectedPlacement && (
          <section
            style={{
              position: "absolute",
              right: "12px",
              bottom:
                "max(58px, calc(env(safe-area-inset-bottom) + 12px))",
              left: "12px",
              zIndex: 22,
              padding: "14px",
              borderRadius: "19px",
              border:
                "1px solid rgba(57,231,255,0.22)",
              background:
                "rgba(7,8,17,0.9)",
              boxShadow:
                "0 14px 38px rgba(0,0,0,0.42)",
              backdropFilter: "blur(12px)",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "flex-start",
                gap: "10px",
              }}
            >
              <div
                style={{
                  minWidth: 0,
                  flex: 1,
                }}
              >
                <strong
                  style={{
                    display: "block",
                    fontSize: "15px",
                  }}
                >
                  {
                    selectedPlacement
                      .experience.title
                  }
                </strong>
                <span
                  style={{
                    display: "block",
                    marginTop: "3px",
                    color: "#39E7FF",
                    fontSize: "9px",
                    fontWeight: 900,
                  }}
                >
                  {getMemoryCardDescriptor(
                    selectedPlacement
                      .experience
                      .placeCategory ??
                      selectedPlacement
                        .experience.type,
                    selectedPlacement
                      .experience
                      .listingStatus
                  )}
                </span>
              </div>

              <Info
                size={18}
                color="#FF62F1"
                aria-hidden="true"
              />
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns:
                  "1fr 1fr",
                gap: "8px",
                marginTop: "12px",
              }}
            >
              <button
                type="button"
                onClick={() =>
                  navigate(
                    `/expedition/${selectedPlacement.experience.slug}`
                  )
                }
                style={{
                  minHeight: "42px",
                  borderRadius: "12px",
                  border:
                    "1px solid rgba(255,255,255,0.16)",
                  background:
                    "rgba(255,255,255,0.06)",
                  color: "#FFFFFF",
                  fontWeight: 800,
                  cursor: "pointer",
                }}
              >
                {tx("Ver detalles")}
              </button>

              <button
                type="button"
                onClick={() => navigate("/journey")}
                style={{
                  minHeight: "42px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent:
                    "center",
                  gap: "6px",
                  borderRadius: "12px",
                  border:
                    "1px solid rgba(255,0,255,0.42)",
                  background:
                    "rgba(255,0,255,0.13)",
                  color: "#FFFFFF",
                  fontWeight: 900,
                  cursor: "pointer",
                }}
              >
                <Footprints
                  size={15}
                  aria-hidden="true"
                />
                {tx("Abrir misión")}
              </button>
            </div>
          </section>
        )}

      {sessionReady && (
        <p
          style={{
            position: "absolute",
            right: "12px",
            bottom:
              "max(12px, env(safe-area-inset-bottom))",
            left: "12px",
            zIndex: 18,
            margin: 0,
            color:
              "rgba(255,255,255,0.62)",
            fontSize: "9px",
            textAlign: "center",
            textShadow:
              "0 2px 6px rgba(0,0,0,0.9)",
          }}
        >
          {encounter && missionVisible && photoLocked && <span className="ar-encounter">
            {tx("{{name}} · Foto al confirmar tu llegada", { name: tx(encounter.name) })}
          </span>}
          {encounter && missionVisible && !photoLocked && <button className="ar-encounter ar-photo" type="button"
            disabled={isCapturing} onClick={openPortrait} aria-haspopup="dialog">
            <Camera size={20}/>{tx("Foto con {{name}}", { name: tx(encounter.name) })}
          </button>}
          {tx(
            "Detente para mirar la pantalla. El faro te orienta y el GPS confirma tu llegada."
          )}
        </p>
      )}

      <style>
        {`
          @keyframes iguide-ar-spin {
            to { transform: rotate(360deg); }
          }

          @keyframes iguide-ar-flash {
            from { opacity: 0.94; }
            to { opacity: 0; }
          }
        `}
      </style>
    </main>
  );
}

export default ARPage;
