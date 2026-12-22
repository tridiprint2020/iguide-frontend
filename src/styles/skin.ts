import { useSyncExternalStore } from "react";

export type Skin = "oscuro" | "claro";
const STORAGE_KEY = "iguide-skin";
const THEME_COLOR = { oscuro: "#080910", claro: "#F8F7F9" };
const listeners = new Set<() => void>();

// index.html restaura también la preferencia anterior de la edición piloto.
export function getSkin(): Skin {
  return document.documentElement.dataset.skin === "claro" ? "claro" : "oscuro";
}

function apply(skin: Skin) {
  document.documentElement.dataset.skin = skin;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", THEME_COLOR[skin]);
  listeners.forEach(listener => listener());
}

export function initSkin() {
  window.addEventListener("storage", event => {
    if (event.key !== STORAGE_KEY) return;
    if (event.newValue === "claro" || event.newValue === "oscuro") apply(event.newValue);
  });
}

export function setSkin(skin: Skin) {
  apply(skin);
  try {
    localStorage.setItem(STORAGE_KEY, skin);
  } catch { /* Si no se puede guardar, se conserva hasta recargar. */ }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useSkin(): [Skin, (skin: Skin) => void] {
  const skin = useSyncExternalStore(subscribe, getSkin, () => "oscuro" as Skin);
  return [skin, setSkin];
}
