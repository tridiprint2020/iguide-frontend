import assert from "node:assert/strict";
import { after, before, test } from "node:test";

import { createServer } from "vite";
import { FIXTURE_V1_X8B } from "./fixtures/itinerary-v1-x8b.mjs";

let server;
let buildItineraryPlan;
let canCompleteVisitNow;
let catalog;
let getRecommendations;
let getProfilePreferenceScore;
let getExperienceOpeningWindow;
let getExperienceOpeningStatus;
let getExperienceScheduleLabel;
let getScheduleReadiness;
let hasRecommendableSchedule;
let isWetRisky;
let loadSavedItineraries;
let nightclubs;
let saveItineraryPlan;
let storage;

const STORAGE_KEY = "iguide.saved-itineraries.v1";

function useWorkingStorage() {
  storage = new Map();
  globalThis.localStorage = {
    getItem: (key) => storage.get(key) ?? null,
    setItem: (key, value) =>
      storage.set(key, String(value)),
  };
}

const profile = {
  name: "Fixture X8b",
  firstVisit: true,
  returnPointOnboardingComplete: true,
  travelMode: "solo",
  interests: [],
  level: 1,
  experience: 0,
  visitedExperiences: [],
  achievements: [],
  favorites: [],
};

const forecast = {
  date: "2026-08-31",
  city: "Huancayo",
  condition: "cloudy",
  temperatureMin: 6,
  temperatureMax: 24,
  precipitationProbability: 6,
  windSpeedKmh: 8,
  isHighMountainSafe: true,
  sunrise: "2026-08-31T06:02",
  sunset: "2026-08-31T17:52",
  periods: {
    morning: {
      hour: 9,
      temperature: 14,
      apparentTemperature: 13,
      condition: "cloudy",
      precipitationProbability: 3,
      windSpeedKmh: 5,
    },
    afternoon: {
      hour: 15,
      temperature: 24,
      apparentTemperature: 23,
      condition: "cloudy",
      precipitationProbability: 6,
      windSpeedKmh: 8,
    },
    night: {
      hour: 21,
      temperature: 12,
      apparentTemperature: 10,
      condition: "cloudy",
      precipitationProbability: 8,
      windSpeedKmh: 6,
    },
  },
};

before(async () => {
  useWorkingStorage();
  Object.defineProperty(globalThis, "navigator", {
    configurable: true,
    value: { language: "es-PE" },
  });
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: {
      documentElement: { lang: "es" },
    },
  });
  server = await createServer({
    appType: "custom",
    logLevel: "silent",
    server: { middlewareMode: true },
  });
  ({ buildItineraryPlan } =
    await server.ssrLoadModule(
      "/src/engine/itineraryEngine.ts"
    ));
  ({ catalog } = await server.ssrLoadModule(
    "/src/data/catalog/index.ts"
  ));
  ({ getRecommendations } =
    await server.ssrLoadModule(
      "/src/engine/recommendationEngine.ts"
    ));
  ({ getProfilePreferenceScore } =
    await server.ssrLoadModule(
      "/src/engine/experienceIntentEngine.ts"
    ));
  ({
    canCompleteVisitNow,
    getExperienceOpeningWindow,
    getExperienceOpeningStatus,
    getExperienceScheduleLabel,
    getScheduleReadiness,
    hasRecommendableSchedule,
  } = await server.ssrLoadModule(
    "/src/engine/experienceScheduleEngine.ts"
  ));
  ({ nightclubs } = await server.ssrLoadModule(
    "/src/data/experiences/nightclubs/nightclubs.ts"
  ));
  ({ isWetRisky } = await server.ssrLoadModule(
    "/src/engine/experienceSafetyEngine.ts"
  ));
  ({
    loadSavedItineraries,
    saveItineraryPlan,
  } = await server.ssrLoadModule(
    "/src/engine/itineraryPersistenceEngine.ts"
  ));
});

after(async () => {
  await server?.close();
});

test("gastronomía usa franjas de comida y deja de encadenar seis restaurantes", () => {
  const plan = buildItineraryPlan(
    {
      profile,
      answers: {
        selectedDate: "2026-08-31",
        selectedHour: 9,
        endMinutes: 21 * 60,
        priorities: ["gastronomy"],
        transport: "taxi",
      },
    },
    { forecast, experiences: catalog }
  );

  assert.ok(plan);
  const restaurants = plan.stops.filter(
    (stop) => stop.experience.type === "restaurant"
  );
  assert.ok(
    restaurants.length <= 2,
    `${restaurants.length} restaurantes`
  );
  assert.ok(plan.stops.length <= 5);
  assert.equal(plan.endMinutes, 21 * 60);
  assert.equal(plan.availableMinutes, 12 * 60);
});

test("la hora de término es un límite duro y no una sugerencia", () => {
  const plan = buildItineraryPlan(
    {
      profile,
      answers: {
        selectedDate: "2026-08-31",
        selectedHour: 15,
        endMinutes: 18 * 60,
        priorities: ["surprise"],
        transport: "walking",
      },
    },
    { forecast, experiences: catalog }
  );

  assert.ok(plan);
  assert.ok(
    plan.stops.every(
      (stop) => stop.endMinutes <= 18 * 60
    )
  );
  assert.equal(plan.availableMinutes, 180);
  assert.ok(plan.stops.length <= 2);
  assert.equal(
    plan.selectedForecastPeriod?.hour,
    15
  );
});

test("las paradas urbanas consecutivas calculan traslados variables por coordenadas", () => {
  const urban = catalog.filter(
    (experience) =>
      !["expedition", "hotel"].includes(
        experience.type
      )
  );
  const plan = buildItineraryPlan(
    {
      profile,
      answers: {
        selectedDate: "2026-08-31",
        selectedHour: 9,
        endMinutes: 18 * 60,
        priorities: ["surprise"],
        transport: "walking",
      },
    },
    { forecast, experiences: urban }
  );

  assert.ok(plan);
  assert.ok(plan.stops.length >= 2);
  const afterFirst = plan.stops
    .slice(1)
    .map((stop) => stop.travelMinutes);
  assert.ok(
    afterFirst.some((minutes) => minutes !== 15),
    JSON.stringify(afterFirst)
  );
});

