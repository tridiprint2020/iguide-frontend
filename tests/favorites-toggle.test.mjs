import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import * as user from "../src/data/user.ts";

const id = "CAF-0103";
const key = "iguide_user_profile";

beforeEach(() => {
  const data = new Map();
  globalThis.window = new EventTarget();
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (name) => data.get(name) ?? null,
      setItem: (name, value) => data.set(name, String(value)),
    },
  });
  user.toggleFavorite(id);
});

function assertStored(reactions, primary) {
  // Load again from storage, independently of the value returned to React.
  const saved = user.loadUserProfile().favorites.filter((f) => f.experienceId === id);
  assert.equal(saved.length, 1);
  assert.deepEqual(saved[0].reactions, reactions);
  assert.equal(saved[0].reaction, primary);
  assert.equal(user.isFavorite(id), true);
}

for (const [first, second] of [["loved", "recommended"], ["recommended", "loved"]]) {
  test("A8: quitar " + first + " conserva " + second + " al recargar", () => {
    user.toggleFavoriteReaction(id, first);
    user.toggleFavoriteReaction(id, second);
    assertStored([first, second], second);
    user.toggleFavoriteReaction(id, first);
    assertStored([second], second);
    user.toggleFavoriteReaction(id, second);
    assertStored(["saved"], "saved");
    user.toggleFavoriteReaction(id, first);
    assertStored([first], first);
  });
}

test("A8: quitar la reacción principal no afecta a otras marcas, lugares ni XP", () => {
  user.toggleFavorite("BAR-0001");
  const old = user.loadUserProfile();
  old.experience = 250;
  user.saveUserProfile(old);
  const events = [];
  window.addEventListener("iguide-user-updated", (event) => events.push(event.detail));
  for (const reaction of ["loved", "must_try", "recommended", "recommended"]) {
    user.toggleFavoriteReaction(id, reaction);
  }
  assertStored(["loved", "must_try"], "must_try");
  user.toggleFavoriteReaction(id, "must_try");
  assertStored(["loved"], "loved");
  const result = user.loadUserProfile();
  assert.equal(events.length, 5);
  assert.deepEqual(events.at(-1), result);
  assert.equal(result.experience, 250);
  assert.equal(old.favorites[0].createdAt, result.favorites[0].createdAt);
  assert.deepEqual(old.favorites[1], result.favorites[1]);
});

test("A8: el perfil antiguo sigue siendo editable; guardar dos veces no desactiva", () => {
  localStorage.setItem(key, JSON.stringify({
    favorites: [{ experienceId: id, reaction: "loved", createdAt: 17, updatedAt: 18 }],
  }));
  user.toggleFavoriteReaction(id, "loved");
  assertStored(["saved"], "saved");
  user.setFavoriteReaction(id, "recommended");
  user.setFavoriteReaction(id, "recommended");
  assertStored(["recommended"], "recommended");
  assert.equal(user.getFavorite(id).createdAt, 17);
  user.removeFavorite(id);
  assert.equal(user.isFavorite(id), false);
});

test("A8 · los tres botones reales de la Memory Card quitan su propia reacción",async()=>{
  const {default:ts}=await import("typescript");
  const {readFileSync}=await import("node:fs");
  const {runInNewContext}=await import("node:vm");
  const js=ts.transpileModule(readFileSync(new URL("../src/components/MemoryCard.tsx",import.meta.url),"utf8"),{
    compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}
  }).outputText;
  const exports={},jsx=(type,props)=>({type,props});
  runInNewContext(js,{exports,require(name){
    if(name==="react")return {forwardRef:f=>f,useState:x=>[typeof x==="function"?x():x,()=>{}]};
    if(name==="react/jsx-runtime")return {jsx,jsxs:jsx};
    if(name==="../data/user")return user;
    if(name==="../i18n")return {tx:s=>s};
    if(name==="../hooks/useMediaUrl")return {useMediaUrl:()=>({})};
    if(name==="../engine/cardOptions")return {applyCardOptions:d=>d,cardFacts:()=>[],loadCardDetails:()=>({}),loadCardOptions:()=>({})};
    if(name==="../engine/experiencePresentation")return {getMemoryCardDescriptor:()=>""};
    return {};
  }});
  const render=()=>{
    const tree=exports.default({data:{title:"Imaginarte",experienceId:id,city:"Huancayo",placeLabel:"Galería",date:"2026-12-15",stats:{totalDistanceKm:1,durationSeconds:10,totalMemories:1}},onShare:()=>{}});
    const actions=[];
    function visit(el){
      if(Array.isArray(el))return el.forEach(visit);
      if(!el?.props)return;
      if(el.type==="button"&&"aria-pressed" in el.props)actions.push(el.props);
      visit(el.props.children);
    }
    visit(tree);
    return actions;
  };
  assert.equal(render().length,3);
  for(const [i,expected] of ["loved","recommended","must_try"].entries()){
    render()[i].onClick();assertStored([expected],expected);
    assert.equal(render()[i]["aria-pressed"],true);
    render()[i].onClick();assertStored(["saved"],"saved");
    assert.equal(render()[i]["aria-pressed"],false);
  }
});
