/**
 * Diagnóstico de campo del AR sin depender de la URL de /ar, que no se puede abrir sin misión.
 * Abrir cualquier página con ?arFieldDebug=1 lo activa en este navegador; ?arFieldDebug=0 lo apaga.
 * Solo guarda la marca: no guarda ni envía ubicación, cámara o sensores.
 */
const KEY = "iguide.arFieldDebug";

export function rememberArFieldDebug(search: string) {
  const value = new URLSearchParams(search).get("arFieldDebug");
  try {
    if (value === "1") localStorage.setItem(KEY, "1");
    else if (value === "0") localStorage.removeItem(KEY);
  } catch { /* almacenamiento no disponible: solo vale la URL */ }
}

export function arFieldDebugEnabled() {
  try { return localStorage.getItem(KEY) === "1"; } catch { return false; }
}
