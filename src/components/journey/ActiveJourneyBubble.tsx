import {
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";

import {
  useLocation,
  useNavigate,
} from "react-router-dom";

import {
  Camera,
} from "lucide-react";

import {
  useJourney,
} from "../../context/useJourney";
import { tx } from "../../i18n";

const OFFSET_KEY = "iguide.missionBubble.offset";
const DRAG_THRESHOLD_PX = 6;

type Offset = { x: number; y: number };

function loadOffset(): Offset {
  try {
    const saved = JSON.parse(localStorage.getItem(OFFSET_KEY) ?? "null");
    if (saved && Number.isFinite(saved.x) && Number.isFinite(saved.y)) return clampOffset(saved);
  } catch { /* sin almacenamiento: posición por defecto */ }
  return { x: 0, y: 0 };
}

/** La burbuja nace abajo a la derecha (right 18, bottom 84, 64 px); no puede salir de la pantalla. */
function clampOffset({ x, y }: Offset): Offset {
  const w = typeof window === "undefined" ? 400 : window.innerWidth;
  const h = typeof window === "undefined" ? 800 : window.innerHeight;
  const minX = -(w - 18 - 64 - 8 - 76); // deja espacio al botón de cámara a la izquierda
  const minY = -(h - 84 - 64 - 8);
  return { x: Math.min(10, Math.max(minX, x)), y: Math.min(76, Math.max(minY, y)) };
}

export default function ActiveJourneyBubble() {
  const navigate =
    useNavigate();

  const location =
    useLocation();

  const {
    journey,
    abandonJourney,
    openCamera,
  } = useJourney();

  const [
    expanded,
    setExpanded,
  ] = useState(false);

  // La burbuja se arrastra a cualquier lugar si tapa algo; un toque la abre.
  const [offset, setOffset] = useState<Offset>(loadOffset);
  const drag = useRef<{ startX: number; startY: number; from: Offset; moved: boolean } | null>(null);
  const justDragged = useRef(false);

  function onPointerDown(event: ReactPointerEvent<HTMLButtonElement>) {
    drag.current = { startX: event.clientX, startY: event.clientY, from: offset, moved: false };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  }

  function onPointerMove(event: ReactPointerEvent<HTMLButtonElement>) {
    const d = drag.current;
    if (!d) return;
    const dx = event.clientX - d.startX, dy = event.clientY - d.startY;
    if (!d.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return;
    d.moved = true;
    setOffset(clampOffset({ x: d.from.x + dx, y: d.from.y + dy }));
  }

  function onPointerUp() {
    const d = drag.current;
    drag.current = null;
    if (!d?.moved) return;
    justDragged.current = true;
    setOffset(current => {
      try { localStorage.setItem(OFFSET_KEY, JSON.stringify(current)); } catch { /* sin almacenamiento */ }
      return current;
    });
  }

  const shift = `translate(${offset.x}px, ${offset.y}px)`;
  // El menú se abre sobre la burbuja, pero nunca se sale por arriba.
  const menuY = Math.max(offset.y, -((typeof window === "undefined" ? 800 : window.innerHeight) - 158 - 380));
  const menuShift = `translate(${offset.x}px, ${menuY}px)`;

  const experience =
    journey.experience;

  const hasActiveJourney =
    experience !== null &&
    (
      journey.state === "WALKING" ||
      journey.state === "CAMERA_OPEN" ||
      journey.state === "POINT_SAVED"
    );

  if (
    !hasActiveJourney ||
    !experience
  ) {
    return null;
  }

  /*
   * Después del guard clause, TypeScript sabe
   * que activeExperience nunca puede ser null.
   */
  const activeExperience =
    experience;

  const isJourneyScreen =
    location.pathname === "/journey" ||
    location.pathname.startsWith("/journey/");

  function handleContinueJourney() {
    setExpanded(false);
    navigate("/journey");
  }

  function handleGoHome() {
    setExpanded(false);
    navigate("/");
  }

  function handleCaptureMemory() {
    setExpanded(false);
    openCamera();
    navigate("/journey");
  }

  function handleAbandon() {
    const confirmed =
      window.confirm(
        tx(
          "¿Abandonar definitivamente la ruta hacia {{title}}?\n\nEl recorrido registrado permanecerá en tu historial.",
          { title: activeExperience.title }
        )
      );

    if (!confirmed) {
      return;
    }

    abandonJourney();
    setExpanded(false);
    navigate("/journey");
  }

  return (
    <>
      {expanded && (
        <div
          role="dialog"
          aria-label={tx("Controles de misión activa")}
          style={{
            position: "fixed",
            right: "16px",
            bottom: "158px",
            transform: menuShift,
            zIndex: 10001,

            width:
              "min(270px, calc(100vw - 32px))",

            boxSizing:
              "border-box",

            padding: "14px",

            borderRadius:
              "20px",

            background:
              "rgba(14,14,16,0.97)",

            border:
              "1px solid rgba(255,255,255,0.10)",

            boxShadow:
              "0 18px 50px rgba(0,0,0,0.52)",

            backdropFilter:
              "blur(18px)",
          }}
        >
          <div
            style={{
              marginBottom:
                "12px",
            }}
          >
            <span
              style={{
                display:
                  "block",

                color:
                  "#FF00FF",

                fontSize:
                  "10px",

                fontWeight:
                  800,

                letterSpacing:
                  "0.08em",

                textTransform:
                  "uppercase",
              }}
            >
              {tx("Misión activa")}
            </span>

            <strong
              style={{
                display:
                  "block",

                marginTop:
                  "3px",

                color:
                  "#FFFFFF",

                fontSize:
                  "16px",
              }}
            >
              {
                activeExperience.title
              }
            </strong>

            <span
              style={{
                display:
                  "block",

                marginTop:
                  "3px",

                color:
                  "rgba(255,255,255,0.58)",

                fontSize:
                  "11px",
              }}
            >
              {
                journey.timeline
                  .length
              }{" "}
              {tx("eventos registrados")}
            </span>
          </div>

          <div
            style={{
              display: "flex",

              flexDirection:
                "column",

              gap: "8px",
            }}
          >
            {!isJourneyScreen && (
              <button
                type="button"
                onClick={
                  handleContinueJourney
                }
                style={{
                  minHeight:
                    "44px",

                  border:
                    "none",

                  borderRadius:
                    "12px",

                  backgroundColor:
                    "#FF00FF",

                  color:
                    "#FFFFFF",

                  fontWeight:
                    800,

                  cursor:
                    "pointer",
                }}
              >
                🧭 {tx("Volver al recorrido")}
              </button>
            )}

            <button
              type="button"
              onClick={
                handleCaptureMemory
              }
              style={{
                minHeight:
                  "44px",
                border:
                  "1px solid rgba(255,0,255,0.34)",
                borderRadius:
                  "12px",
                background:
                  "rgba(255,0,255,0.10)",
                color:
                  "#FF8BFF",
                fontWeight:
                  800,
                cursor:
                  "pointer",
              }}
            >
              📸 {tx("Guardar recuerdo")}
            </button>

            <button
              type="button"
              onClick={
                handleGoHome
              }
              style={{
                minHeight:
                  "42px",

                borderRadius:
                  "12px",

                border:
                  "1px solid rgba(255,255,255,0.12)",

                background:
                  "rgba(255,255,255,0.05)",

                color:
                  "#FFFFFF",

                fontWeight:
                  700,

                cursor:
                  "pointer",
              }}
            >
              🏠 {tx("Ir al inicio")}
            </button>

            <button
              type="button"
              onClick={
                handleAbandon
              }
              style={{
                minHeight:
                  "42px",

                borderRadius:
                  "12px",

                border:
                  "1px solid rgba(255,138,0,0.35)",

                background:
                  "rgba(255,138,0,0.10)",

                color:
                  "#FFB15C",

                fontWeight:
                  700,

                cursor:
                  "pointer",
              }}
            >
              ⛔ {tx("Abandonar definitivamente")}
            </button>
          </div>
        </div>
      )}

      <button
        type="button"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onClick={() => {
          if (justDragged.current) { justDragged.current = false; return; }
          setExpanded(
            (current) =>
              !current
          );
        }}
        aria-label={tx("Controles de la misión hacia {{title}}", { title: activeExperience.title })}
        title={tx("Misión activa: {{title}}", { title: activeExperience.title })}
        style={{
          position: "fixed",
          right: "18px",
          bottom: "84px",
          zIndex: 10002,
          transform: shift,
          touchAction: "none",

          width: "64px",
          height: "64px",

          borderRadius:
            "50%",

          border:
            "3px solid rgba(255,255,255,0.92)",

          background:
            "linear-gradient(145deg, #ff00c8 0%, #FF00FF 100%)",

          color:
            "#FFFFFF",

          boxShadow:
            "0 10px 30px rgba(255,0,122,0.42)",

          cursor:
            "pointer",

          display:
            "flex",

          alignItems:
            "center",

          justifyContent:
            "center",

          padding: 0,
        }}
      >
        <span
          aria-hidden="true"
          style={{
            fontSize:
              "27px",

            lineHeight: 1,
          }}
        >
          {expanded
            ? "×"
            : "🧭"}
        </span>

        {!expanded && (
          <>
            <span
              aria-hidden="true"
              style={{
                position:
                  "absolute",

                top: "-2px",
                right: "-2px",

                width:
                  "17px",

                height:
                  "17px",

                borderRadius:
                  "50%",

                backgroundColor:
                  "#41E28A",

                border:
                  "3px solid #FFFFFF",
              }}
            />

            <span
              aria-hidden="true"
              className="active-journey-pulse"
            />
          </>
        )}
      </button>

      {!expanded && (
        <button
          type="button"
          onClick={
            handleCaptureMemory
          }
          aria-label={tx("Tomar fotografía durante la misión")}
          title={tx("Guardar recuerdo")}
          style={{
            position: "fixed",
            right: "94px",
            bottom: "91px",
            transform: shift,
            zIndex: 10002,
            width: "50px",
            height: "50px",
            display: "grid",
            placeItems: "center",
            borderRadius: "17px",
            border:
              "2px solid rgba(255,255,255,0.90)",
            background:
              "linear-gradient(145deg, #FF3DE8, #D4008D)",
            color: "#FFFFFF",
            boxShadow:
              "0 9px 24px rgba(255,0,184,0.38)",
            cursor: "pointer",
          }}
        >
          <Camera
            size={24}
            strokeWidth={2.1}
          />
        </button>
      )}

      {!expanded && (
        <div
          style={{
            position:
              "fixed",

            right:
              "18px",

            bottom:
              "52px",

            transform: shift,

            zIndex:
              10000,

            maxWidth:
              "190px",

            padding:
              "6px 10px",

            borderRadius:
              "999px",

            backgroundColor:
              "rgba(10,10,10,0.92)",

            color:
              "#FFFFFF",

            fontSize:
              "11px",

            fontWeight:
              700,

            textAlign:
              "center",

            boxShadow:
              "0 5px 18px rgba(0,0,0,0.28)",

            whiteSpace:
              "nowrap",

            overflow:
              "hidden",

            textOverflow:
              "ellipsis",
          }}
        >
          {tx("Misión activa")} ·{" "}
          {
            activeExperience.title
          }
        </div>
      )}

      <style>
        {`
          @keyframes activeJourneyPulse {
            0% {
              transform: scale(0.82);
              opacity: 0.75;
            }

            70% {
              transform: scale(1.55);
              opacity: 0;
            }

            100% {
              transform: scale(1.55);
              opacity: 0;
            }
          }

          .active-journey-pulse {
            position: absolute;
            inset: -7px;
            border: 3px solid rgba(255, 0, 122, 0.65);
            border-radius: 50%;
            pointer-events: none;
            animation: activeJourneyPulse 1.8s ease-out infinite;
          }
        `}
      </style>
    </>
  );
}