test("una mañana lluviosa reutiliza seguridad y excluye terrenos sensibles con razón", () => {
  const rainyMorning = {
    ...forecast,
    precipitationProbability: 85,
    periods: {
      ...forecast.periods,
      morning: {
        ...forecast.periods.morning,
        condition: "rain",
        precipitationProbability: 85,
      },
    },
  };
  const plan = buildItineraryPlan(
    {
      profile,
      answers: {
        selectedDate: "2026-08-31",
        selectedHour: 9,
        endMinutes: 12 * 60,
        priorities: ["surprise"],
        transport: "walking",
      },
    },
    {
      forecast: rainyMorning,
      experiences: catalog,
    }
  );

  assert.ok(plan);
  assert.ok(
    plan.exclusions.some(
      (item) =>
        item.explanation.reasonCode ===
        "weather-wet-risk"
    )
  );
  assert.ok(
    plan.stops.every(
      (stop) => !isWetRisky(stop.experience)
    )
  );
});

test("sin pronóstico el itinerario conserva la política prudente", () => {
  const plan = buildItineraryPlan(
    {
      profile,
      answers: {
        selectedDate: "2026-10-20",
        selectedHour: 15,
        endMinutes: 18 * 60,
        priorities: ["surprise"],
        transport: "walking",
      },
    },
    {
      forecast: null,
      experiences: catalog,
    }
  );

  assert.ok(plan);
  assert.ok(
    plan.exclusions.some(
      (item) =>
        item.explanation.reasonCode ===
        "weather-unknown-risk"
    )
  );
  assert.ok(
    plan.stops.every(
      (stop) => !isWetRisky(stop.experience)
    )
  );
});

test("guardar confirma por lectura posterior y conserva un plan V1 anterior", () => {
  useWorkingStorage();
  storage.set(
    STORAGE_KEY,
    JSON.stringify([
      {
        id: "fixture-v1-x8b",
        savedAt: 1,
        snapshot: FIXTURE_V1_X8B,
      },
    ])
  );

  const plan = buildItineraryPlan(
    {
      profile,
      answers: {
        selectedDate: "2026-08-31",
        selectedHour: 15,
        endMinutes: 19 * 60,
        priorities: ["photography", "culture"],
        transport: "walking",
      },
    },
    { forecast, experiences: catalog }
  );

  assert.ok(plan);
  const saved = saveItineraryPlan(plan, {
    priorities: ["photography", "culture"],
    transport: "walking",
  });
  const reloaded = loadSavedItineraries();

  assert.equal(reloaded[0].id, saved.id);
  assert.ok(
    reloaded.some(
      (item) => item.id === "fixture-v1-x8b"
    )
  );
  assert.equal(
    reloaded.find(
      (item) => item.id === "fixture-v1-x8b"
    )?.snapshot.schemaVersion,
    2
  );
});

test("guardar falla si el navegador ignora la escritura", () => {
  globalThis.localStorage = {
    getItem: () => null,
    setItem: () => undefined,
  };

  const plan = buildItineraryPlan(
    {
      profile,
      answers: {
        selectedDate: "2026-08-31",
        selectedHour: 15,
        endMinutes: 19 * 60,
        priorities: ["surprise"],
        transport: "walking",
      },
    },
    { forecast, experiences: catalog }
  );

  assert.ok(plan);
  assert.throws(
    () =>
      saveItineraryPlan(plan, {
        priorities: ["surprise"],
        transport: "walking",
      }),
    /verify/i
  );

  useWorkingStorage();
});

test("comer local es un contrato duro y nunca recomienda el Cerrito", () => {
  const cerrito = catalog.find(
    (experience) =>
      experience.experienceId === "EXP-0003"
  );
  const polleria = catalog.find(
    (experience) =>
      experience.experienceId === "RES-0012"
  );

  assert.ok(cerrito);
  assert.ok(polleria);

  const plan = buildItineraryPlan(
    {
      profile,
      location: {
        latitude: polleria.latitude,
        longitude: polleria.longitude,
      },
      answers: {
        selectedDate: "2026-09-13",
        selectedHour: 11,
        endMinutes: 14 * 60,
        priorities: ["gastronomy"],
        transport: "walking",
      },
    },
    {
      forecast,
      experiences: [cerrito, polleria],
    }
  );

  assert.ok(plan);
  assert.deepEqual(
    plan.stops.map(
      (stop) => stop.experience.experienceId
    ),
    ["RES-0012"]
  );
  assert.equal(
    plan.stops[0].explanation.reasonCode,
    "interest-match"
  );
});

test("sin comida válida Hospes devuelve un plan vacío en vez de inventar afinidad", () => {
  const cerrito = catalog.find(
    (experience) =>
      experience.experienceId === "EXP-0003"
  );

  assert.ok(cerrito);

  const plan = buildItineraryPlan(
    {
      profile,
      answers: {
        selectedDate: "2026-09-13",
        selectedHour: 11,
        endMinutes: 14 * 60,
        priorities: ["gastronomy"],
        transport: "walking",
      },
    },
    { forecast, experiences: [cerrito] }
  );

  assert.ok(plan);
  assert.equal(plan.stops.length, 0);
});

test("historia y cultura reconoce la identidad cultural sin aceptar un mirador", () => {
  const cerrito = catalog.find(
    (experience) =>
      experience.experienceId === "EXP-0003"
  );
  const parque = catalog.find(
    (experience) =>
      experience.experienceId === "EXP-0004"
  );

  assert.ok(cerrito);
  assert.ok(parque);

  const plan = buildItineraryPlan(
    {
      profile,
      answers: {
        selectedDate: "2026-09-13",
        selectedHour: 9,
        endMinutes: 14 * 60,
        priorities: ["culture"],
        transport: "walking",
      },
    },
    { forecast, experiences: [cerrito, parque] }
  );

  assert.ok(plan);
  assert.deepEqual(
    plan.stops.map(
      (stop) => stop.experience.experienceId
    ),
    ["EXP-0004"]
  );
});

