import { noteTrial } from "../engine/trial.ts";
import { readDraft } from "../engine/pilotDraft";
import InviteFriends from "../components/journey/InviteFriends";
import SeasonNotices from "../components/places/SeasonNotices";
import { noticesForPlace } from "../data/seasonNotices";
import SeeCollectible from "../components/guardians/SeeCollectible";
import { figureForMission } from "../engine/arCollection";
import MissionARButton from "../components/ar/MissionARButton";
import { placeCode } from "../engine/memoryPlaceLink";
import { findStampRouteForExperience } from "../data/stampRoutes";
import { loadStamps } from "../engine/stampStorage";
import { authorizeMissionStart } from "../engine/missionStartPolicy";
import { useWeather } from "../context/useWeather";
import StampRouteLink from "../components/routes/StampRouteLink";
import PageHeader from "../components/ui/PageHeader";
import SponsoredTag from "../components/places/SponsoredTag";
import PlaceGallery from "../components/places/PlaceGallery";
import ClientExtras from "../components/places/ClientExtras";
import {
  useState, useEffect,
} from "react";

import {
  Link,
  useLocation,
  useNavigate,
  useParams,
} from "react-router-dom";

import {
  Car,
  CalendarDays,
  Clock3,
  Compass,
  Footprints,
  MapPin,
  Route,
  Sparkles,
  Star,
  Wallet,
} from "lucide-react";

import type {
  LucideIcon,
} from "lucide-react";

import {
  catalog,
} from "../data/catalog";

import ExpeditionMap from "../components/ExpeditionMap";
import MemoryPreviewModal from "../components/sharing/MemoryPreviewModal";

import {
  Theme,
} from "../styles/theme";

import {
  useJourney,
} from "../context/useJourney";

import {
  loadTrack,
} from "../engine/trackingEngine";

import {
  getHospesMessage,
} from "../engine/hospesContextEngine";
import {
  getVerifiedHuariqueProfile,
} from "../engine/huariqueEngine";
import {
  getExperienceScheduleLabel,
} from "../engine/experienceScheduleEngine";
import { getMemoryCardDescriptor, getPlaceCategoryLabel } from "../engine/experiencePresentation";

import type {
  Experience,
} from "../types/experience";
import { difficultyLabels } from "../types/difficulty";

import type {
  TimelineItem,
} from "../types/tracking/tracking";

import type {
  MemoryCardData,
} from "../types/memoryCard";


import { loadUserProfile } from "../data/user";
import { getMissionGrade } from "../engine/missionPoints";
import { tx } from "../i18n";

const CYAN = "var(--link, #39E7FF)";
const MAGENTA = "var(--day-pink, #FF00FF)";

type InfoItem = {
  label: string;
  value: string;
  icon: LucideIcon;
};

function readTextField(
  experience: Experience,
  key: string
): string | null {
  const record =
    experience as unknown as Record<
      string,
      unknown
    >;

  const value =
    record[key];

  if (
    typeof value !== "string"
  ) {
    return null;
  }

  const clean =
    value.trim();

  return clean.length > 0
    ? clean
    : null;
}

function getTypeLabel(
  type: Experience["type"]
): string {
  switch (type) {
    case "restaurant":
      return tx("Restaurante");
    case "cafe":
      return tx("Café");
    case "bar":
      return "Bar";
    case "nightclub":
      return tx("Vida nocturna");
    case "hotel":
      return "Hotel";
    case "museum":
      return tx("Museo");
    case "festival":
      return tx("Festividad");
    case "craft":
      return tx("Artesanía");
    case "event":
      return tx("Evento");
    case "food_route":
      return tx("Ruta gastronómica");
    case "expedition":
    default:
      return tx("Misión local");
  }
}

