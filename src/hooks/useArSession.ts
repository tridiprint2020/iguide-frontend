import { useCallback, useEffect, useRef, useState } from "react";
import {
  AR_MAX_GPS_AGE_MS,
  AR_MAX_ORIENTATION_AGE_MS,
  AR_REQUIRED_ACCURACY_METERS,
  AR_REQUIRED_STABLE_GPS_SAMPLES,
  AR_REQUIRED_STABLE_HEADING_SAMPLES,
  getHeadingFromOrientation,
  getStableArReferenceHeading,
  requestArOrientationPermission,
  getCameraProblem,
  requestRearCameraStream,
  smoothArHeading,
  getGyroPredictedHeading,
  trackCompassMismatch,
  createArPositionFilter,
  stopArCameraStream,
} from "../engine/arSensorEngine";
import type { ArHeadingReading, CompassMismatchState } from "../engine/arSensorEngine";
import {
  getArMarkedHeightMeters,
  getArOrientationSample,
  getArReferenceYawRadians,
  getRelativeArViewQuaternion,
  getScreenOrientationDegrees,
} from "../engine/arPoseEngine";
import type { ArCoordinates, ArOrientationSample, ArSensorSnapshot } from "../types/ar";
import { calculateArBearingDegrees, calculateArDistanceMeters, getSignedAngleDifference, normalizeDegrees } from "../engine/arGeoEngine";
import { getArParisGpsMode, shouldHoldPreciseFix } from "../engine/arParisGpsQuality";
import { addWalkFix, createWalkState, getCompassCorrection, WALK_PAUSE_RESET_MS } from "../engine/arWalkGuide";
import { tx } from "../i18n";

let lastWalk = createWalkState();

const INITIAL_STATE: ArSensorSnapshot = {
  phase: "idle",
  coordinates: null,
  measuredCoordinates: null,
  referenceCoordinates: null,
  headingDegrees: null,
  referenceHeadingDegrees: null,
  headingIsAbsolute: false,
  orientationSample: null,
  orientationReceivedAtMs: null,
  orientationIntervalMs: null,
  orientationStale: false,
  gpsMeasuredAtMs: null,
  measuredAccuracyMeters: null,
  viewQuaternion: null,
  roomTurnDegrees: null,
  stableGpsSamples: 0,
  stableHeadingReady: false,
  calibrationRevision: 0,
  alignmentSource: null,
  markedHeightMeters: 0,
  cameraStream: null,
  errorMessage: null,
  compassMismatchDegrees: null,
  gyroAvailable: false,
  walkCourseDegrees: null,
  compassCorrection: null,
};

type TimedPose = { sample: ArOrientationSample; atMs: number };

type Reference = {
  heading: number;
  orientation: ArOrientationSample;
  coordinates: ArCoordinates;
  alignment: {
    source: "relative" | "compass";
    channel: string;
    yaw: number;
    heightMeters: number;
  } | null;
  /** Giro del giroscopio (canal relativo) en el momento del ancla, para vigilar la brújula. */
  gyroYaw: number | null;
};