test("el motor general usa el mismo contrato duro de comer local", () => {
  const recommendations = getRecommendations({
    profile,
    answers: {
      selectedDate: "2026-09-13",
      selectedHour: 11,
      endMinutes: 14 * 60,
      priorities: ["gastronomy"],
      transport: "walking",
    },
  });

  assert.ok(recommendations.length > 0);
  assert.ok(
    recommendations.every((experience) =>
      ["restaurant", "cafe", "food_route"].includes(
        experience.type
      )
    )
  );
});

test("la afinidad gastronómica legacy no convierte una expedición en comida", () => {
  const cerrito = catalog.find(
    (experience) =>
      experience.experienceId === "EXP-0003"
  );
  const polleria = catalog.find(
    (experience) =>
      experience.experienceId === "RES-0012"
  );

  assert.ok(cerrito);
  assert.ok(polleria);
  assert.equal(
    getProfilePreferenceScore(
      cerrito,
      ["gastronomy"]
    ),
    0
  );
  assert.ok(
    getProfilePreferenceScore(
      polleria,
      ["gastronomy"]
    ) > 0
  );
});

test("vida nocturna y artesanía respetan categorías exactas", () => {
  const contracts = [
    {
      priority: "nightlife",
      acceptedTypes: ["bar", "nightclub"],
      selectedHour: 19,
    },
    {
      priority: "crafts",
      acceptedTypes: ["craft"],
      selectedHour: 10,
    },
  ];

  for (const contract of contracts) {
    const recommendations = getRecommendations({
      profile,
      answers: {
        selectedDate: "2026-09-13",
        selectedHour: contract.selectedHour,
        endMinutes: 21 * 60,
        priorities: [contract.priority],
        transport: "walking",
      },
    });

    assert.ok(
      recommendations.length > 0,
      contract.priority
    );
    assert.ok(
      recommendations.every((experience) =>
        contract.acceptedTypes.includes(
          experience.type
        )
      ),
      contract.priority
    );
  }

  const festivals = getRecommendations({
    profile,
    answers: {
      selectedDate: "2026-09-13",
      selectedHour: 19,
      endMinutes: 21 * 60,
      priorities: ["festivals"],
      transport: "walking",
    },
  });
  assert.deepEqual(festivals, []);
});

test("vida nocturna lluviosa conserva Cava, Galileo y Azotea porque son interiores", () => {
  const rainyNight = {
    ...forecast,
    condition: "rain",
    precipitationProbability: 80,
    periods: {
      ...forecast.periods,
      night: {
        ...forecast.periods.night,
        condition: "rain",
        precipitationProbability: 80,
      },
    },
  };
  const plan = buildItineraryPlan(
    {
      profile,
      location: {
        latitude: -12.068018431794457,
        longitude: -75.20950274213135,
      },
      answers: {
        selectedDate: "2026-09-13",
        selectedHour: 18,
        endMinutes: 24 * 60,
        priorities: ["nightlife"],
        transport: "walking",
      },
    },
    { forecast: rainyNight, experiences: catalog }
  );

  assert.ok(plan);
  assert.deepEqual(
    plan.stops.map(
      (stop) => stop.experience.experienceId
    ),
    ["BAR-0001", "BAR-0002", "BAR-0003"]
  );
  // Imaginarte ya es un bar (22/12/2026) y los domingos cierra: se descarta con razón clara.
  assert.deepEqual(
    plan.exclusions.map((item) => [
      item.experienceId,
      item.explanation.reasonCode,
    ]),
    [["CAF-0103", "outside-opening-hours"]]
  );
});

test("los descartes pertenecen únicamente a la intención elegida", () => {
  const rainyNight = {
    ...forecast,
    condition: "rain",
    precipitationProbability: 80,
    periods: {
      ...forecast.periods,
      night: {
        ...forecast.periods.night,
        condition: "rain",
        precipitationProbability: 80,
      },
    },
  };
  const plan = buildItineraryPlan(
    {
      profile,
      answers: {
        selectedDate: "2026-09-13",
        selectedHour: 19,
        endMinutes: 21 * 60,
        priorities: ["nightlife"],
        transport: "walking",
      },
    },
    { forecast: rainyNight, experiences: catalog }
  );

  assert.ok(plan);
  const byId = new Map(
    catalog.map((experience) => [
      experience.experienceId,
      experience,
    ])
  );
  assert.ok(
    plan.exclusions.every((item) =>
      ["bar", "nightclub"].includes(
        byId.get(item.experienceId)?.type
      )
    )
  );
});

test("El San queda eliminado y los tres nightclubs aprobados entran recomendables", () => {
  assert.equal(
    catalog.some(
      (experience) =>
        experience.experienceId === "EVE-0001" ||
        experience.slug === "el-san"
    ),
    false
  );
  assert.ok(Array.isArray(nightclubs));
  assert.equal(nightclubs.length, 3);
  assert.ok(
    nightclubs.every(
      (experience) =>
        experience.isActive === true &&
        experience.type === "nightclub"
    )
  );
  assert.deepEqual(
    nightclubs.map(
      (experience) => experience.experienceId
    ),
    ["NGT-0001", "NGT-0002", "NGT-0003"]
  );
  assert.ok(
    nightclubs.every((experience) =>
      catalog.some(
        (candidate) =>
          candidate.experienceId ===
          experience.experienceId
      )
    )
  );
  assert.ok(
    nightclubs.every(
      (experience) =>
        getScheduleReadiness(experience) ===
        "ready"
    )
  );
});

