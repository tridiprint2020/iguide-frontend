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
  requestRearCameraStream,
  smoothArHeading,
  createArPositionFilter,
  stopArCameraStream,
} from "../engine/arSensorEngine";
import type { ArHeadingReading } from "../engine/arSensorEngine";
import {
  getArOrientationSample,
  getArReferenceYawRadians,
  getRelativeArViewQuaternion,
  getScreenOrientationDegrees,
} from "../engine/arPoseEngine";
import type { ArCoordinates, ArOrientationSample, ArSensorSnapshot } from "../types/ar";
import { calculateArBearingDegrees, calculateArDistanceMeters, getSignedAngleDifference, normalizeDegrees } from "../engine/arGeoEngine";
import { tx } from "../i18n";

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
  cameraStream: null,
  errorMessage: null,
};

type Reference = {
  heading: number;
  orientation: ArOrientationSample;
  coordinates: ArCoordinates;
};

export function useArSession(horizonDiagnostics = false, roomTest = false) {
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
    let usableGpsAt: number | null = null;
    let gpsCount = 0;
    let reference: Reference | null = null;
    const positionFilter = createArPositionFilter();
    let roomAnchor: ArOrientationSample | null = null;
    let roomChannel: string | null = null;
    let lastRoomYaw: number | null = null;
    let turn = 0;
    let absoluteChannel: string | null = null;
    let revision = 0;

    function patch(update: Partial<ArSensorSnapshot>) {
      if (active) setSnapshot(current => ({ ...current, ...update }));
    }

    let headingCorrection = 0;

    function setReference(landmark?: ArCoordinates): boolean {
      const now = performance.now();
      if (!coordinates || !orientation || usableGpsAt === null ||
          now - usableGpsAt > AR_MAX_GPS_AGE_MS || gpsCount < AR_REQUIRED_STABLE_GPS_SAMPLES) return false;
      const heading = getStableArReferenceHeading(headings, now);
      if (heading === null) return false;
      if (landmark && calculateArDistanceMeters(coordinates, landmark) <= (coordinates.accuracyMeters ?? 0)) return false;
      const alignedHeading = landmark ? calculateArBearingDegrees(coordinates, landmark) : heading;
      headingCorrection = getSignedAngleDifference(alignedHeading, heading);
      displayHeading = heading;
      reference = { heading: alignedHeading, orientation, coordinates };
      return true;
    }

    function viewState(): Partial<ArSensorSnapshot> {
      const anchor = roomTest ? roomAnchor : reference?.orientation;
      const view = anchor && orientation ? getRelativeArViewQuaternion(anchor, orientation) : null;
      return {
        referenceCoordinates: reference?.coordinates ?? null,
        referenceHeadingDegrees: reference?.heading ?? null,
        calibrationRevision: revision,
        headingDegrees: displayHeading === null ? null : normalizeDegrees(displayHeading + headingCorrection),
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
        patch(viewState());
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
        } else if (absolute) {
          // Algunos móviles envían norte real en deviceorientation aunque anuncien ambos eventos.
          if (absoluteChannel && event.type !== absoluteChannel && interval !== null && interval <= AR_MAX_ORIENTATION_AGE_MS) return;
          if (absoluteChannel !== event.type) headings.length = 0;
          absoluteChannel = event.type;
        } else if (hasAbsoluteReading) {
          if (event.type === absoluteChannel) headings.length = 0;
          return;
        }

        orientationAt = now;
        stale = false;
        orientation = sample;
        if (!roomTest && absolute && heading) {
          if (interval !== null && interval > AR_MAX_ORIENTATION_AGE_MS) headings.length = 0;
          hasAbsoluteReading = true;
          displayHeading = smoothArHeading(displayHeading, heading.degrees);
          if (getArReferenceYawRadians(sample) === null) {
            headings.length = 0;
          } else {
            headings.push({ degrees: heading.degrees, atMs: now });
            if (headings.length > AR_REQUIRED_STABLE_HEADING_SAMPLES) headings.shift();
          }
          if (!reference) setReference();
        }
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
        if (usableGpsAt !== null && now - usableGpsAt > AR_MAX_GPS_AGE_MS) {
          usableGpsAt = null;
          gpsCount = 0;
          positionFilter.interrupt();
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
        const usable = measuredAt !== null && ageMs <= AR_MAX_GPS_AGE_MS &&
          measuredAccuracy !== null && measuredAccuracy <= AR_REQUIRED_ACCURACY_METERS &&
          Number.isFinite(latitude) && Math.abs(latitude) <= 90 &&
          Number.isFinite(longitude) && Math.abs(longitude) <= 180;

        const measured = usable ? { latitude, longitude, accuracyMeters: accuracy } : null;
        if (measured && measuredAt !== null) {
          coordinates = positionFilter.update(measured, measuredAt);
          usableGpsAt = measuredAt;
          gpsCount = Math.min(gpsCount + 1, AR_REQUIRED_STABLE_GPS_SAMPLES);
          if (!reference) setReference();
        } else {
          usableGpsAt = null;
          gpsCount = 0;
          positionFilter.interrupt();
        }
        patch({
          ...viewState(), coordinates, measuredCoordinates: measured,
          gpsMeasuredAtMs: measuredAt,
          measuredAccuracyMeters: measuredAccuracy,
        });
      }, error => {
        if (!active) return;
        if (error.code === 2 || error.code === 3) {
          usableGpsAt = null;
          gpsCount = 0;
          positionFilter.interrupt();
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
      const code = error instanceof Error ? error.message : "unknown";
      const errorMessage =
        code === "secure-context-required"
          ? tx("La vista AR necesita una conexión HTTPS segura.")
          : code === "orientation-denied"
            ? tx("I.GUIDE necesita permiso de movimiento y orientación para colocar los pines.")
            : code === "location-not-supported"
              ? tx("Tu dispositivo no soporta geolocalización.")
              : code === "camera-not-supported"
                ? tx("Tu dispositivo no permite abrir la cámara AR.")
                : roomTest
                  ? tx("No se pudo iniciar la prueba. Revisa el permiso de cámara y movimiento.")
                  : tx("No se pudo iniciar la vista AR. Revisa los permisos de cámara, ubicación y movimiento.");
      setSnapshot({ ...INITIAL_STATE, phase: "error", errorMessage });
    }
  }, [stop, horizonDiagnostics, roomTest]);

  useEffect(() => stop, [stop]);

  return { ...snapshot, recalibrate, start, stop };
}
