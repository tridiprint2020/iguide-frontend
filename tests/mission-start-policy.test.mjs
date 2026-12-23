import assert from 'node:assert/strict';
import { before, after, test } from 'node:test';
import { createServer } from 'vite';
let server, decide, authorize;
before(async () => {
  globalThis.localStorage = { getItem: () => 'es', setItem() {} };
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { documentElement: { lang: 'es' } } });
  server = await createServer({ server: { middlewareMode: true }, appType: 'custom' });
  const policy = await server.ssrLoadModule('/src/engine/missionStartPolicy.ts');
  decide = policy.getMissionStartDecision;
  authorize = policy.authorizeMissionStart;
});
after(async () => { await server?.close(); });
const noon = new Date(2026,8,25,12);
const clear = { condition: 'clear', isHighMountainSafe: true };
const indoor = { experienceId: 'cafe', type: 'cafe', title: 'Cafe', environment: 'indoor', isActive: true,
  weeklySchedule: { days: [0,1,2,3,4,5,6], opensAt: '09:00', closesAt: '18:00', closedOnHolidays: false } };
const trail = { experienceId: 'trail', type: 'expedition', title: 'Trail', isActive: true, environment: 'outdoor', terrain: 'trail' };
test('rain, missing weather, night and mountain risk warn; only withdrawn places are blocked', () => {
  for (const [place, weather, now, text] of [
    [trail, { ...clear, condition: 'rain' }, noon, /Llueve o puede llover/], [trail, null, noon, /confirmar el clima/],
    [trail, clear, new Date(2026,8,25,22), /Es de noche/],
    [{ ...trail, terrain: 'mountain' }, { ...clear, isHighMountainSafe: false }, noon, /alta montaña.*rayos/],
  ]) for (const accepted of [true, false]) {
    let prompt = '';
    assert.equal(authorize(place, weather, now, { block() { throw Error('nothing is forbidden'); }, confirm(m) { prompt = m; return accepted; } }), accepted);
    assert.match(prompt, text);
  }
  let blocks = 0;
  assert.equal(authorize({ ...indoor, isActive: false }, clear, noon, { block() { blocks++; }, confirm() { throw Error('no'); } }), false);
  assert.equal(blocks, 1);
});
test('rain at night shows both warnings and asks once', () => {
  const m = decide(trail, { ...clear, condition: 'rain' }, new Date(2026,8,25,22)).message;
  assert.match(m, /Llueve/); assert.match(m, /Es de noche/); assert.equal(m.split('¿Quieres').length, 2);
});
test('closed indoor venue requires explicit acceptance; cancellation denies start', () => {
  const night = new Date(2026,8,25,22);
  assert.equal(decide(indoor, clear, night).kind, 'confirm');
  for (const accepted of [false,true]) {
    let prompts = 0;
    assert.equal(authorize(indoor, clear, night, { block() { throw Error('not a hard block'); }, confirm() { prompts++; return accepted; } }), accepted);
    assert.equal(prompts, 1);
  }
});
test('unverified hours inform without incorrectly claiming the venue is closed', () => {
  const result = decide({ ...indoor, weeklySchedule: undefined }, clear, noon);
  assert.equal(result.kind, 'confirm');
  assert.match(result.message, /no está verificado/);
});
test('safe open indoor venue starts without confirmation even during rain', () => {
  assert.equal(decide(indoor, { ...clear, condition: 'rain' }, noon).kind, 'allow');
});
test('advance-planned mountain trip anticipates instead of blocking', () => {
  const place = { ...trail, terrain: 'mountain', advancePlanning: { minDays: 1, departureFrom: '05:00', departureUntil: '06:30' } };
  const dawn = decide(place, clear, new Date(2026, 8, 25, 5, 15));
  assert.equal(dawn.kind, 'confirm');
  assert.match(dawn.message, /05:00 y las 06:30/);
  const late = decide(place, clear, noon);
  assert.equal(late.kind, 'confirm');
  assert.match(late.message, /Ya pasó la hora de salida/);
  assert.equal(decide(place, clear, new Date(2026, 8, 25, 4, 0)).kind, 'confirm', 'antes de la ventana avisa que es de noche');
  assert.equal(decide(place, { ...clear, isHighMountainSafe: false }, new Date(2026, 8, 25, 5, 15)).kind, 'confirm', 'el mal clima de montaña avisa fuerte');
  assert.match(decide(place, { ...clear, isHighMountainSafe: false }, new Date(2026, 8, 25, 5, 15)).message, /⚠️[^]*05:00 y las 06:30/);
});
test('overnight service stays open after midnight; exact closing asks confirmation', () => {
  const club = { ...indoor, type: 'nightclub', weeklySchedule: { ...indoor.weeklySchedule, days: [4], opensAt: '21:00', closesAt: '05:00' } };
  assert.equal(decide(club, clear, new Date(2026,8,25,0,30)).kind, 'allow');
  assert.equal(decide(club, clear, new Date(2026,8,25,5)).kind, 'confirm');
});

test('real JourneyProvider blocks before feedback, GPS and persisted state on rejection or cancellation', async () => {
  const { readFileSync } = await import('node:fs');
  const { default: vm } = await import('node:vm');
  const { default: ts } = await import('typescript');
  const code = ts.transpileModule(readFileSync(new URL('../src/context/JourneyContext.tsx', import.meta.url), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  for (const place of [trail, { ...indoor, weeklySchedule: undefined }]) {
    const effects = [];
    const exports = {};
    vm.runInNewContext(code, {
      exports, Date,
      localStorage: { getItem: () => null, setItem() { effects.push('write'); }, removeItem() { effects.push('remove'); } },
      window: { alert() {}, confirm: () => false },
      navigator: { geolocation: {} },
      require(name) {
        if (name === 'react') return { useEffectEvent: f => f, createContext: () => ({ Provider: 'provider' }), useRef: (v) => ({ current: v }),
          useState: (v) => [typeof v === 'function' ? v() : v, () => effects.push('state')], useEffect() {} };
        if (name === 'react/jsx-runtime') return { jsx: (type, props) => ({ type, props }) };
        if (name === './useJourney') return { JourneyContext: { Provider: 'provider' } };
        if (name === './useWeather') return { useWeather: () => ({ weatherAt: () => ({ ...clear, condition: 'rain' }), isLoading: false, error: null }) };
        if (name === '../engine/missionStartPolicy') return { authorizeMissionStart: authorize };
        if (name === '../i18n') return { tx: (s) => s };
        if (name === '../engine/locationTracker') return { locationTracker: { prepareFeedback() { effects.push('feedback'); } } };
        return {};
      },
    });
    const provider = exports.JourneyProvider({ children: null });
    assert.equal(provider.props.value.startWalking(place), false);
    assert.deepEqual(effects, []);
  }
});
