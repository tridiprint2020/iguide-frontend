import { catalog } from "../data/catalog";
import type {
  Experience,
} from "../types/experience";
import {
  isExpedition,
} from "../types/experience";
import type {
  ExplorerContext,
} from "../types/explorerContext";
import type {
  ItineraryDecisionAction,
  ItineraryExclusion,
  ItineraryPlan,
  ItineraryReasonCode,
  ItineraryStop,
} from "../types/itinerary";
import {
  getExperienceSafetyReason,
  getSafeCandidates,
} from "./experienceSafetyEngine";
import type {
  ExperienceSafetyReason,
} from "./experienceSafetyEngine";
import type {
  WeatherForecastDay,
  WeatherForecastPeriod,
  WeatherStatus,
} from "./weatherEngine";
import {
  estimateTravelMinutes,
} from "./itineraryTravelEngine";
import {
  findNextMealWindow,
  explainMealConstraint,
  getWeatherPeriodKey,
  isOutdoorVisitAfterSunset,
} from "./itineraryTimePolicyEngine";
import type {
  MealSlot,
} from "./itineraryTimePolicyEngine";
import {
  getExperienceOpeningWindow,
  getScheduleReadiness,
  hasRecommendableSchedule,
} from "./experienceScheduleEngine";
import {
  getExplicitIntentScore,
  getMatchedExplicitIntents,
  getProfilePreferenceScore,
  isEligibleForExplicitIntents,
} from "./experienceIntentEngine";

const MAX_STOPS = 5;
const MINUTES_PER_RECOMMENDED_STOP = 150;
// Un tiempo libre más largo se rellena con otro lugar compatible o se informa.
export const FREE_TIME_NOTICE_MINUTES = 120;
const NOT_FILLERS = new Set(["restaurant", "cafe", "food_route", "bar", "nightclub"]);
const FULL_DAY_MINUTES = 6 * 60;

export interface ItineraryBuildOptions {
  forecast?: WeatherForecastDay | null;
  experiences?: Experience[];
  excludedExperienceIds?: string[];
  action?: Exclude<
    ItineraryDecisionAction,
    "excluded"
  >;
}

function parseDurationMinutes(
  text?: string
): number | null {
  if (!text) return null;

  const match = text.match(/(\d+(?:[.,]\d+)?)/);

  if (!match) return null;

  const value = Number(
    match[1].replace(",", ".")
  );

  if (!Number.isFinite(value)) {
    return null;
  }

  if (/hora|hour/i.test(text)) {
    return Math.round(value * 60);
  }

  return Math.round(value);
}

function getVisitMinutes(
  experience: Experience
): number {
  const expeditionDuration =
    isExpedition(experience)
      ? parseDurationMinutes(
          experience.duration
        )
      : null;

  return Math.max(
    30,
    expeditionDuration ??
      experience.estimatedVisitMinutes ??
      90
  );
}

function getTravelMinutes(
  experience: Experience,
  previousExperience: Experience | null,
  context: ExplorerContext
): number | null {
  const transport =
    context.answers?.transport ??
    "walking";

  const from = previousExperience
    ? {
        latitude: previousExperience.latitude,
        longitude: previousExperience.longitude,
      }
    : context.location ?? null;

  if (from) {
    return estimateTravelMinutes(
      from,
      {
        latitude: experience.latitude,
        longitude: experience.longitude,
      },
      transport
    );
  }

  if (isExpedition(experience) && transport === "walking") {
    return parseDurationMinutes(
      experience.walkTime
    );
  }

  if (isExpedition(experience)) {
    const driveMinutes = parseDurationMinutes(
      experience.driveTime
    );

    if (driveMinutes === null) return null;

    return transport === "transport"
      ? driveMinutes + 10
      : driveMinutes;
  }

  return estimateTravelMinutes(
    from,
    {
      latitude: experience.latitude,
      longitude: experience.longitude,
    },
    transport
  );
}

function createSelectedDate(
  selectedDate: string,
  selectedHour: number
): Date | null {
  const match =
    selectedDate.match(
      /^(\d{4})-(\d{2})-(\d{2})$/
    );

  if (
    !match ||
    !Number.isInteger(selectedHour) ||
    selectedHour < 0 ||
    selectedHour > 23
  ) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const result = new Date(
    year,
    month - 1,
    day,
    selectedHour,
    0,
    0,
    0
  );

  if (
    result.getFullYear() !== year ||
    result.getMonth() !== month - 1 ||
    result.getDate() !== day ||
    result.getHours() !== selectedHour
  ) {
    return null;
  }

  return result;
}

