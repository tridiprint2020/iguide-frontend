/*
 * Valores de referencia del estilo oscuro. Sirven donde una variable CSS no se
 * resuelve (trazos de Leaflet, canvas). El resto de la aplicación usa `Colors`,
 * que entrega variables CSS definidas en `skin.css` para poder cambiar de piel.
 */
export const ColorValues = { primary: "#D61CFF" } as const;

export const Colors = {
  background: "var(--c-background)",
  surface: "var(--c-surface)",
  primary: "var(--c-primary)",
  secondary: "var(--c-secondary)",
  text: "var(--c-text)",
  textSoft: "var(--c-text-soft)",
  borderSoft: "var(--c-border-soft)",
  borderMedium: "var(--c-border-medium)",
};