test("Taj Mahal, Insomnio y Mr. Juerga conservan los datos operativos verificados", () => {
  const expected = [
    {
      id: "NGT-0001",
      coordinates: [
        -12.075932451832939,
        -75.21127489404162,
      ],
      days: [5, 6],
      opensAt: "22:00",
      closesAt: "04:00",
      averagePricePen: 100,
      verifiedAt: "2026-12-22",
    },
    {
      id: "NGT-0002",
      coordinates: [
        -12.073339811248584,
        -75.20938519728494,
      ],
      days: [5, 6],
      opensAt: "19:00",
      closesAt: "04:00",
      averagePricePen: 150,
      verifiedAt: "2026-12-22",
    },
    {
      id: "NGT-0003",
      coordinates: [
        -12.068115087022154,
        -75.2146304854011,
      ],
      days: [0, 1, 2, 3, 4, 5, 6],
      opensAt: "18:00",
      closesAt: "04:00",
      averagePricePen: 150,
      verifiedAt: "2026-08-28",
    },
  ];

  for (const item of expected) {
    const experience = nightclubs.find(
      (candidate) =>
        candidate.experienceId === item.id
    );

    assert.ok(experience, item.id);
    assert.deepEqual(
      [experience.latitude, experience.longitude],
      item.coordinates
    );
    assert.deepEqual(experience.weeklySchedule, {
      days: item.days,
      opensAt: item.opensAt,
      closesAt: item.closesAt,
      closedOnHolidays: false,
    });
    assert.equal(experience.environment, "indoor");
    assert.equal(experience.estimatedVisitMinutes, 180);
    assert.equal(
      experience.averagePricePen,
      item.averagePricePen
    );
    assert.deepEqual(
      experience.paymentMethods,
      ["cash", "yape", "card"]
    );
    assert.equal(experience.admissionRequired, true);
    assert.equal(
      typeof experience.hospesTip,
      "string"
    );
    assert.ok(experience.hospesTip.length > 0);
    assert.equal(
      experience.operationalVerification?.verifiedAt,
      item.verifiedAt
    );
  }
});

test("un turno nocturno sigue abierto después de medianoche si comenzó el día anterior", () => {
  const tajMahal = nightclubs.find(
    (experience) =>
      experience.experienceId === "NGT-0001"
  );
  const insomnio = nightclubs.find(
    (experience) =>
      experience.experienceId === "NGT-0002"
  );

  assert.ok(tajMahal);
  assert.ok(insomnio);

  // Sábado 00:00 todavía pertenece al turno del viernes de Taj Mahal (22:00–04:00).
  assert.equal(
    canCompleteVisitNow(
      tajMahal,
      new Date(2026, 8, 19, 0, 0)
    ),
    true
  );
  // Lunes 00:00 ya no: Taj Mahal no abre los domingos (confirmado 22/12/2026).
  assert.equal(
    getExperienceOpeningStatus(tajMahal, new Date(2026, 8, 14, 0, 0)).isOpen,
    false
  );

  // Domingo 00:30 todavía pertenece al turno sabatino de Insomnio.
  assert.equal(
    canCompleteVisitNow(
      insomnio,
      new Date(2026, 8, 20, 0, 30)
    ),
    true
  );

  // Jueves 00:30 aún no pertenece al turno del jueves: el miércoles cerró.
  assert.equal(
    canCompleteVisitNow(
      insomnio,
      new Date(2026, 8, 17, 0, 30)
    ),
    false
  );
});

test("feriados cierran Polares en ficha, recomendación e itinerario", () => {
  const polares = catalog.find((item) => item.experienceId === "CAF-0102");
  assert.ok(polares);
  for (const selectedDate of ["2026-04-02", "2026-04-03", "2026-07-28", "2026-12-25"]) {
    const [year, month, day] = selectedDate.split("-").map(Number);
    const date = new Date(year, month - 1, day, 15);
    assert.equal(getExperienceOpeningStatus(polares, date).isOpen, false, selectedDate);
    assert.equal(canCompleteVisitNow(polares, date), false, selectedDate);
    const context = { profile, answers: { selectedDate, selectedHour: 15,
      endMinutes: 18 * 60, priorities: ["gastronomy"], transport: "walking" } };
    assert.deepEqual(getRecommendations(context, { experiences: [polares] }), []);
    const plan = buildItineraryPlan(context, { forecast, experiences: [polares] });
    assert.ok(plan);
    assert.equal(plan.stops.length, 0);
    assert.equal(plan.exclusions[0]?.explanation.reasonCode, "outside-opening-hours");
  }
  assert.equal(canCompleteVisitNow(polares, new Date(2026, 8, 15, 15)), true);
  const serranita = catalog.find((item) => item.experienceId === "CAF-0101");
  assert.ok(serranita);
  assert.equal(canCompleteVisitNow(serranita, new Date(2026, 6, 28, 15)), true);
});

test("al llegar la hora exacta de cierre la ficha ya no dice abierto", () => {
  const taj = nightclubs.find((item) => item.experienceId === "NGT-0001");
  assert.ok(taj);
  assert.equal(getExperienceOpeningStatus(taj, new Date(2026, 8, 20, 3, 59)).isOpen, true);
  assert.equal(getExperienceOpeningStatus(taj, new Date(2026, 8, 20, 4, 0)).isOpen, false);
});

test("un turno que cierra feriados no atraviesa el día cerrado ni revive al siguiente", () => {
  const base = nightclubs.find((item) => item.experienceId === "NGT-0003");
  assert.ok(base);
  const club = { ...base, weeklySchedule: { ...base.weeklySchedule, closedOnHolidays: true } };
  assert.equal(canCompleteVisitNow(club, new Date(2026, 6, 27, 21)), true);
  assert.equal(canCompleteVisitNow(club, new Date(2026, 6, 27, 22)), false);
  assert.equal(getExperienceOpeningWindow(club, "2026-07-27").closesAt, 1440);
  assert.equal(getExperienceOpeningStatus(club, new Date(2026, 6, 28, 0)).isOpen, false);
  assert.equal(getExperienceOpeningStatus(club, new Date(2026, 6, 30, 1)).isOpen, false);
  assert.equal(canCompleteVisitNow(club, new Date(2026, 6, 30, 21)), true);
});

