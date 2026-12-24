import { useId, useState } from "react";
import { fs } from "../../styles/typeScale";
import {
  ArrowRight,
} from "lucide-react";
import { Link } from "react-router-dom";

import type {
  HospesMessage,
} from "../../types/hospes";

import HospesCompass from "./HospesCompass";
import type {
  CompassState,
} from "./HospesCompass";

import {
  tx,
} from "../../i18n";

type Props = {
  message: HospesMessage;

  onAction?: () => void;
  showHelp?: boolean;

  compassState?: CompassState;
};

export default function HospesBanner({
  message,
  onAction,
  showHelp = false,
  compassState = "idle",
}: Props) {
  const canShowAction =
    Boolean(message.action) &&
    Boolean(onAction);

  const copyId = useId();
  const [expanded, setExpanded] = useState(false);
  // Nunca se recortan avisos, advertencias ni instrucciones de una misión.
  const collapsible = showHelp && canShowAction && message.tone === "brand"
    && message.action?.type === "start-journey" && message.message.length > 145;


  return (
    <section className="hospes-banner"
      style={{
        position: "relative",

        width: "100%",
        maxWidth: "100%",

        boxSizing: "border-box",
        overflow: "hidden",

        padding: "16px",

        borderRadius: "22px",

        border:
          "var(--card-border)",

        background: "var(--card-bg)",

        boxShadow: "var(--card-shadow)",
      }}
    >
      {/* Brillo superior decorativo */}
      <div
        aria-hidden="true"
        style={{
          position: "absolute",

          top: "-42px",
          left: "26px",

          width: "120px",
          height: "84px",

          borderRadius: "50%",

          background:
            "var(--day-glow, rgba(255,61,232,0.15))",

          filter: "blur(34px)",

          pointerEvents: "none",
        }}
      />

      {/* MENSAJE PRINCIPAL */}
      <div className="hospes-message-grid"
        style={{
          position: "relative",
          zIndex: 2,

          display: "grid",



          alignItems: "start",
        }}
      >
        <div
          style={{
            position: "relative",

            width: "54px",
            height: "54px",

            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <HospesCompass
            state={compassState}
            size={54}
            label={tx("Hospes · brújula de I·GUIDE")}
          />
        </div>

        <div
          style={{
            minWidth: 0,
          }}
        >
          <div className="hospes-heading"
            style={{
              marginBottom: "7px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "6px",

              color: "var(--card-title)",

              fontSize: fs(13, "secondary"),
              fontWeight: 850,
              lineHeight: 1.25,

              letterSpacing: "0.025em",

              overflowWrap: "anywhere",

              textShadow: "var(--day-glow, 0 0 12px rgba(255,61,232,0.32))",
            }}
          >
            <span>{message.title}</span>
            {showHelp && (
              <Link
                to="/hospes"
                aria-label={tx("Ayuda de Hospes")}
                title={tx("Ayuda de Hospes")}
                style={{
                  flex: "0 0 44px",
                  height: "44px",
                  display: "grid",
                  placeItems: "center",
                  color: "var(--link, #70EBFF)",
                  borderRadius: "50%",
                  background: "rgba(0,230,255,0.09)",
                  boxShadow: "inset 0 0 0 1px var(--cool-line, rgba(0,230,255,0.35))",
                  fontSize: "21px",
                  textDecoration: "none",
                }}
              >
                <span aria-hidden="true">?</span>
              </Link>
            )}
          </div>

          <div
            id={copyId}
            className="hospes-copy"
            data-folded={collapsible && !expanded}
            style={{
              color:
                "var(--card-text)",

              fontSize: fs(12, "body"),
              lineHeight: 1.5,

              overflowWrap: "anywhere",
            }}
          >
            {message.message}
          </div>

          {collapsible && (
            <button type="button" className="hospes-expand"
              aria-controls={copyId} aria-expanded={expanded}
              onClick={() => setExpanded(previous => !previous)}>
              {expanded ? tx("Ver menos") : tx("Leer más")}
            </button>
          )}

          {canShowAction &&
            message.action && (
              <button
                type="button"
                onClick={onAction}
                style={{
                  width: "100%",
                  minHeight: "44px",

                  marginTop: "14px",
                  padding: "10px 13px",

                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",

                  gap: "7px",

                  border:
                    "1px solid rgba(255,255,255,0.12)",

                  borderRadius: "13px",

                  background:
                    "var(--brand-grad)",

                  color: "#FFFFFF",

                  boxShadow:
                    "var(--day-shadow, 0 9px 24px rgba(255,61,232,0.27))",

                  fontSize: fs(12, "secondary"),
                  fontWeight: 850,

                  cursor: "pointer",
                }}
              >
                {message.action.label}

                <ArrowRight
                  size={16}
                  strokeWidth={2.2}
                />
              </button>
            )}
        </div>
      </div>
    </section>
  );
}
