/** Rutas de representantes. El orden sale del cálculo por cuadras y horarios del 28/12/2026. */
export type RepRouteData = { id: string; title: string; plan: string; stops: string[] };
export const repRoute: RepRouteData = {
  id: "centro", title: "Centro, a pie", plan: "Sal a las 9:45 y terminas cerca de las 12:15",
  stops: ["MUS-0001", "CAF-0002", "CAF-0001", "CRA-0001", "HOT-0103", "RES-0013", "HOT-0104", "HOT-0106", "RES-0002", "CAF-0101", "RES-0008", "HOT-0102", "CRA-0002", "HOT-0105", "RES-0003", "RES-0009", "RES-0012"],
};
