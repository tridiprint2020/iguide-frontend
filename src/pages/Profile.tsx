import FeedbackButton from "../components/pilot/FeedbackButton";
import {
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  Award,
  Heart,
  House,
  Loader2,
  MapPin,
  Navigation,
  Sparkles,
  Star,
  UserRound,
  Volume2,
  VolumeX,
} from "lucide-react";

import {
  useNavigate,
} from "react-router-dom";

import {
  loadUserProfile,
} from "../data/user";

import {
  catalog,
} from "../data/catalog";

import {
  loadReturnPoint,
  saveReturnPoint,
} from "../engine/returnPointEngine";

import LocalityIndexCard from "../components/profile/LocalityIndexCard";
import GuardianCollectionLink from "../components/guardians/GuardianCollectionLink";

import SkinToggle from "../components/SkinToggle";
import BrandLogo from "../components/BrandLogo";

import {
  Theme,
} from "../styles/theme";

import type {
  UserProfile,
} from "../types/user/user";
import { tx } from "../i18n";
import {
  sensoryFeedbackEngine,
} from "../engine/sensoryFeedbackEngine";

function Profile() {
  const navigate =
    useNavigate();

  const [
    profile,
    setProfile,
  ] = useState<UserProfile>(
    () => loadUserProfile()
  );

  const [
    returnPoint,
    setReturnPoint,
  ] = useState(
    () => loadReturnPoint()
  );

  const [
    savingReturnPoint,
    setSavingReturnPoint,
  ] = useState(false);

  const [
    returnPointFeedback,
    setReturnPointFeedback,
  ] = useState<string | null>(
    null
  );

  const [
    sensoryFeedbackEnabled,
    setSensoryFeedbackEnabled,
  ] = useState(
    () => sensoryFeedbackEngine.isEnabled()
  );

  useEffect(() => {
    function refreshProfile() {
      setProfile(
        loadUserProfile()
      );

      setReturnPoint(
        loadReturnPoint()
      );
    }

    window.addEventListener(
      "iguide-user-updated",
      refreshProfile
    );

    window.addEventListener(
      "storage",
      refreshProfile
    );

    return () => {
      window.removeEventListener(
        "iguide-user-updated",
        refreshProfile
      );

      window.removeEventListener(
        "storage",
        refreshProfile
      );
    };
  }, []);

  const totalActiveExperiences =
    useMemo(
      () =>
        catalog.filter(
          (experience) =>
            experience.isActive !==
            false
        ).length,
      []
    );

  const visitedCount =
    new Set(
      profile.visitedExperiences
    ).size;

  const favoriteCount =
    profile.favorites.length;

  const achievementCount =
    profile.achievements.length;

  const currentLevelXp =
    profile.experience % 300;

  const xpToNextLevel =
    currentLevelXp === 0 &&
    profile.experience > 0
      ? 300
      : 300 - currentLevelXp;

  const levelProgress =
    Math.min(
      Math.round(
        (
          currentLevelXp /
          300
        ) * 100
      ),
      100
    );

  const cityProgress =
    totalActiveExperiences > 0
      ? Math.min(
          Math.round(
            (
              visitedCount /
              totalActiveExperiences
            ) * 100
          ),
          100
        )
      : 0;

  const displayName =
    profile.name?.trim() ||
    tx("Explorador");

  function handleSaveReturnPoint() {
    if (
      !navigator.geolocation ||
      savingReturnPoint
    ) {
      setReturnPointFeedback(
        tx("Este dispositivo no permite obtener tu ubicación.")
      );
      return;
    }

    setSavingReturnPoint(true);
    setReturnPointFeedback(null);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const point = saveReturnPoint(
          position.coords.latitude,
          position.coords.longitude,
          tx("Mi hotel / punto de regreso")
        );

        setReturnPoint(point);
        setSavingReturnPoint(false);
        setReturnPointFeedback(
          tx("Punto de regreso guardado. La casita permanecerá en tu mapa.")
        );
      },
      () => {
        setSavingReturnPoint(false);
        setReturnPointFeedback(
          tx("No pude leer tu ubicación. Activa el GPS y vuelve a intentarlo.")
        );
      },
      {
        enableHighAccuracy: true,
        maximumAge: 5000,
        timeout: 15000,
      }
    );
  }

  function openReturnDirections() {
    if (!returnPoint) {
      return;
    }

    window.open(
      `https://www.google.com/maps/dir/?api=1&destination=${returnPoint.lat},${returnPoint.lng}`,
      "_blank",
      "noopener,noreferrer"
    );
  }

  function toggleSensoryFeedback() {
    const nextEnabled =
      !sensoryFeedbackEnabled;

    sensoryFeedbackEngine.setEnabled(
      nextEnabled
    );
    setSensoryFeedbackEnabled(
      nextEnabled
    );

    if (nextEnabled) {
      sensoryFeedbackEngine.prepare();
      sensoryFeedbackEngine.memorySaved();
    }
  }

  return (
    <main
      style={{
        minHeight: "100vh",

        boxSizing: "border-box",

        padding:
          "16px 14px 40px",

        background:
          "var(--day-background, radial-gradient(circle at 50% 0%, rgba(59,130,246,0.10), transparent 32%), #0D0E13)",

        color:
          Theme.Colors.text,
      }}
    >
      <div
        style={{
          width: "100%",

          maxWidth: "620px",

          margin: "0 auto",
        }}
      >
        {/* CABECERA */}
        <header className="profile-top"
          style={{
            display: "flex",

            alignItems: "center",

            justifyContent:
              "space-between",

            gap: "12px",

            marginBottom: "20px",
          }}
        >
          <button
            type="button"
            onClick={() =>
              navigate("/")
            }
            style={{
              minHeight: "40px",

              display: "flex",

              alignItems: "center",

              gap: "7px",

              padding:
                "8px 13px",

              borderRadius:
                "12px",

              border:
                "1px solid var(--line, rgba(255,255,255,0.10))",

              background:
                "var(--day-inset, rgba(255,255,255,0.06))",

              color: "var(--c-text)",

              fontSize: "max(12px, var(--floor-secondary))",

              fontWeight: 750,

              cursor: "pointer",
            }}
          >
            <House
              size={16}
              strokeWidth={2.2}
            />

            {tx("Inicio")}
          </button>

          {import.meta.env.MODE==="piloto" && <FeedbackButton/>}
          <SkinToggle />
          <BrandLogo
            alt="I·GUIDE"
            style={{
              width: "68px",

              maxHeight: "46px",

              display: "block",

              objectFit: "contain",
            }}
          />
        </header>

        {/* IDENTIDAD */}
        <section
          style={{
            display: "flex",

            alignItems: "center",

            gap: "15px",

            marginBottom: "18px",

            padding: "18px",

            borderRadius: "22px",

            background:
              "var(--day-surface, linear-gradient(145deg, rgba(255,255,255,0.075), rgba(255,255,255,0.035)))",

            border:
              "1px solid var(--line, rgba(255,255,255,0.08))",

            boxShadow:
              "var(--day-shadow, 0 16px 35px rgba(0,0,0,0.22))",
          }}
        >
          <div
            aria-hidden="true"
            style={{
              width: "68px",

              height: "68px",

              flexShrink: 0,

              display: "flex",

              alignItems: "center",

              justifyContent:
                "center",

              borderRadius: "22px",

              background:
                "var(--day-action, linear-gradient(145deg, #FF00FF, #C60073))",

              color: "#FFFFFF",

              boxShadow:
                "var(--day-shadow, 0 10px 28px rgba(255,0,122,0.30))",
            }}
          >
            <UserRound
              size={31}
              strokeWidth={2}
            />
          </div>

          <div
            style={{
              minWidth: 0,

              flex: 1,
            }}
          >
            <span
              style={{
                display: "block",

                marginBottom: "4px",

                color:
                  Theme.Colors.primary,

                fontSize: "max(9px, var(--floor-micro))",

                fontWeight: 850,

                letterSpacing:
                  "0.12em",

                textTransform:
                  "uppercase",
              }}
            >
              {tx("Pasaporte local")}
            </span>

            <h1 className="guide-title"
              style={{
                margin: 0,

                color: "var(--c-text)",

                fontFamily:
                  Theme.Typography.title,

                fontSize:
                  "clamp(1.7rem, 7vw, 2.4rem)",

                lineHeight: 1.05,

                overflowWrap:
                  "anywhere",
              }}
            >
              {displayName}
            </h1>

            <p
              style={{
                margin:
                  "7px 0 0",

                color:
                  Theme.Colors.textSoft,

                fontSize: "max(12px, var(--floor-secondary))",
              }}
            >
              {tx("Nivel")} {profile.level} ·{" "}
              {profile.experience} XP
            </p>
          </div>
        </section>

        {/* PUNTO DE REGRESO */}
        <section
          style={{
            marginBottom: "18px",
            padding: "16px",
            borderRadius: "20px",
            border:
              "1px solid var(--cool-line, rgba(66,232,245,0.20))",
            background:
              "var(--cool-wash, linear-gradient(145deg, rgba(66,232,245,0.09), rgba(255,255,255,0.035)))",
            textAlign: "left",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "11px",
            }}
          >
            <span
              aria-hidden="true"
              style={{
                width: "42px",
                height: "42px",
                flex: "0 0 auto",
                display: "grid",
                placeItems: "center",
                borderRadius: "14px",
                border:
                  "1px solid var(--cool-line, rgba(66,232,245,0.26))",
                background:
                  "var(--cool-wash, rgba(66,232,245,0.09))",
                color: "var(--link, #42E8F5)",
              }}
            >
              <House size={21} />
            </span>

            <div style={{ minWidth: 0 }}>
              <h2
                style={{
                  margin: 0,
                  color: "var(--c-text)",
                  fontSize: "15px",
                }}
              >
                {tx("Mi punto de regreso")}
              </h2>

              <p
                style={{
                  margin: "3px 0 0",
                  color:
                    Theme.Colors.textSoft,
                  fontSize: "max(10px, var(--floor-micro))",
                  lineHeight: 1.4,
                }}
              >
                {returnPoint
                  ? tx("Tu punto está guardado. Puedes actualizarlo cuando cambies de hotel o lugar de partida.")
                  : tx("Guarda aquí tu hotel, alojamiento o lugar de partida para poder regresar.")}
              </p>
            </div>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns:
                returnPoint
                  ? "repeat(3, minmax(0, 1fr))"
                  : "1fr",
              gap: "7px",
              marginTop: "12px",
            }}
          >
            <button
              type="button"
              onClick={handleSaveReturnPoint}
              disabled={savingReturnPoint}
              style={{
                minHeight: "42px",
                border: "none",
                borderRadius: "12px",
                background: returnPoint
                  ? "var(--day-inset, rgba(255,255,255,0.08))"
                  : "var(--day-mint, #42E8F5)",
                color: returnPoint
                  ? "var(--c-text)"
                  : "#061013",
                fontSize: "max(10px, var(--floor-micro))",
                fontWeight: 850,
                cursor: savingReturnPoint
                  ? "wait"
                  : "pointer",
              }}
            >
              {savingReturnPoint ? (
                <Loader2 size={16} />
              ) : returnPoint ? (
                tx("Actualizar")
              ) : (
                tx("Guardar mi ubicación actual")
              )}
            </button>

            {returnPoint && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    navigate("/mapa?return=1")
                  }
                  style={returnPointButtonStyle}
                >
                  {tx("Ver casita")}
                </button>

                <button
                  type="button"
                  onClick={openReturnDirections}
                  style={{
                    ...returnPointButtonStyle,
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent:
                      "center",
                    gap: "5px",
                    border: "none",
                    background: "var(--day-pink, #FF20CE)",
                    color: "#FFFFFF",
                  }}
                >
                  <Navigation size={13} />
                  {tx("Cómo volver")}
                </button>
              </>
            )}
          </div>

          {returnPointFeedback && (
            <p
              role="status"
              style={{
                margin: "9px 0 0",
                color:
                  "var(--day-soft, rgba(255,255,255,0.70))",
                fontSize: "max(10px, var(--floor-micro))",
              }}
            >
              {returnPointFeedback}
            </p>
          )}
        </section>

        {/* RESPUESTA SENSORIAL */}
        <button
          type="button"
          onClick={toggleSensoryFeedback}
          aria-pressed={sensoryFeedbackEnabled}
          style={{
            width: "100%",
            marginBottom: "18px",
            padding: "13px 14px",
            display: "flex",
            alignItems: "center",
            gap: "11px",
            borderRadius: "18px",
            border:
              sensoryFeedbackEnabled
                ? "1px solid var(--tinted-line, rgba(255,61,232,0.25))"
                : "1px solid var(--line, rgba(255,255,255,0.08))",
            background:
              sensoryFeedbackEnabled
                ? "var(--cool-wash, linear-gradient(145deg, rgba(255,61,232,0.09), rgba(66,232,245,0.05)))"
                : "var(--day-inset, rgba(255,255,255,0.035))",
            color: "var(--c-text)",
            textAlign: "left",
            cursor: "pointer",
          }}
        >
          <span
            aria-hidden="true"
            style={{
              width: "40px",
              height: "40px",
              flex: "0 0 auto",
              display: "grid",
              placeItems: "center",
              borderRadius: "13px",
              color:
                sensoryFeedbackEnabled
                  ? "var(--link, #42E8F5)"
                  : "var(--day-soft, rgba(255,255,255,0.48))",
              background:
                sensoryFeedbackEnabled
                  ? "var(--cool-wash, rgba(66,232,245,0.09))"
                  : "var(--day-inset, rgba(255,255,255,0.05))",
            }}
          >
            {sensoryFeedbackEnabled ? (
              <Volume2 size={20} />
            ) : (
              <VolumeX size={20} />
            )}
          </span>

          <span
            style={{
              minWidth: 0,
              flex: 1,
            }}
          >
            <strong
              style={{
                display: "block",
                fontSize: "max(13px, var(--floor-secondary))",
              }}
            >
              {tx("Sonidos y vibración")}
            </strong>

            <span
              style={{
                display: "block",
                marginTop: "3px",
                color:
                  Theme.Colors.textSoft,
                fontSize: "max(10px, var(--floor-micro))",
                lineHeight: 1.35,
              }}
            >
              {tx("Respuesta sutil al iniciar, guardar una foto y llegar.")}
            </span>
          </span>

          <strong
            style={{
              color:
                sensoryFeedbackEnabled
                  ? "var(--card-title)"
                  : "var(--day-soft, rgba(255,255,255,0.42))",
              fontSize: "max(10px, var(--floor-micro))",
              letterSpacing: "0.05em",
              textTransform: "uppercase",
            }}
          >
            {sensoryFeedbackEnabled
              ? tx("Activados")
              : tx("Desactivados")}
          </strong>
        </button>

        {/* ÍNDICE DE LOCALIDAD */}
        <div
          style={{
            marginBottom: "18px",
          }}
        >
          <LocalityIndexCard
            profile={profile}
          />
        </div>

        {/* XP */}
        <section
          style={{
            marginBottom: "18px",

            padding: "17px",

            borderRadius: "20px",

            background:
              Theme.Colors.surface,

            border:
              "1px solid var(--line, rgba(255,255,255,0.07))",
          }}
        >
          <div
            style={{
              display: "flex",

              alignItems: "center",

              justifyContent:
                "space-between",

              gap: "12px",

              marginBottom: "10px",
            }}
          >
            <div
              style={{
                display: "flex",

                alignItems: "center",

                gap: "8px",
              }}
            >
              <Star
                size={18}
                strokeWidth={2.2}
                color={
                  Theme.Colors.primary
                }
              />

              <span
                style={{
                  color: "var(--c-text)",

                  fontSize: "max(13px, var(--floor-secondary))",

                  fontWeight: 800,
                }}
              >
                {tx("Progreso XP")}
              </span>
            </div>

            <strong
              style={{
                color:
                  Theme.Colors.primary,

                fontSize: "max(12px, var(--floor-secondary))",
              }}
            >
              {tx("Nivel")} {profile.level}
            </strong>
          </div>

          <div
            style={{
              width: "100%",

              height: "9px",

              overflow: "hidden",

              borderRadius: "999px",

              background:
                "var(--day-inset, rgba(255,255,255,0.08))",
            }}
          >
            <div
              style={{
                width:
                  `${levelProgress}%`,

                height: "100%",

                borderRadius:
                  "999px",

                background:
                  "linear-gradient(90deg, #FF00FF, #FF007A)",

                transition:
                  "width 0.35s ease",
              }}
            />
          </div>

          <div
            style={{
              display: "flex",

              justifyContent:
                "space-between",

              gap: "10px",

              marginTop: "8px",

              color:
                Theme.Colors.textSoft,

              fontSize: "max(10px, var(--floor-micro))",
            }}
          >
            <span>
              {profile.experience} {tx("XP acumulados")}
            </span>

            <span>
              {xpToNextLevel} {tx("XP para subir")}
            </span>
          </div>
        </section>

        {/* ESTADÍSTICAS */}
        <section className="profile-stats"
          style={{
            display: "grid",

            gridTemplateColumns:
              "repeat(2, minmax(0, 1fr))",

            gap: "10px",

            marginBottom: "18px",
          }}
        >
          <StatCard
            icon={MapPin}
            label={tx("Descubrimientos")}
            value={`${visitedCount}`}
            detail={tx("{{progress}}% de la ciudad", { progress: cityProgress })}
          />

          <StatCard
            icon={Heart}
            label={tx("Favoritos")}
            value={`${favoriteCount}`}
            detail={tx("Lugares guardados")}
          />

          <StatCard
            icon={Award}
            label={tx("Insignias")}
            value={`${achievementCount}`}
            detail={tx("Logros obtenidos")}
          />

          <StatCard
            icon={Sparkles}
            label={tx("Experiencias")}
            value={`${totalActiveExperiences}`}
            detail={tx("Disponibles ahora")}
          />
        </section>

        {/* EXPLORACIÓN */}
        <div style={{ marginBottom: 18 }}><GuardianCollectionLink /></div>

        <section
          style={{
            padding: "18px",

            borderRadius: "20px",

            background:
              "var(--day-surface, linear-gradient(145deg, rgba(255,0,255,0.10), rgba(255,255,255,0.035)))",

            border:
              "1px solid var(--tinted-line, rgba(255,0,255,0.20))",

            textAlign: "center",
          }}
        >
          <Sparkles
            size={24}
            strokeWidth={2}
            color={
              Theme.Colors.primary
            }
          />

          <h2
            style={{
              margin:
                "9px 0 5px",

              color: "var(--c-text)",

              fontSize: "17px",
            }}
          >
            {tx("Sigue aumentando tu localidad")}
          </h2>

          <p
            style={{
              margin:
                "0 0 14px",

              color:
                Theme.Colors.textSoft,

              fontSize: "max(11px, var(--floor-secondary))",

              lineHeight: 1.5,
            }}
          >
            {tx("Completa nuevas misiones, descubre lugares y vive Huancayo como alguien de aquí.")}
          </p>

          <button
            type="button"
            onClick={() =>
              navigate("/explorer")
            }
            style={{
              width: "100%",

              minHeight: "46px",

              border: "none",

              borderRadius: "13px",

              background:
                "var(--day-action, linear-gradient(145deg, #FF00FF, #E0008A))",

              color: "#FFFFFF",

              fontSize: "max(12px, var(--floor-secondary))",

              fontWeight: 850,

              cursor: "pointer",

              boxShadow:
                "var(--day-shadow, 0 9px 24px rgba(255,0,122,0.26))",
            }}
          >
            {tx("Explorar nuevas misiones")} →
          </button>
        </section>
      </div>
    </main>
  );
}