test("Imaginarte respeta ambos cierres de atención y el domingo cerrado", () => {
  const place = catalog.find(experience => experience.slug === "imaginarte");
  assert.ok(place);
  assert.equal(place.listingStatus, "pilot_partner");
  assert.equal(place.type, "bar", "bar artesanal, no cultural (22/12/2026)");
  assert.equal(place.placeCategory, undefined);
  assert.equal(place.certificationRadiusMeters, 20);
  assert.equal(place.reservationRequired, false);
  assert.equal(place.admissionRequired, false);
  assert.equal(place.admissionFee, 0);
  assert.deepEqual([place.latitude, place.longitude], [-12.050103736925946, -75.19981733542967]);
  assert.equal(getExperienceScheduleLabel(place), "Lun–Jue · 14:00–21:00 · Vie–Sáb · 14:00–22:00 · Dom · cerrado");

  // Del lunes 30 de noviembre al domingo 6 de diciembre.
  for (const [date, closingHour] of [
    ["2026-11-30", 21], ["2026-12-01", 21], ["2026-12-02", 21], ["2026-12-03", 21],
    ["2026-12-04", 22], ["2026-12-05", 22],
  ]) {
    assert.deepEqual(getExperienceOpeningWindow(place, date), {
      hasSchedule: true, isScheduledToday: true, opensAt: 14 * 60, closesAt: closingHour * 60,
    });
    assert.equal(getExperienceOpeningStatus(place, new Date(`${date}T13:59:00`)).isOpen, false);
    assert.equal(getExperienceOpeningStatus(place, new Date(`${date}T14:00:00`)).isOpen, true);
    assert.equal(getExperienceOpeningStatus(place, new Date(`${date}T${closingHour - 1}:59:00`)).isOpen, true);
    assert.equal(getExperienceOpeningStatus(place, new Date(`${date}T${closingHour}:00:00`)).isOpen, false);
  }
  assert.equal(getExperienceOpeningWindow(place, "2026-12-06").isScheduledToday, false);
  assert.equal(getExperienceOpeningStatus(place, new Date("2026-12-06T00:01:00")).isOpen, false);
  assert.equal(canCompleteVisitNow(place, new Date("2026-12-06T15:00:00")), false);
});

test("la madrugada conserva el cierre del turno anterior cuando el siguiente tiene otro horario", () => {
  const venue = { type: "cafe", weeklySchedule: {
    days: [4], opensAt: "20:00", closesAt: "02:00",
    additionalPeriods: [{ days: [5], opensAt: "14:00", closesAt: "22:00" }],
  } };
  assert.equal(getExperienceOpeningStatus(venue, new Date("2026-12-04T01:59:00")).isOpen, true);
  assert.equal(getExperienceOpeningStatus(venue, new Date("2026-12-04T02:00:00")).isOpen, false);
  assert.equal(getExperienceOpeningStatus(venue, new Date("2026-12-04T14:00:00")).isOpen, true);
  assert.equal(getExperienceOpeningStatus(venue, new Date("2026-12-05T01:00:00")).isOpen, false);
});

test("todos los candidatos activos declaran su relación con clima y ambiente", () => {
  const candidates = catalog.filter(
    (experience) => experience.type !== "hotel"
  );
  const incomplete = candidates
    .filter(
      (experience) =>
        !experience.environment ||
        !experience.weatherSensitivity
    )
    .map((experience) => experience.title);

  assert.deepEqual(incomplete, []);
});

test("24:00 es un cierre válido y no convierte T'ika en un local sin horario", () => {
  const tika = catalog.find(
    (experience) =>
      experience.experienceId === "CAF-0003"
  );

  assert.ok(tika);
  assert.deepEqual(
    getExperienceOpeningWindow(
      tika,
      "2026-09-13"
    ),
    {
      hasSchedule: true,
      isScheduledToday: true,
      opensAt: 11 * 60,
      closesAt: 24 * 60,
    }
  );
});

test("La Serranita y Polares usan los horarios y puertas verificados por el Fundador", () => {
  const expected = [
    {
      id: "CAF-0101",
      coordinates: [
        -12.067779937071837,
        -75.20962107923576,
      ],
      opensAt: "09:00",
      closesAt: "21:00",
      closedOnHolidays: false,
      verifiedAt: "2026-09-08",
    },
    {
      id: "CAF-0102",
      coordinates: [
        -12.062358635910979,
        -75.20661775767118,
      ],
      opensAt: "11:00",
      closesAt: "18:30",
      closedOnHolidays: true,
      verifiedAt: "2026-08-28",
    },
  ];

  for (const item of expected) {
    const experience = catalog.find(
      (candidate) =>
        candidate.experienceId === item.id
    );
    assert.ok(experience, item.id);
    assert.deepEqual(
      [experience.latitude, experience.longitude],
      item.coordinates
    );
    assert.deepEqual(experience.weeklySchedule, {
      days: [0, 1, 2, 3, 4, 5, 6],
      opensAt: item.opensAt,
      closesAt: item.closesAt,
      closedOnHolidays: item.closedOnHolidays,
    });
    assert.equal(experience.estimatedVisitMinutes, 60);
    assert.equal(experience.environment, "indoor");
    assert.equal(
      experience.operationalVerification?.verifiedAt,
      item.verifiedAt
    );
    assert.equal(
      hasRecommendableSchedule(experience),
      true,
      item.id
    );
  }
});

