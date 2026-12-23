import FeedbackButton from "../components/pilot/FeedbackButton";
import { lazy, Suspense, useState } from "react";
import { Link } from "react-router-dom";
import { Theme } from "../styles/theme";
import { loadUserProfile } from "../data/user";
import { useWeather } from "../context/useWeather";
import { getHospesMessage } from "../engine/hospesEngine";
import { findHospesHelp } from "../engine/hospesHelp";
import { tx } from "../i18n";
import { loadReturnPoint } from "../engine/returnPointEngine";

const AskHospes = import.meta.env.MODE === "piloto" ? lazy(()=>import("../components/hospes/AskHospes")) : null;

function HospesHelp() {
  const [query, setQuery] = useState("");
  const results = findHospesHelp(query);

  return (
    <section
      aria-label={tx("Ayuda de Hospes")}
      style={{ textAlign: "left", marginBottom: Theme.Space.lg }}
    >
      <label htmlFor="hospes-search" style={{ fontWeight: 700 }}>
        {tx("Buscar una pregunta")}
      </label>
      <input
        id="hospes-search"
        type="search"
        autoComplete="off"
        spellCheck={false}
        maxLength={160}
        placeholder={tx("Prueba con «GPS», «lluvia» o «taxi»")}
        value={query}
        onChange={(event) => setQuery(event.currentTarget.value)}
        style={{
          display: "block", width: "100%", boxSizing: "border-box",
          margin: "8px 0 16px", padding: "14px 12px",
          border: "1px solid var(--cool-line, #68CADA)", borderRadius: "12px",
          fontSize: "16px", colorScheme: "var(--scheme, dark)",
          background: Theme.Colors.surface, color: Theme.Colors.text,
        }}
      />
      {results.length === 0 && (
        <p role="status">{tx("No encontré una respuesta. Prueba con otra palabra.")}</p>
      )}
      {results.map(({ id, question, answer }) => (
        <details
          key={id}
          open={results.length === 1}
          style={{
            marginBottom: "8px", padding: "0 14px",
            borderRadius: "12px", background: Theme.Colors.surface,
            overflowWrap: "anywhere",
          }}
        >
          <summary style={{ padding: "14px 0", cursor: "pointer", fontWeight: 600 }}>
            {tx(question)}
          </summary>
          <p style={{ margin: 0, paddingBottom: "16px", color: "var(--day-soft, #D6D6E5)", lineHeight: 1.55 }}>
            {tx(answer)}
          </p>
        </details>
      ))}
      {query && (
        <button
          type="button"
          onClick={() => setQuery("")}
          style={{ minHeight: "44px", color: "var(--link, #70EBFF)", background: "transparent" }}
        >
          {tx("Ver todas las preguntas")}
        </button>
      )}
    </section>
  );
}

export default function Hospes() {
  const user = loadUserProfile();

  const {
    weather,
    weatherAt,
    isLoading,
    error,
    refreshWeather,
  } = useWeather();

  const returnPoint = loadReturnPoint();
  const conditionLabel = {
    sunny: tx("Soleado"),
    cloudy: tx("Nublado"),
    rain: tx("Lluvia"),
    drizzle: tx("Llovizna"),
    snow: tx("Nieve"),
  }[weather.condition] ?? weather.condition;
  const contextualMessage =
    isLoading || error !== null
      ? null
      : getHospesMessage(
          user,
          weather,
          returnPoint
            ? {
                latitude: returnPoint.lat,
                longitude: returnPoint.lng,
              }
            : undefined,
          weatherAt
        );

  return (
    <div className="guide-hospes"
      style={{
        maxWidth: "900px",
        width: "100%",
        boxSizing: "border-box",
        minHeight: "100dvh",
        background: Theme.Colors.background,
        color: Theme.Colors.text,
        margin: "0 auto",
        padding: "16px clamp(16px, 5vw, 32px) 56px",
      }}
    >
      {import.meta.env.MODE==="piloto" && <div style={{float:"right"}}><FeedbackButton/></div>}
      <Link
        to="/"
        style={{ display: "flex", alignItems: "center", minHeight: "44px", color: "var(--link, #70EBFF)" }}
      >
        ← {tx("Ir al inicio")}
      </Link>
      <h1
        style={{
          fontSize: "clamp(24px, 6vw, 36px)",
          marginTop: Theme.Space.sm,
          marginBottom: Theme.Space.sm,
        }}
      >
        {tx("Pregúntale a Hospes")}
      </h1>
      {AskHospes && <Suspense fallback={null}><AskHospes /></Suspense>}

      <p
        style={{
          color: Theme.Colors.textSoft,
          marginBottom: Theme.Space.lg,
        }}
      >
        {tx("Busca en las preguntas frecuentes. Las respuestas son de la guía, no de un chat en vivo.")}
      </p>

      <HospesHelp />

      <div
        style={{
          marginBottom: Theme.Space.md,
          color: Theme.Colors.textSoft,
          fontSize: "max(12px, var(--floor-secondary))",
        }}
      >
        {isLoading
          ? `🌤️ ${tx("Consultando el clima de tu zona…")}`
          : error !== null
            ? tx("No pude confirmar el clima actual.")
            : `🌤️ ${weather.temperature}° · ${conditionLabel} · ${tx(weather.city)}`}
      </div>

      {error !== null && (
        <button
          type="button"
          onClick={() => {
            void refreshWeather();
          }}
          style={{
            marginBottom: Theme.Space.md,
            border: "1px solid var(--line, rgba(255,255,255,0.12))",
            borderRadius: "10px",
            padding: "8px 12px",
            background: "transparent",
            color: Theme.Colors.text,
            cursor: "pointer",
          }}
        >
          {tx("Reintentar clima real")}
        </button>
      )}

      <div
        style={{
          background: Theme.Colors.surface,
          borderRadius: Theme.Radius.large,
          padding: Theme.Space.lg,
          display: "flex",
          flexDirection: "column",
          gap: Theme.Space.md,
        }}
      >
        {contextualMessage && (
          <div
            style={{
              background: "var(--day-inset, #ffffff10)",
              padding: "14px",
              borderRadius: Theme.Radius.medium,
            }}
          >
            {contextualMessage}
          </div>
        )}

        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: Theme.Space.sm,
          }}
        >
          <Link
            to="/explorer"
            style={{
              padding: "14px 22px",
              borderRadius: Theme.Radius.medium,
              background: Theme.Colors.primary,
              color: "white",
              fontWeight: 600,
              textDecoration: "none",
            }}
          >
            {tx("Explorar catálogo")}
          </Link>

          <Link
            to="/itinerario"
            style={{
              padding: "14px 22px",
              border: "1px solid var(--line, rgba(255,255,255,0.24))",
              borderRadius: Theme.Radius.medium,
              color: Theme.Colors.text,
              fontWeight: 600,
              textDecoration: "none",
            }}
          >
            {tx("Armar un itinerario")}
          </Link>
        </div>
      </div>
    </div>
  );
}