function Expedition() {
  const {
    slug,
  } = useParams();
  const invited = useLocation().pathname.startsWith("/invita/");

  const navigate =
    useNavigate();

  const {
    journey,
    startWalking,
    resumeWalking,
  } = useJourney();
  const { weatherAt, isLoading: weatherLoading, error: weatherError } = useWeather();

  const expedition =
    catalog.find(
      (experience) =>
        experience.slug === slug
    ) ?? null;

  useEffect(()=>{
    if(import.meta.env.MODE==="piloto" && expedition)noteTrial("views",expedition.experienceId);
  },[expedition]);

  const [
    shareOpen,
    setShareOpen,
  ] = useState(false);

  const [
    activeMemory,
    setActiveMemory,
  ] =
    useState<MemoryCardData | null>(
      null
    );

  if (!expedition) {
    return (
      <div
        style={{
          minHeight:
            "100vh",
          display:
            "grid",
          placeItems:
            "center",
          padding:
            Theme.Space.xl,
          background:
            "var(--c-background, #090A12)",
          color:
            "var(--c-text)",
        }}
      >
        <div
          style={{
            textAlign:
              "center",
          }}
        >
          <h1>
            {tx("Misión no encontrada")}
          </h1>

          <button
            type="button"
            onClick={() =>
              navigate(
                "/explorer"
              )
            }
          >
            {tx("Volver a explorar")}
          </button>
        </div>
      </div>
    );
  }

  const grade = getMissionGrade(expedition);
  const visited = loadUserProfile().visitedExperiences.includes(expedition.experienceId);
  const isSameExperience =
    journey.experience
      ?.experienceId ===
    expedition.experienceId;

  const persistedTrack =
    isSameExperience
      ? loadTrack(
          expedition.experienceId
        )
      : null;

  const currentTrack =
    isSameExperience && journey.startedAt !== null
      ? {
          experienceId:
            expedition.experienceId,
          sessionId: persistedTrack?.sessionId ?? String(journey.startedAt),
          startedAt: journey.startedAt,
          timeline: journey.timeline,
          completedAt: persistedTrack?.completedAt,
        }
      : null;

  const localDraft = import.meta.env.MODE === "piloto" && import.meta.env.VITE_PILOT_WEB !== "1"
    ? readDraft(expedition.experienceId) : undefined;
  const previewOnly = import.meta.env.MODE === "piloto" && expedition.type === "expedition" &&
    expedition.advancePlanning && !isSameExperience ? figureForMission(expedition.experienceId) : undefined;

  const isTrackingActive =
    isSameExperience &&
    (journey.state === "WALKING" || journey.state === "CAMERA_OPEN" || journey.state === "POINT_SAVED");

  const hospesMessage =
    getHospesMessage({
      screen:
        "expedition",
      experience:
        expedition,
      timeline:
        currentTrack
          ?.timeline ?? [],
    });

  const huarique =
    getVerifiedHuariqueProfile(
      expedition
    );

  const distance =
    readTextField(
      expedition,
      "distance"
    );

  const driveTime =
    readTextField(
      expedition,
      "driveTime"
    );

  const walkTime =
    readTextField(
      expedition,
      "walkTime"
    );

  const duration =
    readTextField(
      expedition,
      "duration"
    );

  const averagePricePen =
    "averagePricePen" in expedition &&
    typeof expedition.averagePricePen === "number"
      ? expedition.averagePricePen
      : null;

  const price =
    readTextField(expedition, "price") ??
    (averagePricePen !== null
      ? tx("S/ {{price}} aprox.", {
          price: averagePricePen,
        })
      : "priceFromPen" in expedition &&
          typeof expedition.priceFromPen === "number"
        ? tx("Desde S/ {{price}}", {
            price: expedition.priceFromPen,
          })
      : null);

  const paymentMethods =
    "paymentMethods" in expedition &&
    Array.isArray(expedition.paymentMethods)
      ? expedition.paymentMethods
          .map((method) => {
            if (method === "cash") return tx("Efectivo");
            if (method === "card") return tx("Tarjeta");
            return "Yape";
          })
          .join(", ")
      : null;

  const admissionRequired =
    "admissionRequired" in expedition ? expedition.admissionRequired : undefined;

  const difficulty =
    expedition.type === "expedition"
      ? tx(difficultyLabels[expedition.difficulty])
      : null;

  const openingHours =
    getExperienceScheduleLabel(expedition);
  const isGalleryCafe = expedition.placeCategory === "gallery_cafe";
  const typeLabel = isGalleryCafe && expedition.placeCategory
    ? getPlaceCategoryLabel(expedition.placeCategory)
    : getTypeLabel(expedition.type);

  const localTip =
    huarique?.hospesTip ??
    readTextField(
      expedition,
      "hospesTip"
    ) ??
    readTextField(
      expedition,
      "hospes"
    );
  // Sin consejo propio no hay «Dato local»: repetir la descripción se veía como un error.

  const information:
    InfoItem[] = [
    {
      label: tx("Zona"),
      value:
        expedition.city,
      icon: MapPin,
    },
    ...(expedition.address
      ? [
          {
            label: tx("Dirección"),
            value: expedition.address,
            icon: MapPin,
          } satisfies InfoItem,
        ]
      : []),
    {
      label: tx("Tipo"),
      value: typeLabel,
      icon: Compass,
    },
    ...(openingHours
      ? [
          {
            label:
              tx("Horario"),
            value:
              openingHours,
            icon:
              Clock3,
          } satisfies InfoItem,
        ]
      : []),
    ...(isGalleryCafe && "reservationRequired" in expedition && typeof expedition.reservationRequired === "boolean"
      ? [{
          label: tx("Reserva"),
          value: expedition.reservationRequired ? tx("Se requiere reserva") : tx("Sin reserva"),
          icon: CalendarDays,
        }]
      : []),
    ...(distance
      ? [
          {
            label:
              tx("Distancia"),
            value:
              distance,
            icon:
              Route,
          } satisfies InfoItem,
        ]
      : []),
    ...(walkTime
      ? [
          {
            label:
              tx("Caminando"),
            value:
              walkTime,
            icon:
              Footprints,
          } satisfies InfoItem,
        ]
      : []),
    ...(driveTime
      ? [
          {
            label:
              tx("Vehículo"),
            value:
              driveTime,
            icon:
              Car,
          } satisfies InfoItem,
        ]
      : []),
    ...(duration
      ? [
          {
            label:
              tx("Duración"),
            value:
              duration,
            icon:
              Clock3,
          } satisfies InfoItem,
        ]
      : []),
    ...(price
      ? [
          {
            label:
              tx("Presupuesto"),
            value:
              price,
            icon:
              Wallet,
          } satisfies InfoItem,
        ]
      : []),
    ...(paymentMethods
      ? [
          {
            label: tx("Pago"),
            value: paymentMethods,
            icon: Wallet,
          } satisfies InfoItem,
        ]
      : []),
    ...(admissionRequired !== undefined
      ? [
          {
            label: tx("Entrada"),
            value: admissionRequired ? tx("Sí") : tx("Ingreso libre"),
            icon: Wallet,
          } satisfies InfoItem,
        ]
      : []),
    ...(difficulty
      ? [
          {
            label:
              tx("Intensidad"),
            value:
              difficulty,
            icon:
              Star,
          } satisfies InfoItem,
        ]
      : []),
  ];

  function handleAR() {
    if (!isTrackingActive) {
      handleStart(true);
      return;
    }
    if (journey.state !== "WALKING") resumeWalking();
    navigate("/ar");
  }

  function handleStart(withAR = false) {
  if (!expedition) {
    return;
  }

  if (!navigator.geolocation) {
    alert(
      tx("Tu dispositivo no permite usar la ubicación.")
    );
    return;
  }

  const confirmedExpedition: Experience =
    expedition;

  // Misión de sellos: no hay un punto de partida ni una meta fija. Se avisa igual que en las demás.
  const stampRoute = findStampRouteForExperience(slug);
  if (!withAR && stampRoute?.missionXp) {
    const text = (message: string) => message.split("\n").map(line => tx(line)).join("\n");
    if (authorizeMissionStart(confirmedExpedition, weatherLoading || weatherError ? null : weatherAt(confirmedExpedition), new Date(), {
      block: message => window.alert(text(message)), confirm: message => window.confirm(text(message)),
    })) navigate("/ruta/" + stampRoute.id);
    return;
  }

  const missionStarted =
    startWalking(
      confirmedExpedition
    );

  if (missionStarted) {
    navigate("/journey", withAR ? { state: { startAR: confirmedExpedition.experienceId } } : undefined);
  }
}

  // La misión de sellos tiene un solo botón grande, que además cuenta lo que falta.
  const routeHere = findStampRouteForExperience(slug);
  const stampMission = routeHere?.missionXp ? routeHere : undefined;
  const stampsWon = stampMission ? stampMission.stops.filter(s => loadStamps(stampMission.id).includes(s.id)).length : 0;
  const stampsLeft = stampMission ? stampMission.stops.length - stampsWon : undefined;

  return (
    <div
      style={{
        minHeight:
          "100vh",
        padding:
          "14px 12px 36px",
        boxSizing:
          "border-box",
        background:
          "var(--day-background, radial-gradient(circle at 85% 5%, rgba(57,231,255,0.07), transparent 25%), radial-gradient(circle at 15% 22%, rgba(255,0,255,0.07), transparent 28%), #090A12)",
        color:
          "var(--c-text)",
      }}
    >
      <main
        style={{
          width: "100%",
          maxWidth:
            "680px",
          margin:
            "0 auto",
        }}
      >
        <PageHeader contextual />

        {!stampMission && <StampRouteLink slug={slug} />}

        {invited && <p className="invite-welcome" role="status">
          {tx("🗺️ Te invitaron a esta misión. Cuando estén todos en el punto de encuentro, toquen «Comenzar misión».")}</p>}

        <SeasonNotices notices={noticesForPlace(expedition.experienceId)} />

        {/* BLOQUE PRINCIPAL COMPACTO: lugar + Hospes + acción */}
        <section
          style={{
            marginBottom:
              "10px",
            padding:
              "14px 15px",
            borderRadius:
              "20px",
            border:
              "1px solid var(--tinted-line, rgba(255,0,255,0.16))",
            background:
              "var(--day-surface, linear-gradient(145deg, rgba(24,18,32,0.96), rgba(8,16,29,0.96)))",
            boxShadow:
              "var(--day-shadow, 0 14px 38px rgba(0,0,0,0.26))",
          }}
        >
          <div
            style={{
              display:
                "flex",
              alignItems:
                "center",
              justifyContent:
                "space-between",
              gap: "10px",
              marginBottom:
                "5px",
            }}
          >
            <span
              style={{
                color:
                  MAGENTA,
                fontSize:
                  "max(9px, var(--floor-micro))",
                fontWeight:
                  900,
                letterSpacing:
                  "0.13em",
                textTransform:
                  "uppercase",
              }}
            >
              {isGalleryCafe && expedition.listingStatus && expedition.listingStatus !== "sponsored"
                ? getMemoryCardDescriptor(expedition.placeCategory ?? expedition.type, expedition.listingStatus)
                : typeLabel}
            </span>

            <SponsoredTag place={expedition} />

            {isTrackingActive && (
              <span
                style={{
                  padding:
                    "5px 8px",
                  borderRadius:
                    "999px",
                  border:
                    "1px solid var(--tinted-line, rgba(255,0,255,0.36))",
                  background:
                    "var(--pink-wash, rgba(255,0,255,0.10))",
                  color:
                    "var(--day-pink, #FF74FF)",
                  fontSize:
                    "max(9px, var(--floor-micro))",
                  fontWeight:
                    850,
                }}
              >
                ● {tx("Activa")}
              </span>
            )}
          </div>

          <div className={import.meta.env.MODE === "piloto" ? "place-with-ar" + (stampMission ? " place-with-ar--small" : "") : undefined}>
          <h1 className="guide-title"
            style={{
              margin: 0,
              color:
                "var(--c-text)",
              fontFamily:
                Theme.Typography.title,
              fontSize:
                "clamp(1.8rem, 7vw, 2.35rem)",
              lineHeight:
                1.05,
            }}
          >
            {expedition.title}
            {expedition.isActive !== false && <small className="mission-worth">
              {grade.stars > 0 && `${"★".repeat(grade.stars)} `}{tx(grade.label)}<br />{visited ? tx("Ya la cumpliste") : `${grade.points} XP`}
            </small>}
          </h1>
            {previewOnly ? (
              <SeeCollectible id={previewOnly.id} name={previewOnly.name} place={expedition.title}/>
            ) : import.meta.env.MODE === "piloto" && expedition.isActive && (
              <MissionARButton place={expedition.title} start={!isTrackingActive}
                waiting={journey.state === "WALKING" && !journey.startedAt}
                onClick={handleAR} />
            )}
          </div>

          <button
            type="button"
            onClick={
              isTrackingActive
                ? () =>
                    navigate(
                      "/journey"
                    )
                : () => handleStart()
            }
            style={{
              width: "100%",
              minHeight:
                "48px",
              marginTop:
                "11px",
              border: "none",
              borderRadius:
                "14px",
              background:
                `var(--day-action, linear-gradient(135deg, ${MAGENTA}, #D5009D))`,
              color:
                "#FFFFFF",
              fontSize:
                "max(13px, var(--floor-secondary))",
              fontWeight:
                900,
              cursor:
                "pointer",
              boxShadow:
                "var(--day-shadow, 0 10px 26px rgba(255,0,255,0.22))",
            }}
          >
            {isTrackingActive
              ? `${tx("Misión activa · Ver recorrido")} →`
              : stampsLeft === 0 ? `${tx("¡Ya tienes todos los sellos!")} →`
              : stampsWon ? `${stampsLeft === 1 ? tx("Te falta 1 sello") : tx("Te faltan {{n}} sellos", { n: stampsLeft })} →`
              : `${tx("Comenzar misión")} →`}
          </button>

          {import.meta.env.MODE === "piloto" && import.meta.env.VITE_PILOT_WEB !== "1" && expedition.city === "Huancayo" && expedition.isActive && (
            <button type="button" className="pilot-shortcut" onClick={() =>
              navigate("/grupo/?mision=" + encodeURIComponent(placeCode(expedition.experienceId)))}>
              {tx("Invitar a mi grupo")}
            </button>
          )}
          {import.meta.env.VITE_PILOT_WEB === "1" && expedition.isActive && <InviteFriends key={expedition.experienceId} place={expedition} />}
          {expedition.description && (
            <p
              style={{
                margin:
                  "7px 0 10px",
                color:
                  "var(--day-soft, rgba(255,255,255,0.64))",
                fontSize:
                  "max(12px, var(--floor-secondary))",
                lineHeight:
                  1.45,
              }}
            >
              {expedition.description}
            </p>
          )}

          <PlaceGallery place={expedition} />
          <ClientExtras place={expedition} />

          {localDraft && <aside className="pilot-draft-notice">
            <small>{tx("Borrador de esta PC")} · {localDraft.promotion ? tx("Publicidad de ejemplo") : tx("Vista privada")}</small>
            {localDraft.address && <p>{localDraft.address}</p>}
            {localDraft.promotion && <>
              <strong>{localDraft.promotion.gift}</strong>
              <p>{localDraft.promotion.condition} · {tx("Sin valor de canje.")}</p>
            </>}
            <Link to={"/admin/piloto?lugar="+encodeURIComponent(expedition.experienceId)}>{tx("Editar borrador")} →</Link>
            <Link to="/admin/piloto">{tx("Sugerencias y quejas")} →</Link>
          </aside>}

          {huarique && (
            <aside
              style={{
                margin: "9px 0 10px",
                padding: "10px",
                borderRadius: "13px",
                border: "1px solid var(--tinted-line, rgba(255,61,232,0.24))",
                background: "var(--cool-wash, linear-gradient(145deg, rgba(255,61,232,0.10), rgba(57,231,255,0.06)))",
              }}
            >
              <strong
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "5px",
                  color: "var(--day-pink, #FF74FF)",
                  fontSize: "max(10px, var(--floor-micro))",
                  letterSpacing: "0.07em",
                  textTransform: "uppercase",
                }}
              >
                <Sparkles size={13} />
                {tx("Huarique verificado")}
              </strong>
              <p style={{ margin: "6px 0 0", color: "var(--day-body, rgba(255,255,255,0.76))", fontSize: "max(11px, var(--floor-secondary))", lineHeight: 1.42 }}>
                <b>{tx("Por qué es un huarique")}:</b>{" "}
                {huarique.reason}
              </p>
              {huarique.signatureDish && (
                <p style={{ margin: "5px 0 0", color: CYAN, fontSize: "max(10px, var(--floor-micro))", fontWeight: 750 }}>
                  {tx("Plato recomendado")}: {huarique.signatureDish}
                </p>
              )}
              {huarique.hospesTip && (
                <p style={{ margin: "5px 0 0", color: "var(--day-pink, #FFB8F2)", fontSize: "max(10px, var(--floor-micro))", fontWeight: 750 }}>
                  {tx("Consejo de Hospes")}: {huarique.hospesTip}
                </p>
              )}
            </aside>
          )}

          <div
            style={{
              display:
                "grid",
              gridTemplateColumns:
                "34px minmax(0,1fr)",
              gap: "9px",
              alignItems:
                "start",
              paddingTop:
                "9px",
              borderTop:
                "1px solid var(--line, rgba(255,255,255,0.06))",
            }}
          >
            <div
              style={{
                width: "34px",
                height:
                  "34px",
                display:
                  "grid",
                placeItems:
                  "center",
                borderRadius:
                  "11px",
                border:
                  "1px solid var(--tinted-line, rgba(255,0,255,0.26))",
                background:
                  "var(--pink-wash, rgba(255,0,255,0.08))",
                color:
                  MAGENTA,
              }}
            >
              <Sparkles
                size={17}
                strokeWidth={2}
              />
            </div>

            <div>
              <strong
                style={{
                  display:
                    "block",
                  color:
                    MAGENTA,
                  fontSize:
                    "max(11px, var(--floor-secondary))",
                  marginBottom:
                    "3px",
                }}
              >
                {hospesMessage.title}
              </strong>

              <p
                style={{
                  margin: 0,
                  color:
                    "var(--day-body, rgba(255,255,255,0.74))",
                  fontSize:
                    "max(11px, var(--floor-secondary))",
                  lineHeight:
                    1.4,
                }}
              >
                {hospesMessage.message}
              </p>
            </div>
          </div>

        </section>

        {/* EL MAPA ES EL PROTAGONISTA */}
        <ExpeditionMap
          expedition={
            expedition
          }
          track={
            currentTrack
          }
          onSelectShare={(
            data
          ) => {
            setActiveMemory(
              data
            );
            setShareOpen(
              true
            );
          }}
        />

        {/* DATOS ÚTILES COMPACTOS, DESPUÉS DEL MAPA */}
        <section
          style={{
            marginTop:
              "10px",
            padding:
              "11px 12px",
            borderRadius:
              "17px",
            border:
              "1px solid var(--cool-line, rgba(57,231,255,0.20))",
            background:
              "var(--cool-wash, linear-gradient(145deg, rgba(57,231,255,0.085), rgba(13,22,36,0.96)))",
            boxShadow:
              "var(--day-shadow, 0 12px 30px rgba(0,0,0,0.22))",
          }}
        >
          <div
            style={{
              display:
                "flex",
              alignItems:
                "center",
              gap: "7px",
              marginBottom:
                "8px",
            }}
          >
            <Sparkles
              size={15}
              color={CYAN}
            />

            <strong
              style={{
                color: CYAN,
                fontSize:
                  "max(10px, var(--floor-micro))",
                letterSpacing:
                  "0.10em",
                textTransform:
                  "uppercase",
              }}
            >
              {tx("Lo esencial")}
            </strong>
          </div>

          <div
            style={{
              display:
                "flex",
              flexWrap:
                "wrap",
              gap: "6px",
            }}
          >
            {information.map(
              ({
                label,
                value,
                icon: Icon,
              }) => (
                <div
                  key={`${label}-${value}`}
                  style={{
                    minHeight:
                      "36px",
                    display:
                      "inline-flex",
                    alignItems:
                      "center",
                    gap: "6px",
                    padding:
                      "6px 8px",
                    boxSizing:
                      "border-box",
                    borderRadius:
                      "11px",
                    border:
                      "1px solid var(--line, rgba(255,255,255,0.055))",
                    background:
                      "var(--day-inset, rgba(255,255,255,0.032))",
                  }}
                >
                  <Icon
                    size={14}
                    strokeWidth={1.9}
                    color={CYAN}
                  />

                  <div>
                    <span
                      style={{
                        display:
                          "block",
                        color:
                          "var(--day-soft, rgba(255,255,255,0.42))",
                        fontSize:
                          "max(7px, var(--floor-micro))",
                        fontWeight:
                          700,
                        lineHeight:
                          1,
                      }}
                    >
                      {label}
                    </span>

                    <strong
                      style={{
                        display:
                          "block",
                        marginTop:
                          "2px",
                        color:
                          CYAN,
                        fontSize:
                          "max(9px, var(--floor-micro))",
                        lineHeight:
                          1.1,
                      }}
                    >
                      {value}
                    </strong>
                  </div>
                </div>
              )
            )}
          </div>

          {localTip && (
            <p
              style={{
                margin:
                  "8px 1px 0",
                color:
                  "var(--day-soft, rgba(255,255,255,0.62))",
                fontSize:
                  "max(9px, var(--floor-micro))",
                lineHeight:
                  1.35,
              }}
            >
              <span
                style={{
                  color:
                    MAGENTA,
                  fontWeight:
                    900,
                }}
              >
                {tx("Dato local")} ·{" "}
              </span>
              {localTip}
            </p>
          )}
          {expedition.programLinks && expedition.programLinks.length > 0 && (
            <nav aria-label={tx("Cartelera de actividades")} style={{ display: "flex", flexWrap: "wrap", gap: "12px" }}>
              {expedition.programLinks.map(({ platform, url }) => (
                <a
                  key={platform}
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ display: "inline-flex", alignItems: "center", minHeight: "44px", color: CYAN, fontSize: "max(13px, var(--floor-secondary))" }}
                >
                  {tx("Ver programación en {{platform}}", { platform })}
                </a>
              ))}
            </nav>
          )}
        </section>

        {shareOpen &&
          activeMemory && (
            <MemoryPreviewModal
              isOpen={
                shareOpen
              }
              onClose={() =>
                setShareOpen(
                  false
                )
              }
              memoryData={
                activeMemory
              }
              experienceContext={
                expedition
              }
              mapContext={{
                center: [
                  expedition.latitude,
                  expedition.longitude,
                ],
                path:
                  currentTrack
                    ? currentTrack.timeline
                        .filter(
                          (
                            item: TimelineItem
                          ) =>
                            item.type !==
                            "memory"
                        )
                        .map(
                          (
                            item: TimelineItem
                          ) =>
                            [
                              item.lat,
                              item.lng,
                            ] as [
                              number,
                              number,
                            ]
                        )
                    : [],
                memories:
                  currentTrack
                    ? currentTrack.timeline.filter(
                        (
                          item: TimelineItem
                        ) =>
                          item.type ===
                          "memory"
                      )
                    : [],
              }}
            />
          )}
      </main>
    </div>
  );
}

export default Expedition;