test("las temporadas están estructuradas, pero fiestas sin punto y hora fijos siguen informativas", () => {
  const expected = [
    {
      id: "FES-0001",
      start: { month: 7, day: 24 },
      end: { month: 9, endOfMonth: true },
      locationScope: "citywide",
      rainPolicy: "continues",
      visitMinutes: 300,
    },
    {
      id: "FES-0002",
      start: { month: 6, day: 1 },
      end: { month: 6, day: 7 },
      locationScope: "citywide",
      rainPolicy: "continues",
      visitMinutes: 360,
    },
    {
      id: "FES-0003",
      start: { month: 2, day: 13 },
      end: { month: 2, endOfMonth: true },
      locationScope: "route-and-citywide",
      rainPolicy: "continues",
      visitMinutes: 300,
    },
  ];

  for (const item of expected) {
    const experience = catalog.find(
      (candidate) =>
        candidate.experienceId === item.id
    );
    assert.ok(experience, item.id);
    assert.equal(experience.type, "festival");
    assert.deepEqual(
      experience.annualSchedule?.start,
      item.start
    );
    assert.deepEqual(
      experience.annualSchedule?.end,
      item.end
    );
    assert.equal(
      experience.annualSchedule?.timing.kind,
      "variable"
    );
    assert.equal(
      experience.annualSchedule?.locationScope,
      item.locationScope
    );
    assert.equal(
      experience.annualSchedule?.rainPolicy,
      item.rainPolicy
    );
    assert.equal(
      experience.estimatedVisitMinutes,
      item.visitMinutes
    );
    assert.equal(
      getScheduleReadiness(experience),
      "variable"
    );
    assert.equal(
      hasRecommendableSchedule(experience),
      false
    );
  }

  const plan = buildItineraryPlan(
    {
      profile,
      answers: {
        selectedDate: "2026-09-13",
        selectedHour: 9,
        endMinutes: 14 * 60,
        priorities: ["festivals"],
        transport: "walking",
      },
    },
    { forecast, experiences: catalog }
  );

  assert.ok(plan);
  assert.equal(plan.stops.length, 0);
  assert.ok(
    plan.exclusions.length > 0 &&
      plan.exclusions.every(
        (item) =>
          item.explanation.reasonCode ===
          "schedule-variable"
      )
  );
});

test("una festividad futura con fecha, hora y recorrido fijos puede entrar solo en temporada", () => {
  const baseFestival = catalog.find(
    (candidate) =>
      candidate.experienceId === "FES-0003"
  );
  assert.ok(baseFestival);
  assert.equal(baseFestival.type, "festival");

  const fixedFestival = {
    ...baseFestival,
    annualSchedule: {
      recursAnnually: true,
      start: { month: 2, day: 13 },
      end: { month: 2, day: 13 },
      timing: { kind: "all-day" },
      locationScope: "route",
      locationDescription:
        "Recorrido anual confirmado.",
      rainPolicy: "continues",
    },
  };

  assert.equal(
    getScheduleReadiness(fixedFestival),
    "ready"
  );
  assert.deepEqual(
    getExperienceOpeningWindow(
      fixedFestival,
      "2027-02-13"
    ),
    {
      hasSchedule: true,
      isScheduledToday: true,
      opensAt: 0,
      closesAt: 24 * 60,
    }
  );
  assert.equal(
    getExperienceOpeningWindow(
      fixedFestival,
      "2027-02-14"
    ).isScheduledToday,
    false
  );
});

test("el motor general comparte clima, horario y cercanía con Hospes", () => {
  const rainyWeather = {
    city: "Huancayo",
    condition: "rain",
    temperature: 12,
    precipitationProbabilityNext3Hours: 80,
    windSpeedKmh: 4,
    isHighMountainSafe: true,
  };
  const recommendations = getRecommendations(
    {
      profile,
      location: {
        latitude: -12.069724748253861,
        longitude: -75.21269449551589,
      },
      answers: {
        selectedDate: "2026-09-13",
        selectedHour: 19,
        endMinutes: 23 * 60,
        priorities: ["nightlife"],
        transport: "walking",
      },
    },
    {
      weather: rainyWeather,
      experiences: catalog,
    }
  );

  assert.deepEqual(
    recommendations.map(
      (experience) => experience.experienceId
    ),
    ["BAR-0002", "NGT-0003", "BAR-0003", "BAR-0001"]
  );

  const dryRecommendations = getRecommendations(
    {
      profile,
      answers: {
        selectedDate: "2026-09-13",
        selectedHour: 19,
        endMinutes: 23 * 60,
        priorities: ["nightlife"],
        transport: "walking",
      },
    },
    {
      weather: {
        ...rainyWeather,
        condition: "sunny",
        precipitationProbabilityNext3Hours: 0,
      },
      experiences: catalog,
    }
  );
  assert.deepEqual(
    dryRecommendations.map(
      (experience) => experience.experienceId
    ),
    ["BAR-0001", "BAR-0002", "BAR-0003", "NGT-0003"]
  );

  const saturdayRecommendations = getRecommendations(
    {
      profile,
      answers: {
        selectedDate: "2026-09-19",
        selectedHour: 21,
        endMinutes: 24 * 60,
        priorities: ["nightlife"],
        transport: "walking",
      },
    },
    {
      weather: {
        ...rainyWeather,
        condition: "sunny",
        precipitationProbabilityNext3Hours: 0,
      },
      experiences: catalog,
    }
  );
  assert.deepEqual(
    saturdayRecommendations
      .filter(
        (experience) =>
          experience.type === "nightclub"
      )
      .map(
        (experience) =>
          experience.experienceId
      ),
    ["NGT-0002", "NGT-0003"]
  );

  const cava = catalog.find(
    (experience) =>
      experience.experienceId === "BAR-0001"
  );
  const galileo = catalog.find(
    (experience) =>
      experience.experienceId === "BAR-0002"
  );
  assert.ok(cava);
  assert.ok(galileo);
  assert.equal(
    canCompleteVisitNow(
      cava,
      new Date(2026, 8, 13, 20, 30)
    ),
    false
  );
  assert.equal(
    canCompleteVisitNow(
      galileo,
      new Date(2026, 8, 13, 20, 30)
    ),
    true
  );
});

test("Sorpréndeme explica compatibilidad y no finge coincidencia de interés", () => {
  const cerrito = catalog.find(
    (experience) =>
      experience.experienceId === "EXP-0003"
  );

  assert.ok(cerrito);

  const plan = buildItineraryPlan(
    {
      profile,
      answers: {
        selectedDate: "2026-09-13",
        selectedHour: 9,
        endMinutes: 12 * 60,
        priorities: ["surprise"],
        transport: "walking",
      },
    },
    { forecast, experiences: [cerrito] }
  );

  assert.ok(plan);
  assert.equal(plan.stops.length, 1);
  assert.equal(
    plan.stops[0].explanation.reasonCode,
    "weather-compatible"
  );
});

