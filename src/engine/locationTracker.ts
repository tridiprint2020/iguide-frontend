import {
  addPointToTrack,
  loadTrack,
  certifyArrivalAtPosition,
} from "./trackingEngine";

import {
  sensoryFeedbackEngine,
} from "./sensoryFeedbackEngine";

const MIN_DISTANCE_METERS = 8;
const MAX_ACCEPTABLE_ACCURACY_METERS = 45;
/** Al sacar el celular un momento, la primera lectura suele ser menos precisa: sirve para unir la ruta. */
const MAX_GLANCE_ACCURACY_METERS = 300;
const MIN_TIME_BETWEEN_POINTS_MS = 4000;
const HIGH_ACCURACY_OPTIONS: PositionOptions = {
  enableHighAccuracy: true,
  maximumAge: 3000,
  timeout: 15000,
};

function getDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const earthRadius = 6371000;

  const deltaLat =
    ((lat2 - lat1) *
      Math.PI) /
    180;

  const deltaLng =
    ((lng2 - lng1) *
      Math.PI) /
    180;

  const a =
    Math.sin(deltaLat / 2) ** 2 +
    Math.cos(
      (lat1 * Math.PI) /
        180
    ) *
      Math.cos(
        (lat2 * Math.PI) /
          180
      ) *
      Math.sin(
        deltaLng / 2
      ) **
        2;

  return (
    earthRadius *
    2 *
    Math.atan2(
      Math.sqrt(a),
      Math.sqrt(1 - a)
    )
  );
}

export type LocationCallback = (
  lat: number,
  lng: number
) => void;

export class LocationTracker {
  private watchId:
    | number
    | null = null;

  private lastLat:
    | number
    | null = null;

  private lastLng:
    | number
    | null = null;

  private lastAcceptedTimestamp =
    0;

  private arrivalCompleted =
    false;

  /**
   * Debe llamarse desde un clic real del usuario.
   * Android/Chrome bloquea el audio si el contexto
   * se crea por primera vez desde una lectura GPS.
   */
  prepareFeedback(): void {
    sensoryFeedbackEngine.prepare();
  }

  start(
    experienceId: string,
    onUpdate: LocationCallback,
    completeJourneyContext: () => void,
    options?: {
      startsNewSegment?: boolean;
    }
  ): void {
    if (
      !navigator.geolocation
    ) {
      console.error(
        "Geolocalización no disponible en este navegador."
      );

      return;
    }

    if (
      this.watchId !== null
    ) {
      this.stop();
    }

    this.arrivalCompleted =
      false;

    let glanceSaved = false;


    this.watchId =
      navigator.geolocation.watchPosition(
        (position) => {
          const {
            latitude,
            longitude,
            accuracy,
          } = position.coords;

          const now =
            Date.now();

          const isFirstReading =
            this.lastLat === null ||
            this.lastLng === null;

          const isAccurateEnoughForRoute =
            !Number.isFinite(accuracy) ||
            accuracy <=
              MAX_ACCEPTABLE_ACCURACY_METERS;

          /*
           * Chrome/Android suspende el GPS cuando el navegador
           * queda detrás de Bluetooth, YouTube u otra aplicación.
           * Al volver guardamos un comienzo de segmento, no un
           * tramo inventado entre la posición antigua y la actual.
           */
          if (
            isFirstReading &&
            options?.startsNewSegment &&
            isAccurateEnoughForRoute
          ) {
            addPointToTrack(
              experienceId,
              {
                lat: latitude,
                lng: longitude,
                timestamp: now,
                type: "resume",
              }
            );
          } else if (isFirstReading && options?.startsNewSegment && !glanceSaved && accuracy <= MAX_GLANCE_ACCURACY_METERS) {
            /*
             * Mirada rápida: si ya avanzó mucho más que el error del GPS, el punto se guarda
             * aunque no sea exacto. Si no, al volver a guardar el celular no quedaría nada que pintar.
             */
            const last = loadTrack(experienceId)?.timeline.at(-1);
            if (last && getDistanceMeters(last.lat, last.lng, latitude, longitude) > accuracy * 2) {
              glanceSaved = true;
              addPointToTrack(experienceId, { lat: latitude, lng: longitude, timestamp: now, type: "resume" });
              onUpdate(latitude, longitude);
            }
          }

          if (!this.arrivalCompleted && certifyArrivalAtPosition(experienceId, position).success) {
            this.arrivalCompleted = true;
            onUpdate(latitude, longitude);
            sensoryFeedbackEngine.arrival();
            this.stop();
            completeJourneyContext();
            return;
          }

          if (
            this.lastLat ===
              null ||
            this.lastLng ===
              null
          ) {
            if (!isAccurateEnoughForRoute) {
              return;
            }

            this.lastLat =
              latitude;

            this.lastLng =
              longitude;

            this.lastAcceptedTimestamp =
              now;

            onUpdate(
              latitude,
              longitude
            );

            return;
          }

          const tooSoon =
            now -
              this
                .lastAcceptedTimestamp <
            MIN_TIME_BETWEEN_POINTS_MS;

          const tooImprecise =
            Number.isFinite(
              accuracy
            ) &&
            accuracy >
              MAX_ACCEPTABLE_ACCURACY_METERS;

          if (
            tooSoon ||
            tooImprecise
          ) {
            return;
          }

          const moved =
            getDistanceMeters(
              this.lastLat,
              this.lastLng,
              latitude,
              longitude
            );

          if (
            moved <
            MIN_DISTANCE_METERS
          ) {
            return;
          }

          addPointToTrack(
            experienceId,
            {
              lat: latitude,
              lng: longitude,
              timestamp: now,
              type: "walk",
            }
          );

          this.lastLat =
            latitude;

          this.lastLng =
            longitude;

          this.lastAcceptedTimestamp =
            now;

          onUpdate(
            latitude,
            longitude
          );
        },

        (error) => {
          console.error(
            "Error de GPS:",
            error.message
          );
        },

        HIGH_ACCURACY_OPTIONS
      );
  }

  stop(): void {
    if (
      this.watchId !== null
    ) {
      navigator.geolocation.clearWatch(
        this.watchId
      );

      this.watchId =
        null;
    }

    this.lastLat =
      null;

    this.lastLng =
      null;

    this.lastAcceptedTimestamp =
      0;

  }
}

export const locationTracker =
  new LocationTracker();