function createDateAtMinute(
  reference: Date,
  minuteOfDay: number
): Date {
  const result = new Date(reference);

  result.setHours(
    0,
    minuteOfDay,
    0,
    0
  );

  return result;
}

function forecastToWeatherStatus(
  forecast: WeatherForecastDay | null
): WeatherStatus | null {
  if (!forecast) return null;

  return {
    city: forecast.city,
    condition: forecast.condition,
    temperature: Math.round(
      (forecast.temperatureMin +
        forecast.temperatureMax) /
        2
    ),
    precipitationProbabilityNext3Hours:
      forecast.precipitationProbability,
    windSpeedKmh:
      forecast.windSpeedKmh,
    isHighMountainSafe:
      forecast.isHighMountainSafe,
  };
}

function scoreExperience(
  experience: Experience,
  context: ExplorerContext
): {
  score: number;
  hasExplicitMatch: boolean;
} {
  const answers = context.answers;

  if (!answers) {
    return {
      score: 0,
      hasExplicitMatch: false,
    };
  }

  const intentRanking =
    getExplicitIntentScore(
      experience,
      answers.priorities
    );
  let score = intentRanking.score;

  if (isExpedition(experience)) {
    if (answers.companions === "family") {
      score += experience.affinity.family;
    }

    if (answers.companions === "couple") {
      score += experience.affinity.couples;
    }

    if (answers.companions === "friends") {
      score +=
        experience.affinity.backpacker;
    }

    const walkingMinutes =
      parseDurationMinutes(
        experience.walkTime
      );

    if (
      answers.transport === "walking" &&
      (walkingMinutes === null ||
        walkingMinutes > 20)
    ) {
      score -= 40;
    }

    if (
      answers.transport !== "taxi" &&
      !answers.hasCar
    ) {
      const driveMinutes =
        parseDurationMinutes(
          experience.driveTime
        );

      if (
        driveMinutes === null ||
        driveMinutes > 20
      ) {
        score -= 30;
      }
    }

    if (
      answers.budget === "budget" &&
      experience.price !== "Gratis"
    ) {
      score -= 25;
    }
  }

  score += getProfilePreferenceScore(
    experience,
    context.profile.interests
  );

  return {
    score,
    hasExplicitMatch:
      intentRanking.matchedIntents.length > 0,
  };
}

function isWetForecast(
  forecast: WeatherForecastDay,
  period: WeatherForecastPeriod | null
): boolean {
  return (
    period?.condition === "rain" ||
    period?.condition === "drizzle" ||
    period?.condition === "snow" ||
    (period?.precipitationProbability ??
      forecast.precipitationProbability) >= 40
  );
}

function getRecommendationReason(
  forecast: WeatherForecastDay | null,
  period: WeatherForecastPeriod | null,
  hasExplicitMatch: boolean,
  visitMinutes: number
): ItineraryReasonCode {
  if (visitMinutes >= FULL_DAY_MINUTES) {
    return "full-day-experience";
  }

  if (forecast === null) {
    return "weather-unknown-conservative";
  }

  if (isWetForecast(forecast, period)) {
    return "indoor-priority";
  }

  return hasExplicitMatch
    ? "interest-match"
    : "weather-compatible";
}

function getSelectedForecastPeriod(
  forecast: WeatherForecastDay | null,
  startMinutes: number
): WeatherForecastPeriod | null {
  if (!forecast?.periods) return null;

  return forecast.periods[
    getWeatherPeriodKey(startMinutes)
  ];
}

function isOutdoorSensitive(
  experience: Experience
): boolean {
  if (experience.environment) {
    return experience.environment === "outdoor";
  }

  return (
    isExpedition(experience) ||
    experience.weatherSensitivity === "high" ||
    experience.terrain === "trail" ||
    experience.terrain === "clay" ||
    experience.terrain === "mountain"
  );
}