test("la ubicación conocida calcula también el primer traslado de una expedición", () => {
  const cerrito = catalog.find(
    (experience) =>
      experience.experienceId === "EXP-0003"
  );

  assert.ok(cerrito);

  const withLocation = buildItineraryPlan(
    {
      profile,
      location: {
        latitude: cerrito.latitude,
        longitude: cerrito.longitude,
      },
      answers: {
        selectedDate: "2026-09-13",
        selectedHour: 9,
        endMinutes: 12 * 60,
        priorities: ["photography"],
        transport: "walking",
      },
    },
    { forecast, experiences: [cerrito] }
  );
  const withoutLocation = buildItineraryPlan(
    {
      profile,
      answers: {
        selectedDate: "2026-09-13",
        selectedHour: 9,
        endMinutes: 12 * 60,
        priorities: ["photography"],
        transport: "walking",
      },
    },
    { forecast, experiences: [cerrito] }
  );

  assert.ok(withLocation);
  assert.ok(withoutLocation);
  assert.equal(
    withLocation.stops[0].travelMinutes,
    2
  );
  assert.equal(
    withoutLocation.stops[0].travelMinutes,
    25
  );
});

test("P0-1 distingue franja cubierta, próxima franja fuera del plan y falta real de tiempo", () => {
  const paris = catalog.find((item) => item.slug === "cafe-colonial");
  const bicho = catalog.find((item) => item.slug === "bicho");
  const bakery = catalog.find((item) => item.slug === "la-petite-bakery");
  function planFor(experiences, hour, endMinutes, location) {
    return buildItineraryPlan({ profile, location, answers: {
      selectedDate: "2026-09-19", selectedHour: hour, endMinutes,
      priorities: ["gastronomy"], transport: "walking",
    } }, { experiences, forecast: null });
  }
  const afternoon = planFor([bicho, paris, bakery], 15, 1080, bicho);
  assert.equal(afternoon.stops.length, 1);
  assert.equal(afternoon.stops[0].experience.experienceId, bicho.experienceId);
  assert.equal(afternoon.exclusions.find((e) => e.experienceId === paris.experienceId).explanation.params.mealConstraint, "next-slot-outside-plan");
  assert.equal(afternoon.exclusions.find((e) => e.experienceId === bakery.experienceId).explanation.params.mealConstraint, "slot-covered");
  const alone = planFor([paris], 15, 1080, paris);
  assert.equal(alone.exclusions[0].explanation.params.mealConstraint, "next-slot-outside-plan");
  const short = planFor([paris], 12, 750, paris);
  assert.equal(short.exclusions[0].explanation.reasonCode, "not-enough-time");
  assert.equal(short.exclusions[0].explanation.params.mealConstraint, undefined);
  const lunch = planFor([paris, { ...paris, experienceId: "fixture-second" }], 12, 900, paris);
  assert.equal(lunch.stops.length, 1);
  assert.equal(lunch.exclusions[0].explanation.params.mealConstraint, "slot-covered");
});

test("Huaytapallana requiere organizarse el día anterior y no se ofrece como misión espontánea", async () => {
  const mountain = catalog.find((item) => item.slug === "huaytapallana");
  assert.equal(mountain.advancePlanning.minimumDaysAhead, 1);
  assert.equal(mountain.advancePlanning.departureFrom, "05:00");
  assert.equal(mountain.advancePlanning.departureUntil, "06:30");
  assert.equal(hasRecommendableSchedule(mountain), false);
  for (const hour of [5, 6, 10]) {
    assert.equal(canCompleteVisitNow(mountain, new Date(2026, 8, 22, hour, 20)), false);
  }
  const { selectHomeExperience } = await server.ssrLoadModule("/src/engine/homeRecommendationEngine.ts");
  assert.equal(selectHomeExperience({ experiences: [mountain], weather: null,
    currentDate: new Date(2026, 8, 22, 10, 20) }), null);
  const plan = buildItineraryPlan({ profile, answers: {
    selectedDate: "2026-09-23", selectedHour: 5, endMinutes: 1080,
    priorities: ["adventure"], transport: "taxi",
  } }, { experiences: [mountain], forecast });
  assert.equal(plan.stops.length, 0);
  assert.equal(plan.exclusions[0].explanation.params.advancePlanning, true);
  // Other expeditions retain their existing schedule contract.
  assert.equal(hasRecommendableSchedule(catalog.find((item) => item.slug === "cerrito-libertad")), true);
});

test("Salesiano: dos turnos de lunes a viernes, sábado por la mañana; no declara entrada gratuita", () => {
  const museum = catalog.find((item) => item.experienceId === "MUS-0001");
  assert.ok(museum);
  assert.equal(museum.admissionFee, undefined);
  assert.equal(getScheduleReadiness(museum), "ready");
  const at = (d, h, m = 0) => getExperienceOpeningStatus(museum, new Date(2026, 8, d, h, m));
  assert.equal(at(18, 10).isOpen, true, "viernes por la mañana");
  assert.equal(at(18, 14).isOpen, false, "viernes al mediodía, entre turnos");
  assert.equal(at(18, 14).opensAt, "15:00", "avisa que reabre a las 15:00");
  assert.equal(at(18, 15, 30).isOpen, true, "viernes por la tarde");
  assert.equal(at(18, 18).isOpen, false, "viernes al cierre");
  assert.equal(at(19, 12).isOpen, true, "sábado por la mañana");
  assert.equal(at(19, 15).isOpen, false, "sábado sin turno de tarde");
  assert.equal(at(14, 10).isOpen, true, "lunes por la mañana");
  assert.equal(at(14, 16, 30).isOpen, true, "lunes por la tarde");
  assert.equal(at(14, 17).isOpen, false, "lunes cierra a las 17:00");
  assert.equal(at(20, 10).isOpen, false, "domingo cerrado");
});

