/** Sellos ganados en una «Ruta de sellos», guardados en el teléfono. */
// La clave conserva su nombre antiguo para no borrar los sellos ya ganados.
export function stampKey(routeId: string) {
  return "iguide.noriRoute." + routeId;
}

export function loadStamps(routeId: string): string[] {
  try {
    const saved = JSON.parse(localStorage.getItem(stampKey(routeId)) ?? "[]");
    return Array.isArray(saved) ? saved.filter((v): v is string => typeof v === "string") : [];
  } catch { return []; }
}