function safetyReasonToItineraryReason(
  reason: Exclude<
    ExperienceSafetyReason,
    "inactive"
  >
): ItineraryReasonCode {
  return reason;
}

function createExclusion(
  experience: Experience,
  reasonCode: ItineraryReasonCode,
  params?: Record<
    string,
    string | number | boolean
  >
): ItineraryExclusion {
  return {
    experienceId:
      experience.experienceId,
    title: experience.title,
    explanation: {
      action: "excluded",
      reasonCode,
      params,
    },
  };
}

/**
 * Itinerary Engine v2.
 *
 * Recibe una fotografía del pronóstico ya resuelta, aplica el motor
 * neutral de seguridad, acumula traslado + visita + horarios reales
 * disponibles y devuelve razones estructuradas para UI y Hospes.
 */
export function buildItineraryPlan(
  context: ExplorerContext,
  options: ItineraryBuildOptions = {}
): ItineraryPlan | null {
  const answers = context.answers;

  if (!answers) return null;

  const selectedDate =
    createSelectedDate(
      answers.selectedDate,
      answers.selectedHour
    );

  if (!selectedDate) return null;

  const startMinutes =
    answers.selectedHour * 60;
  const endMinutes = answers.endMinutes;

  if (
    !Number.isInteger(endMinutes) ||
    endMinutes <= startMinutes ||
    endMinutes > 24 * 60
  ) {
    return null;
  }

  const availableMinutes =
    endMinutes - startMinutes;
  const stopLimit = Math.min(
    MAX_STOPS,
    Math.max(
      1,
      Math.ceil(
        availableMinutes /
          MINUTES_PER_RECOMMENDED_STOP
      )
    )
  );
  const forecast =
    options.forecast ?? null;
  const selectedForecastPeriod =
    getSelectedForecastPeriod(
      forecast,
      startMinutes
    );
  const baseWeather =
    forecastToWeatherStatus(forecast);
  const weather: WeatherStatus | null =
    forecast && baseWeather
      ? {
        ...baseWeather,
        condition:
          selectedForecastPeriod?.condition ??
          forecast.condition,
        temperature:
          selectedForecastPeriod?.temperature ??
          Math.round(
            (forecast.temperatureMin +
              forecast.temperatureMax) /
              2
          ),
        precipitationProbabilityNext3Hours:
          selectedForecastPeriod
            ?.precipitationProbability ??
          forecast.precipitationProbability,
        windSpeedKmh:
          selectedForecastPeriod?.windSpeedKmh ??
          forecast.windSpeedKmh,
      }
      : null;
  const excludedIds = new Set(
    options.excludedExperienceIds ?? []
  );
  const visitedIds = new Set(
    context.profile.visitedExperiences
  );
  const source =
    options.experiences ?? catalog;

  const relevantExperiences =
    source.filter(
      (experience) =>
        experience.isActive !== false &&
        experience.type !== "hotel" &&
        !visitedIds.has(
          experience.experienceId
        ) &&
        !excludedIds.has(
          experience.experienceId
        )
    );

  const intentCandidates =
    relevantExperiences.filter(
      (experience) =>
        isEligibleForExplicitIntents(
          experience,
          answers.priorities
        )
    );
  const scheduledCandidates =
    intentCandidates.filter(
      hasRecommendableSchedule
    );
  const scheduledIds = new Set(
    scheduledCandidates.map(
      (experience) => experience.experienceId
    )
  );
  const exclusions: ItineraryExclusion[] =
    intentCandidates
      .filter(
        (experience) =>
          !scheduledIds.has(
            experience.experienceId
          )
      )
      .map((experience) =>
        createExclusion(
          experience,
          getScheduleReadiness(experience) ===
            "variable"
            ? "schedule-variable"
            : "schedule-unverified",
          experience.type === "expedition" && experience.advancePlanning
            ? { advancePlanning: true } : undefined
        )
      );

  const safeCandidates =
    getSafeCandidates(
      scheduledCandidates,
      {
        profile: context.profile,
        weather,
        currentDate: selectedDate,
      }
    );
  const safeIds = new Set(
    safeCandidates.map(
      (experience) =>
        experience.experienceId
    )
  );
  for (const experience of
    scheduledCandidates) {
    if (safeIds.has(experience.experienceId)) {
      continue;
    }

    const reason =
      getExperienceSafetyReason(
        experience,
        weather,
        selectedDate
      );

    if (reason && reason !== "inactive") {
      exclusions.push(
        createExclusion(
          experience,
          safetyReasonToItineraryReason(
            reason
          ),
          forecast
            ? {
                precipitationProbability:
                  forecast.precipitationProbability,
                windSpeedKmh:
                  forecast.windSpeedKmh,
              }
            : undefined
        )
      );
    }
  }

  const priorities = [...new Set(answers.priorities.filter(p => p !== "surprise"))];
  const mixed = priorities.length > 1;
  const candidates = safeCandidates.map((experience, index) => ({
    experience, index,
    matches: getMatchedExplicitIntents(experience, priorities),
    ...scoreExperience(experience, context),
  })).sort((a, b) => b.score - a.score || (mixed
    ? a.experience.experienceId.localeCompare(b.experience.experienceId)
    : a.index - b.index));

  // Un solo validador para todas las simulaciones. Ningún intento fallido
  // contamina las exclusiones, los horarios ni los turnos de otro plan.
  const schedule = (ordered: typeof candidates, limit: number) => {
    const rejected: ItineraryExclusion[] = [];
    const stops: ItineraryStop[] = [];
    const usedMealSlots = new Set<MealSlot>();
    let cursor = startMinutes;
    let previousExperience: Experience | null = null;

    for (const candidate of ordered) {
      if (stops.length >= limit) {
        break;
      }

      const {
        experience,
        hasExplicitMatch,
      } =
        candidate;
      const visitMinutes =
        getVisitMinutes(experience);
      const isFullDay =
        visitMinutes >= FULL_DAY_MINUTES;
      const travelMinutes =
        getTravelMinutes(
          experience,
          previousExperience,
          context
        );

      if (travelMinutes === null) {
        rejected.push(
          createExclusion(
            experience,
            "transport-incompatible"
          )
        );
        continue;
      }

      if (isFullDay && stops.length > 0) {
        rejected.push(
          createExclusion(
            experience,
            "full-day-conflict",
            { visitMinutes }
          )
        );
        continue;
      }

      const openingWindow =
        getExperienceOpeningWindow(
          experience,
          answers.selectedDate
        );

      if (
        openingWindow.hasSchedule &&
        !openingWindow.isScheduledToday
      ) {
        rejected.push(
          createExclusion(
            experience,
            "outside-opening-hours",
            { closedToday: true }
          )
        );
        continue;
      }
      let visitStart =
        cursor + travelMinutes;
      let selectedMealSlot: MealSlot | null = null;
      let mealConstraint: string | undefined;

      if (
        experience.type === "restaurant" ||
        experience.type === "cafe" ||
        experience.type === "food_route"
      ) {
        mealConstraint = explainMealConstraint({
          experienceType: experience.type,
          earliestMinutes: visitStart,
          usedSlots: usedMealSlots,
          allowedSlots: experience.mealSlots,
          visitMinutes,
          endMinutes,
          opensAt: openingWindow.hasSchedule ? openingWindow.opensAt : 0,
          closesAt: openingWindow.hasSchedule ? openingWindow.closesAt : 24 * 60,
        });
        // No desplazar una comida fuera de su turno al esperar la apertura.
        if (openingWindow.hasSchedule) visitStart = Math.max(visitStart, openingWindow.opensAt);
        const mealWindow = findNextMealWindow(
          experience.type,
          visitStart,
          usedMealSlots,
          experience.mealSlots
        );

        if (!mealWindow) {
          rejected.push(
            createExclusion(
              experience,
              "meal-window-unavailable",
              mealConstraint ? { mealConstraint } : undefined
            )
          );
          continue;
        }

        visitStart = mealWindow.startMinutes;
        selectedMealSlot = mealWindow.slot;

        if (
          visitStart + visitMinutes >
          mealWindow.endMinutes
        ) {
          rejected.push(
            createExclusion(
              experience,
              "meal-window-unavailable",
              mealConstraint ? { mealConstraint } : undefined
            )
          );
          continue;
        }
      }

      if (
        openingWindow.hasSchedule &&
        visitStart < openingWindow.opensAt
      ) {
        visitStart = openingWindow.opensAt;
      }

      const visitEnd =
        visitStart + visitMinutes;

      if (
        openingWindow.hasSchedule &&
        (visitStart >=
          openingWindow.closesAt ||
          visitEnd >
            openingWindow.closesAt)
      ) {
        rejected.push(
          createExclusion(
            experience,
            "outside-opening-hours",
            {
              opensAt:
                openingWindow.opensAt,
              closesAt:
                openingWindow.closesAt,
            }
          )
        );
        continue;
      }

      if (visitEnd > endMinutes) {
        rejected.push(
          createExclusion(
            experience,
            "not-enough-time",
            {
              ...(mealConstraint ? { mealConstraint } : {}),
              requiredMinutes:
                visitEnd - cursor,
              remainingMinutes:
                Math.max(
                  0,
                  endMinutes - cursor
                ),
            }
          )
        );
        continue;
      }

      if (
        isOutdoorVisitAfterSunset({
          visitEndMinutes: visitEnd,
          sunset: forecast?.sunset,
          isOutdoorSensitive:
            isOutdoorSensitive(experience),
        })
      ) {
        rejected.push(
          createExclusion(
            experience,
            "after-sunset-outdoor",
            {
              endsAt: visitEnd,
              sunset:
                forecast?.sunset ?? "18:00",
            }
          )
        );
        continue;
      }

      /*
       * La seguridad también se evalúa durante el último minuto de
       * la parada. Así una actividad diurna no puede atravesar la
       * noche solo porque comenzó antes de las 18:00.
       */
      const endSafetyReason =
        getExperienceSafetyReason(
          experience,
          weather,
          createDateAtMinute(
            selectedDate,
            Math.max(
              visitStart,
              visitEnd - 1
            )
          )
        );

      if (
        endSafetyReason &&
        endSafetyReason !== "inactive"
      ) {
        rejected.push(
          createExclusion(
            experience,
            safetyReasonToItineraryReason(
              endSafetyReason
            ),
            {
              endsAt: visitEnd,
            }
          )
        );
        continue;
      }

      stops.push({
        experience,
        startMinutes: visitStart,
        endMinutes: visitEnd,
        travelMinutes,
        visitMinutes,
        explanation: {
          action:
            options.action ??
            "recommended",
          reasonCode:
            getRecommendationReason(
              forecast,
              selectedForecastPeriod,
              hasExplicitMatch,
              visitMinutes
            ),
          params: {
            priorities:
              answers.priorities.join(","),
            visitMinutes,
            ...(forecast
              ? {
                  precipitationProbability:
                    forecast.precipitationProbability,
                  windSpeedKmh:
                    forecast.windSpeedKmh,
                }
              : {}),
          },
        },
      });

      cursor = visitEnd;
      previousExperience = experience;

      if (selectedMealSlot) {
        usedMealSlots.add(selectedMealSlot);
      }

      if (isFullDay) {
        break;
      }
    }

    return { stops, rejected };
  };

  const limit = mixed ? Math.min(MAX_STOPS, Math.max(stopLimit, priorities.length)) : stopLimit;
  let result = schedule(candidates, limit);
  if (mixed) {
    // Ensayar ambos órdenes de cada par complementario. Para más de dos
    // intereses se amplía el mejor prefijo sin enumerar todas las permutaciones.
    type Candidate = typeof candidates[number];
    const matches = (route: Candidate[]) => new Set(route.flatMap(c => c.matches));
    const valid = (route: Candidate[]) => {
      const trial = schedule(route, limit);
      if (trial.stops.length !== route.length) return null;
      const coverage = matches(route).size;
      const distinct = new Set(route.map(c => c.experience.type)).size;
      const elapsed = trial.stops.at(-1)!.endMinutes - startMinutes;
      const value = route.reduce((sum, c) => sum + c.score, 0);
      const rank = [coverage, distinct, route.length, value, -elapsed];
      return { route, rank };
    };
    let best: ReturnType<typeof valid> = null;
    const wins = (a: number[], b: number[]) => {
      const different = a.findIndex((n, i) => n !== b[i]);
      return different >= 0 && a[different] > b[different];
    };
    for (const a of candidates) {
      const one = valid([a]);
      if (!one) continue;
      if (!best || wins(one.rank, best.rank)) best = one;
      for (const b of candidates) {
        if (b.experience.experienceId === a.experience.experienceId ||
            matches([a,b]).size < 2) continue;
        const pair = valid([a, b]);
        if (pair && wins(pair.rank, best.rank)) best = pair;
      }
    }
    if (best) {
      const chosen = [...best.route];
      while (chosen.length < limit && matches(chosen).size < priorities.length) {
        const covered = matches(chosen);
        const more = candidates.filter(c => c.matches.some(m => !covered.has(m)))
          .sort((a, b) => matches([...chosen,b]).size - matches([...chosen,a]).size);
        const next = more.find(c => valid([...chosen, c]));
        if (!next) break;
        chosen.push(next);
      }
      // No llenar la visita de cafés si falta la actividad cultural.
      const rest = candidates.filter(c => !chosen.includes(c));
      const remaining = matches(chosen).size < priorities.length
        ? rest.filter(c => c.matches.some(m => !matches(chosen).has(m))) : [];
      result = schedule([...chosen, ...remaining], limit);
    }
  }
  // Rellenar tiempos libres largos con lugares que ya pasaron todos los filtros
  // (interés, horario, clima y seguridad). Cada intento pasa por el mismo validador.
  const idleSpans = (planned: ItineraryStop[]) => {
    const spans: { startMinutes: number; endMinutes: number }[] = [];
    let previous = startMinutes;
    for (const stop of planned) {
      const leave = stop.startMinutes - stop.travelMinutes;
      if (leave > previous) spans.push({ startMinutes: previous, endMinutes: leave });
      previous = stop.endMinutes;
    }
    if (planned.length > 0 && endMinutes > previous) spans.push({ startMinutes: previous, endMinutes });
    return spans;
  };
  const longestIdle = (planned: ItineraryStop[]) =>
    Math.max(0, ...idleSpans(planned).map(s => s.endMinutes - s.startMinutes));
  for (let round = 0; round < MAX_STOPS && result.stops.length > 0; round++) {
    const current = longestIdle(result.stops);
    if (current < FREE_TIME_NOTICE_MINUTES || result.stops.length >= MAX_STOPS) break;
    const route = result.stops.map(stop =>
      candidates.find(c => c.experience.experienceId === stop.experience.experienceId)!);
    const used = new Set(route.map(c => c.experience.experienceId));
    let improved: typeof result | null = null;
    for (const extra of candidates) {
      // Nunca se rellena con otra comida ni con vida nocturna: solo lugares para visitar.
      if (used.has(extra.experience.experienceId) || NOT_FILLERS.has(extra.experience.type)) continue;
      for (let at = 0; at <= route.length && !improved; at++) {
        const trial = schedule([...route.slice(0, at), extra, ...route.slice(at)], MAX_STOPS);
        if (trial.stops.length === route.length + 1 && longestIdle(trial.stops) < current)
          improved = { stops: trial.stops, rejected: result.rejected };
      }
      if (improved) break;
    }
    if (!improved) break;
    result = improved;
  }
  const { stops } = result;
  const planned = new Set(stops.map(stop => stop.experience.experienceId));
  exclusions.push(...result.rejected.filter(e => !planned.has(e.experienceId)));
  const freeTime = idleSpans(stops).filter(s => s.endMinutes - s.startMinutes >= FREE_TIME_NOTICE_MINUTES);
  return {
    selectedDate: answers.selectedDate,
    selectedHour: answers.selectedHour,
    endMinutes,
    availableMinutes,
    totalDurationMinutes:
      stops.length > 0
        ? stops[
            stops.length - 1
          ].endMinutes - startMinutes
        : 0,
    forecast: forecast
      ? { ...forecast }
      : null,
    selectedForecastPeriod:
      selectedForecastPeriod
        ? { ...selectedForecastPeriod }
        : null,
    stops,
    exclusions,
    ...(freeTime.length ? { freeTime } : {}),
  };
}

/**
 * Adaptador temporal para consumidores legacy. La interfaz nueva debe
 * usar buildItineraryPlan para conservar horarios y explicaciones.
 */
export function buildItinerary(
  context: ExplorerContext
): Experience[] {
  return (
    buildItineraryPlan(context)?.stops.map(
      (stop) => stop.experience
    ) ?? []
  );
}