test("un museo sin horario confirmado queda informativo", async () => {
  const museum = { ...catalog.find((item) => item.experienceId === "MUS-0001"), openingHours: "", weeklySchedule: undefined };
  assert.equal(getScheduleReadiness(museum), "unverified");
  const { selectHomeExperience } = await server.ssrLoadModule(
    "/src/engine/homeRecommendationEngine.ts"
  );
  assert.equal(selectHomeExperience({
    experiences: [museum], weather: null,
    currentDate: new Date(2026, 9, 19, 10),
  }), null);
  const plan = buildItineraryPlan({ profile, location: museum, answers: {
    selectedDate: "2026-10-19", selectedHour: 10, endMinutes: 17 * 60,
    priorities: ["culture"], transport: "walking",
  } }, { experiences: [museum], forecast: null });
  assert.equal(plan.stops.length, 0);
  assert.equal(plan.exclusions[0].explanation.reasonCode, "schedule-unverified");
});

function rainyLunch(date, places, endMinutes = 17 * 60) {
  return buildItineraryPlan({ profile, location: {latitude:-12.067,longitude:-75.209},
    answers: { selectedDate:date, selectedHour:12, endMinutes, priorities:["gastronomy","culture"], transport:"walking" } },
    {experiences:places,forecast:{...forecast,date,periods:undefined,condition:"rain",precipitationProbability:70}});
}
test("PLAN · si caben un almuerzo y una visita cultural, invertir el catálogo conserva ambos", () => {
  const byId = id => catalog.find(p=>p.experienceId===id);
  const lunch=byId("RES-0013"), cafe=byId("CAF-0001");
  const museum={...byId("MUS-0001"), title:"Museo de prueba", experienceId:"MUS-TEST", environment:"indoor",openingHours:"09:00-17:00",weeklySchedule:undefined};
  for (const list of [[lunch,cafe,museum], [lunch,museum,cafe], [cafe,museum,lunch]]) {
    const plan = rainyLunch("2026-12-13",list);
    assert.deepEqual(plan.stops.map(s=>s.experience.experienceId),["RES-0013","MUS-TEST"]);
    assert.ok(plan.stops[0].endMinutes + plan.stops[1].travelMinutes <= plan.stops[1].startMinutes);
  }
  const short=rainyLunch("2026-12-13",[lunch,cafe,museum],13*60+15);
  assert.equal(short.stops.length,1);
  assert.ok(short.stops[0].endMinutes <= 13*60+15);
});
test("PLAN · domingo de lluvia sin cultura disponible no se rellena con dos comidas",()=>{
  const plan=rainyLunch("2026-12-13",catalog);
  assert.deepEqual(plan.stops.map(s=>s.experience.experienceId),["RES-0002"]);
  for(const id of ["MUS-0001","MUS-0002"])assert.ok(plan.exclusions.some(e=>e.experienceId===id));
  // Imaginarte es un bar artesanal: nunca cuenta como cultura, ni el domingo ni el lunes.
  const monday=rainyLunch("2026-12-14",catalog);
  assert.ok(!monday.stops.some(s=>s.experience.experienceId==="CAF-0103"));
  assert.equal(monday.stops[0]?.experience.type,"restaurant");
});

test("con cielo cubierto Hospes no propone primero cerros ni senderos de barro", () => {
  const cloudy = { condition: "cloudy", temperature: 18, city: "Huancayo", isHighMountainSafe: true, windSpeedKmh: 5, precipitationProbabilityNext3Hours: 10 };
  const midday = new Date("2026-09-13T11:00:00-05:00");
  const clear = getRecommendations({ profile }, { weather: { ...cloudy, condition: "sunny" }, currentDate: midday });
  const overcast = getRecommendations({ profile }, { weather: cloudy, currentDate: midday });
  assert.ok(overcast.length > 0);
  assert.equal(isWetRisky(overcast[0]), false, overcast[0].title);
  assert.ok(overcast.slice(0, 3).every(item => !isWetRisky(item)), overcast.slice(0, 3).map(i => i.title).join(", "));
  assert.equal(overcast.length, clear.length, "no se esconden: siguen disponibles");
});

test("Los Girasoles (recomendación del Fundador) va primero entre los restaurantes aunque quede lejos", () => {
  const noon = new Date("2026-09-13T12:30:00-05:00");
  const center = { latitude: -12.0686, longitude: -75.2103, source: "gps" };
  const sunny = { condition: "sunny", temperature: 20, city: "Huancayo", isHighMountainSafe: true, windSpeedKmh: 5, precipitationProbabilityNext3Hours: 0 };
  const restaurants = getRecommendations({ profile, location: center }, { weather: sunny, currentDate: noon })
    .filter(item => item.type === "restaurant");
  assert.equal(restaurants[0]?.slug, "los-girasoles", restaurants.slice(0, 3).map(i => i.title).join(", "));
});

test("un hotel se puede iniciar de noche (abre las 24 horas)", async () => {
  const { getExperienceSafetyReason } = await server.ssrLoadModule("/src/engine/experienceSafetyEngine.ts");
  const hotel = catalog.find(item => item.type === "hotel" && item.isActive !== false);
  assert.ok(hotel);
  const night = new Date("2026-12-21T21:30:00-05:00");
  const clear = { condition: "sunny", temperature: 12, city: "Huancayo", isHighMountainSafe: true, windSpeedKmh: 5, precipitationProbabilityNext3Hours: 0 };
  assert.equal(getExperienceSafetyReason(hotel, clear, night), null, hotel.title);
});

test("con cielo nublado de día, Hospes sugiere el paseo por la Calle Real entre los primeros", () => {
  const cloudy = { condition: "cloudy", temperature: 17, city: "Huancayo", isHighMountainSafe: true, windSpeedKmh: 5, precipitationProbabilityNext3Hours: 10 };
  const top = getRecommendations({ profile }, { weather: cloudy, currentDate: new Date("2026-09-13T11:00:00-05:00") }).slice(0, 3);
  assert.ok(top.some(item => item.slug === "paseo-calle-real"), top.map(i => i.title).join(", "));
});
