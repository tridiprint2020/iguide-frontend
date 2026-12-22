export type TextRole = "body" | "secondary" | "micro";

/**
 * Tamaño de letra que respeta la piel: en la oscura equivale a `${px}px`;
 * en la clara se multiplica por --text-scale y no baja del suelo de su función.
 */
export function fs(px: number, role?: TextRole): string {
  const scaled = `calc(${px}px * var(--text-scale))`;
  return role ? `max(${scaled}, var(--floor-${role}))` : scaled;
}