type StatIcon =
  typeof MapPin;

const returnPointButtonStyle = {
  minHeight: "42px",
  borderRadius: "12px",
  border:
    "1px solid var(--cool-line, rgba(66,232,245,0.22))",
  background:
    "var(--cool-wash, rgba(66,232,245,0.06))",
  color: "var(--link, #42E8F5)",
  fontSize: "max(10px, var(--floor-micro))",
  fontWeight: 850,
  cursor: "pointer",
} as const;

type StatCardProps = {
  icon: StatIcon;
  label: string;
  value: string;
  detail: string;
};

function StatCard({
  icon: Icon,
  label,
  value,
  detail,
}: StatCardProps) {
  return (
    <article
      style={{
        minHeight: "120px",

        boxSizing: "border-box",

        padding: "15px",

        borderRadius: "18px",

        background:
          Theme.Colors.surface,

        border:
          "1px solid var(--line, rgba(255,255,255,0.07))",

        boxShadow:
          "var(--day-shadow, 0 12px 26px rgba(0,0,0,0.17))",
      }}
    >
      <Icon
        size={18}
        strokeWidth={2.1}
        color={
          Theme.Colors.primary
        }
      />

      <strong
        style={{
          display: "block",

          marginTop: "11px",

          color: "var(--c-text)",

          fontSize: "22px",
        }}
      >
        {value}
      </strong>

      <span
        style={{
          display: "block",

          marginTop: "2px",

          color: "var(--c-text)",

          fontSize: "max(11px, var(--floor-secondary))",

          fontWeight: 750,
        }}
      >
        {label}
      </span>

      <span
        style={{
          display: "block",

          marginTop: "4px",

          color:
            Theme.Colors.textSoft,

          fontSize: "max(9px, var(--floor-micro))",
        }}
      >
        {detail}
      </span>
    </article>
  );
}

export default Profile;