export function useArSession(_horizonDiagnostics?: boolean, roomTest = false, gpsQualityTarget: ArCoordinates | null = null) {
  const [snapshot, setSnapshot] = useState<ArSensorSnapshot>(INITIAL_STATE);
  const sessionRef = useRef<{ stop: () => void; recalibrate: (landmark?: ArCoordinates) => boolean } | null>(null);

  const stop = useCallback(() => {
    sessionRef.current?.stop();
    sessionRef.current = null;
  }, []);

  const recalibrate = useCallback((landmark?: ArCoordinates) => sessionRef.current?.recalibrate(landmark) ?? false, []);

  const start = useCallback(async () => {
    stop();
    setSnapshot({ ...INITIAL_STATE, phase: "requesting" });

    // Cada inicio posee sus permisos, listeners y lecturas, incluso si finaliza durante un await.
    let active = true;
    let stream: MediaStream | null = null;
    let watchId: number | null = null;
    let silenceTimer: ReturnType<typeof setInterval> | undefined;
    let stale = false;
    let removeListeners: (() => void) | undefined;

    let orientation: ArOrientationSample | null = null;
    let orientationAt: number | null = null;
    let displayHeading: number | null = null;
    let hasAbsoluteReading = false;
    const headings: ArHeadingReading[] = [];
    let coordinates: ArCoordinates | null = null;
    let lastPositionEpoch = -Infinity;
    let parisFixAt: number | null = null;
    let lastPrecise: { fix: { latitude: number; longitude: number; accuracyMeters: number }; at: number } | null = null;
    let usableGpsAt: number | null = null;
    let gpsCount = 0;
    let needsGpsReanchor = false;
    let reference: Reference | null = null;
    let positionFilter = createArPositionFilter();
    let roomAnchor: ArOrientationSample | null = null;
    let roomChannel: string | null = null;
    let lastRoomYaw: number | null = null;
    let turn = 0;
    let absolutePose: (TimedPose & { channel: string }) | null = null;
    let relativePose: (TimedPose & { continuous: boolean }) | null = null;
    let mismatch: CompassMismatchState = { since: null, degrees: null };
    let revision = 0;
    let gyroSeen = false;
    // Al cerrar y abrir la cámara se conserva lo medido; tras 2 minutos sin caminar se descarta solo.
    let walk = lastWalk;
    if (walk.trusted !== null && performance.now() - (walk.courseAtMs ?? -Infinity) < WALK_PAUSE_RESET_MS)
      patch({ compassCorrection: getCompassCorrection(walk) });

    function patch(update: Partial<ArSensorSnapshot>) {
      if (active) setSnapshot(current => ({ ...current, ...update }));
    }

    function setReference(landmark?: ArCoordinates): boolean {
      const now = performance.now();
      if (!coordinates || !absolutePose || usableGpsAt === null ||
          now - usableGpsAt > AR_MAX_GPS_AGE_MS || gpsCount < AR_REQUIRED_STABLE_GPS_SAMPLES) return false;
      const heading = getStableArReferenceHeading(headings, now);
      if (heading === null) return false;

      // La brújula sirve para orientarse al abrir. Tras marcar una entrada, los giros
      // deben medirse respecto del mismo cero, aunque el norte magnético se reajuste.
      const motion = landmark && relativePose?.continuous && now - relativePose.atMs <= AR_MAX_ORIENTATION_AGE_MS
        ? relativePose : null;
      const selected = motion ?? absolutePose;
      const pose = { ...selected.sample, screenOrientationDegrees: getScreenOrientationDegrees() };
      const yaw = getArReferenceYawRadians(pose);
      if (yaw === null) return false;
      let alignment: Reference["alignment"] = null;
      if (landmark) {
        const distance = calculateArDistanceMeters(coordinates, landmark);
        if (!Number.isFinite(distance) || distance <= (coordinates.accuracyMeters ?? 0)) return false;
        alignment = {
          source: motion ? "relative" : "compass",
          channel: motion ? "deviceorientation" : absolutePose.channel,
          yaw,
          heightMeters: getArMarkedHeightMeters(distance, pose),
        };
      }
      orientation = pose;
      orientationAt = selected.atMs;
      stale = false;
      displayHeading = heading;
      positionFilter.interrupt();
      const gyroSample = relativePose?.continuous && now - relativePose.atMs <= AR_MAX_ORIENTATION_AGE_MS
        ? { ...relativePose.sample, screenOrientationDegrees: getScreenOrientationDegrees() } : null;
      reference = {
        heading: landmark ? calculateArBearingDegrees(coordinates, landmark) : heading,
        orientation: pose, coordinates, alignment,
        gyroYaw: gyroSample ? getArReferenceYawRadians(gyroSample) : null,
      };
      mismatch = { since: null, degrees: null };
      return true;
    }

    function viewState(): Partial<ArSensorSnapshot> {
      const anchor = roomTest ? roomAnchor : reference?.orientation;
      const view = anchor && orientation ? getRelativeArViewQuaternion(anchor, orientation) : null;
      const alignment = reference?.alignment;
      let heading = displayHeading;
      if (reference && alignment && orientation) {
        const yaw = getArReferenceYawRadians(orientation);
        heading = yaw === null ? null : normalizeDegrees(reference.heading + (alignment.yaw - yaw) * 180 / Math.PI);
      }
      return {
        referenceCoordinates: reference?.coordinates ?? null,
        referenceHeadingDegrees: reference?.heading ?? null,
        calibrationRevision: revision,
        alignmentSource: alignment?.source ?? null,
        markedHeightMeters: alignment?.heightMeters ?? 0,
        headingDegrees: heading,
        viewQuaternion: view,
        roomTurnDegrees: roomAnchor ? turn : null,
        stableGpsSamples: gpsCount,
        stableHeadingReady: getStableArReferenceHeading(headings, performance.now()) !== null,
        phase: view ? "ready" : "locating",
      };
    }

    sessionRef.current = {
      stop() {
        active = false;
        clearInterval(silenceTimer);
        removeListeners?.();
        if (watchId !== null) navigator.geolocation.clearWatch(watchId);
        stopArCameraStream(stream);
      },
      recalibrate(landmark) {
        if (!active || !setReference(landmark)) return false;
        revision++;
        patch({ ...viewState(), orientationSample: orientation, orientationReceivedAtMs: orientationAt, orientationStale: false, compassMismatchDegrees: null });
        return true;
      },
    };

    try {
      if (!window.isSecureContext) throw new Error("secure-context-required");
      if (!roomTest && !navigator.geolocation) throw new Error("location-not-supported");

      const allowed = await requestArOrientationPermission();
      if (!active) return;
      if (!allowed) throw new Error("orientation-denied");

      const opened = await requestRearCameraStream();
      if (!active) {
        stopArCameraStream(opened);
        return;
      }
      stream = opened;

      function handleOrientation(event: DeviceOrientationEvent) {
        if (!active) return;
        const sample = getArOrientationSample(event);
        if (!sample) return;
        const now = performance.now();
        const interval = orientationAt === null ? null : now - orientationAt;
        const heading = getHeadingFromOrientation(event);
        const absolute = heading !== null && (heading.isAbsolute || event.type === "deviceorientationabsolute");

        if (roomTest) {
          // Los dos canales pueden usar ceros distintos. Mantener uno durante toda la vuelta.
          if (roomChannel && event.type !== roomChannel) return;
          const yaw = getArReferenceYawRadians(sample);
          if (!roomAnchor && yaw !== null) {
            roomAnchor = sample;
            roomChannel = event.type;
          }
          if (roomAnchor && yaw !== null) {
            const degrees = yaw * 180 / Math.PI;
            if (lastRoomYaw !== null) turn += getSignedAngleDifference(lastRoomYaw, degrees);
            lastRoomYaw = degrees;
          }
        } else {
          const relative = event.type === "deviceorientation" && event.absolute !== true;
          // Una lectura aislada al iniciar no garantiza que este canal siga entregando giros.
          if (event.type === "deviceorientation") {
            const continuous = relativePose !== null && now - relativePose.atMs <= AR_MAX_ORIENTATION_AGE_MS;
            relativePose = relative ? { sample, atMs: now, continuous } : null;
            if (relative && !gyroSeen) { gyroSeen = true; patch({ gyroAvailable: true }); }
          }
          // Vigila la brújula: lo que dice ahora contra lo que predice el giroscopio desde el ancla.
          if (relative && reference && !reference.alignment && reference.gyroYaw !== null &&
              displayHeading !== null && absolutePose && now - absolutePose.atMs <= AR_MAX_ORIENTATION_AGE_MS) {
            const yaw = getArReferenceYawRadians(sample);
            if (yaw !== null) {
              const before = mismatch.degrees;
              mismatch = trackCompassMismatch(mismatch, displayHeading,
                getGyroPredictedHeading(reference.heading, reference.gyroYaw, yaw), now);
              if (mismatch.degrees !== before) patch({ compassMismatchDegrees: mismatch.degrees });
            }
          }
          const sameChannel = absolutePose?.channel === event.type;
          const absoluteExpired = !absolutePose || now - absolutePose.atMs > AR_MAX_ORIENTATION_AGE_MS;
          const useAbsolute = absolute && (sameChannel || absoluteExpired);
          if (useAbsolute && heading) {
            if (!sameChannel || absoluteExpired) headings.length = 0;
            absolutePose = { sample, atMs: now, channel: event.type };
            hasAbsoluteReading = true;
            displayHeading = smoothArHeading(displayHeading, heading.degrees);
            if (getArReferenceYawRadians(sample) === null) {
              headings.length = 0;
            } else {
              headings.push({ degrees: heading.degrees, atMs: now });
              if (headings.length > AR_REQUIRED_STABLE_HEADING_SAMPLES) headings.shift();
            }
          } else if (sameChannel && !absolute) {
            headings.length = 0;
          }

          // La brújula sigue disponible para «Usar la brújula», pero sus correcciones
          // posteriores no desplazan el punto fijado con la orientación relativa.
          const alignment = reference?.alignment;
          if (alignment) {
            if (event.type !== alignment.channel) return;
            if (alignment.source === "relative" ? !relative : !absolute) return;
          } else if (hasAbsoluteReading && !useAbsolute) {
            return;
          }
        }

        orientationAt = now;
        stale = false;
        orientation = sample;
        if (!roomTest && !reference && absolute) setReference();
        patch({
          ...viewState(),
          orientationSample: sample,
          orientationReceivedAtMs: now,
          orientationStale: false,
          orientationIntervalMs: interval,
          headingIsAbsolute: hasAbsoluteReading,
        });
      }

      function handleScreenChange() {
        if (!active || !orientation) return;
        const angle = getScreenOrientationDegrees();
        if (angle === orientation.screenOrientationDegrees) return;
        orientation = { ...orientation, screenOrientationDegrees: angle };
        // Cambió el sistema de ejes del vídeo. La postura y su antigüedad siguen siendo las medidas.
        patch({ ...viewState(), orientationSample: orientation });
      }

      const screenOrientation = window.screen.orientation;
      const screenTarget = typeof screenOrientation?.addEventListener === "function" ? screenOrientation : window;
      const screenEvent = screenTarget === window ? "orientationchange" : "change";
      window.addEventListener("deviceorientation", handleOrientation);
      window.addEventListener("deviceorientationabsolute", handleOrientation as EventListener);
      screenTarget.addEventListener(screenEvent, handleScreenChange);
      removeListeners = () => {
        window.removeEventListener("deviceorientation", handleOrientation);
        window.removeEventListener("deviceorientationabsolute", handleOrientation as EventListener);
        screenTarget.removeEventListener(screenEvent, handleScreenChange);
      };

      const openedAt = performance.now();
      silenceTimer = setInterval(() => {
        const now = performance.now();
        if (parisFixAt !== null && now - parisFixAt > AR_MAX_GPS_AGE_MS) {
          parisFixAt = null;
          needsGpsReanchor = true;
          patch({ gpsMeasuredAtMs: null, measuredCoordinates: null });
        }
        if (usableGpsAt !== null && now - usableGpsAt > AR_MAX_GPS_AGE_MS) {
          usableGpsAt = null;
          gpsCount = 0;
          positionFilter.interrupt();
          needsGpsReanchor = true;
          patch({ ...viewState(), gpsMeasuredAtMs: null });
        }
        if (!stale && now - (orientationAt ?? openedAt) > 3000) {
          stale = true;
          patch({ orientationStale: true });
        }
      }, 750);
      patch({ phase: "locating", cameraStream: stream });
      if (roomTest) return;
      watchId = navigator.geolocation.watchPosition(position => {
        if (!active) return;
        const { latitude, longitude, accuracy } = position.coords;
        const now = performance.now();
        const ageMs = Date.now() - position.timestamp;
        const validTime = Number.isFinite(ageMs) && ageMs >= 0 && position.timestamp > 0;
        // Un resultado ya entregado no cuenta dos veces ni sustituye una medición más nueva.
        if (validTime && position.timestamp <= lastPositionEpoch) return;
        if (validTime) lastPositionEpoch = position.timestamp;
        const measuredAt = validTime ? now - ageMs : null;
        const measuredAccuracy = Number.isFinite(accuracy) && accuracy >= 0 ? accuracy : null;
        const fresh = measuredAt !== null && ageMs <= AR_MAX_GPS_AGE_MS &&
          measuredAccuracy !== null &&
          Number.isFinite(latitude) && Math.abs(latitude) <= 90 &&
          Number.isFinite(longitude) && Math.abs(longitude) <= 180;
        const raw = fresh && measuredAccuracy !== null
          ? { latitude, longitude, accuracyMeters: measuredAccuracy } : null;
        if (raw && measuredAt !== null) {
          // «Camina y te guío»: el GPS mide hacia dónde avanzas y cuánto se desvía la brújula.
          const before = walk;
          walk = addWalkFix(walk, { ...raw, atMs: measuredAt,
            gpsCourseDegrees: position.coords.heading, speedMps: position.coords.speed,
            compassDegrees: !reference?.alignment && hasAbsoluteReading ? displayHeading : null });
          lastWalk = walk;
          if (walk !== before && walk.courseAtMs === measuredAt) {
            patch({ walkCourseDegrees: walk.courseDegrees, compassCorrection: getCompassCorrection(walk) });
          }
        }
        const preciseForTarget = gpsQualityTarget && raw
          ? getArParisGpsMode(calculateArDistanceMeters(raw, gpsQualityTarget), raw.accuracyMeters) === "beacon"
          : false;
        if (gpsQualityTarget && preciseForTarget && raw && measuredAt !== null) lastPrecise = { fix: raw, at: measuredAt };
        if (gpsQualityTarget && !preciseForTarget && measuredAt !== null &&
            shouldHoldPreciseFix(lastPrecise, raw, measuredAt, calculateArDistanceMeters)) {
          // Lectura mala suelta: se mantiene el faro con la última lectura precisa (máx. 8 s).
          parisFixAt = lastPrecise!.at;
          patch({
            ...viewState(), coordinates, measuredCoordinates: lastPrecise!.fix,
            gpsMeasuredAtMs: lastPrecise!.at,
            measuredAccuracyMeters: lastPrecise!.fix.accuracyMeters,
          });
          return;
        }
        // Con destino de misión se usa toda lectura reciente, como en el hito de París (11 dic):
        // la calidad decide el aviso «dirección aproximada», no si existe el faro.
        const measured = raw && (raw.accuracyMeters <= AR_REQUIRED_ACCURACY_METERS || preciseForTarget || Boolean(gpsQualityTarget))
          ? raw : null;
        if (gpsQualityTarget) {
          parisFixAt = raw ? measuredAt : null;
          if (!preciseForTarget) needsGpsReanchor = true;
        }

        if (measured && measuredAt !== null) {
          if (gpsQualityTarget && preciseForTarget && needsGpsReanchor) {
            // Rebase position without changing the orientation and manual calibration.
            positionFilter = createArPositionFilter();
            coordinates = positionFilter.update(measured, measuredAt);
            if (reference) reference = { ...reference, coordinates: measured };
            needsGpsReanchor = false;
          } else {
            coordinates = positionFilter.update(measured, measuredAt, Boolean(reference?.alignment));
          }
          usableGpsAt = measuredAt;
          gpsCount = Math.min(gpsCount + 1, AR_REQUIRED_STABLE_GPS_SAMPLES);
          if (!reference) setReference();
        } else {
          usableGpsAt = null;
          gpsCount = 0;
          positionFilter.interrupt();
        }
        patch({
          ...viewState(), coordinates, measuredCoordinates: gpsQualityTarget ? raw : measured,
          gpsMeasuredAtMs: measuredAt,
          measuredAccuracyMeters: measuredAccuracy,
        });
      }, error => {
        if (!active) return;
        if (error.code === 2 || error.code === 3) {
          parisFixAt = null;
          usableGpsAt = null;
          gpsCount = 0;
          positionFilter.interrupt();
          needsGpsReanchor = true;
          patch({ ...viewState(), gpsMeasuredAtMs: null, measuredCoordinates: null, measuredAccuracyMeters: null });
          return;
        }
        stop();
        setSnapshot({
          ...INITIAL_STATE, phase: "error",
          errorMessage: tx("No se pudo obtener tu ubicación. Activa el GPS e inténtalo nuevamente."),
        });
      }, { enableHighAccuracy: true, maximumAge: 3000, timeout: 12000 });
    } catch (error) {
      if (!active) return;
      stop();
      const code = getCameraProblem(error) ?? (error instanceof Error ? error.message : "unknown");
      const errorMessage =
        code === "secure-context-required"
          ? tx("La vista AR necesita una conexión HTTPS segura.")
          : code === "camera-denied"
            ? tx("La cámara está bloqueada para I·GUIDE. Toca el ícono junto a la dirección web, entra a Permisos, permite la Cámara y vuelve a intentar.")
          : code === "camera-busy"
            ? tx("Otra app o pestaña está usando la cámara. Ciérrala y toca «Activar vista AR» otra vez.")
          : code === "camera-missing"
            ? tx("No encontramos una cámara disponible en este teléfono. Puedes seguir la misión con el mapa.")
          : code === "orientation-denied"
            ? tx("I·GUIDE necesita permiso de movimiento y orientación para colocar los pines.")
            : code === "location-not-supported"
              ? tx("Tu dispositivo no soporta geolocalización.")
              : code === "camera-not-supported"
                ? tx("Tu dispositivo no permite abrir la cámara AR.")
                : roomTest
                  ? tx("No se pudo iniciar la prueba. Revisa el permiso de cámara y movimiento.")
                  : tx("No se pudo iniciar la vista AR. Revisa los permisos de cámara, ubicación y movimiento.");
      setSnapshot({ ...INITIAL_STATE, phase: "error", errorMessage });
    }
  }, [stop, roomTest, gpsQualityTarget]);

  useEffect(() => stop, [stop]);

  return { ...snapshot, recalibrate, start, stop };
}
