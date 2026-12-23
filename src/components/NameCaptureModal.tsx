import {
  useState,
} from "react";

import {
  Compass,
  Sparkles,
} from "lucide-react";

import type {
  FormEvent,
} from "react";

import type {
  UserProfile,
} from "../types/user/user";

import {
  loadUserProfile,
  saveUserProfile,
} from "../data/user";

import BrandLogo from "./BrandLogo";
import { tx } from "../i18n";
import { useTranslation } from "react-i18next";
import SkinToggle from "./SkinToggle";
import LanguageToggle from "./LanguageToggle";

interface NameCaptureModalProps {
  onClose: () => void;

  onProfileUpdated: (
    updatedUser: UserProfile
  ) => void;
}

export function NameCaptureModal({
  onClose,
  onProfileUpdated,
}: NameCaptureModalProps) {
  /* Suscribe toda la bienvenida al cambio ES/EN. */
  useTranslation();

  const [
    nameInput,
    setNameInput,
  ] = useState("");

  const [
    isSaving,
    setIsSaving,
  ] = useState(false);

  function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (isSaving) {
      return;
    }

    setIsSaving(true);

    const cleanName =
      nameInput
        .trim()
        .slice(0, 30);

    const finalName =
      cleanName ||
      tx("Explorador");

    const currentProfile =
      loadUserProfile();

    const updatedProfile:
      UserProfile = {
      ...currentProfile,

      name:
        finalName,

      firstVisit:
        false,
    };

    saveUserProfile(
      updatedProfile
    );

    onProfileUpdated(
      updatedProfile
    );

    onClose();
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="hospes-welcome-title"
      style={{
        position: "fixed",

        inset: 0,

        zIndex: 100000,

        display: "flex",

        alignItems: "safe center",

        justifyContent: "center",

        boxSizing: "border-box",

        padding: "14px",

        overflowY: "auto",

        background:
          "var(--scrim, rgba(3, 4, 12, 0.88))",

        backdropFilter:
          "blur(14px)",
      }}
    >
      <form className="onboard-user"
        onSubmit={
          handleSubmit
        }
        style={{
          position: "relative",

          width: "100%",

          maxWidth: "410px",

          boxSizing:
            "border-box",

          flexShrink: 0,
          overflow: "hidden",

          padding:
            "16px 20px 20px",

          borderRadius:
            "28px",

          border:
            "1px solid var(--tinted-line, rgba(255, 61, 232, 0.28))",

          background: "var(--card-bg)",

          boxShadow: "var(--dialog-shadow, 0 30px 90px rgba(0,0,0,.66), 0 0 38px rgba(255,61,232,.13))",

          color: "var(--c-text)",
        }}
      >
        <div className="welcome-tools">
          <SkinToggle />
          <LanguageToggle variant="welcome" />
        </div>

        <div
          aria-hidden="true"
          style={{
            position: "absolute",

            top: "-50px",

            left: "50%",

            width: "190px",

            height: "100px",

            transform:
              "translateX(-50%)",

            borderRadius:
              "50%",

            background:
              "var(--pink-wash, rgba(255, 61, 232, 0.16))",

            filter:
              "blur(35px)",

            pointerEvents:
              "none",
          }}
        />

        <div
          style={{
            position: "relative",

            zIndex: 2,

            display: "flex",

            flexDirection:
              "column",

            alignItems:
              "center",

            textAlign:
              "center",
          }}
        >
          <BrandLogo
            alt="I·GUIDE"
            style={{
              width: "112px",

              maxHeight:
                "72px",

              objectFit:
                "cover",

              display: "block",

              marginBottom:
                "10px",
            }}
          />

          <div
            aria-hidden="true"
            style={{
              position: "relative",

              width: "68px",

              height: "68px",

              display: "flex",

              alignItems:
                "center",

              justifyContent:
                "center",

              marginBottom:
                "10px",

              borderRadius:
                "22px",

              border:
                "1px solid var(--tinted-line, rgba(255, 61, 232, 0.40))",

              background:
                "var(--pink-wash, linear-gradient(145deg, rgba(255,61,232,0.20), rgba(12,13,25,0.96)))",

              boxShadow:
                "var(--day-shadow, 0 0 25px rgba(255, 61, 232, 0.24))",
            }}
          >
            <Compass
              size={35}
              strokeWidth={1.45}
              color="var(--card-title)"
              style={{
                filter:
                  "var(--day-glow, drop-shadow(0 0 9px rgba(255,61,232,0.76)))",
              }}
            />

            <Sparkles
              size={15}
              strokeWidth={1.7}
              color="var(--link, #00E6FF)"
              style={{
                position:
                  "absolute",

                top: "7px",

                right: "7px",

                filter:
                  "var(--day-glow, drop-shadow(0 0 7px rgba(0,230,255,0.80)))",
              }}
            />
          </div>

          <p
            style={{
              margin:
                "0 0 6px",

              color:
                "var(--card-title)",

              fontSize:
                "max(10px, var(--floor-micro))",

              fontWeight:
                900,

              letterSpacing:
                "0.13em",

              textTransform:
                "uppercase",
            }}
          >
            {tx("Tu anfitrión local")}
          </p>

          <h2
            id="hospes-welcome-title"
            style={{
              margin:
                "0 0 13px",

              color:
                "var(--c-text)",

              fontSize:
                "28px",

              lineHeight: 1.1,

              fontWeight:
                900,

              letterSpacing:
                "-0.035em",
            }}
          >
            {tx("Hola, soy Hospes")}
          </h2>

          <p
            style={{
              maxWidth:
                "315px",

              margin:
                "0 0 16px",

              color:
                "var(--day-soft, rgba(255,255,255,0.72))",

              fontSize:
                "max(13px, var(--floor-body))",

              lineHeight:
                1.6,
            }}
          >
            {tx("Seré tu anfitrión durante tus aventuras. Antes de comenzar, quisiera saber:")}
          </p>

          <label
            htmlFor="traveler-name"
            style={{
              alignSelf:
                "stretch",

              marginBottom:
                "8px",

              color:
                "var(--day-body, rgba(255,255,255,0.88))",

              fontSize:
                "max(13px, var(--floor-body))",

              fontWeight:
                800,

              textAlign:
                "left",
            }}
          >
            {tx("¿Cómo deseas que te llame?")}
          </label>

          <input
            id="traveler-name"
            type="text"
            value={nameInput}
            onChange={(
              event
            ) =>
              setNameInput(
                event.target
                  .value
              )
            }
            onFocus={(
              event
            ) =>
              event.currentTarget
                .select()
            }
            autoComplete={import.meta.env.MODE==="piloto"?"off":"name"}
            maxLength={30}
            placeholder={tx("Explorador")}
            style={{
              width: "100%",

              minHeight:
                "52px",

              boxSizing:
                "border-box",

              padding:
                "13px 15px",

              borderRadius:
                "14px",

              border:
                "1px solid var(--line, rgba(255,255,255,0.13))",

              outline:
                "none",

              background:
                "var(--day-inset, rgba(255,255,255,0.055))",

              color:
                "var(--c-text)",

              caretColor:
                "var(--card-title)",

              fontSize:
                "16px",

              fontWeight:
                750,

              textAlign:
                "left",

              boxShadow:
                "inset 0 0 0 1px rgba(255,61,232,0.03)",

              transition:
                "border-color 0.18s ease, box-shadow 0.18s ease",
            }}
          />

          <p
            style={{
              alignSelf:
                "stretch",

              margin:
                "8px 0 20px",

              color:
                "var(--day-soft, rgba(255,255,255,0.38))",

              fontSize:
                "max(10px, var(--floor-micro))",

              lineHeight:
                1.4,

              textAlign:
                "left",
            }}
          >
            {import.meta.env.MODE==="piloto"?tx("Para probar, usa un apodo o deja el campo vacío."):tx("Puedes dejar “Explorador” o escribir tu nombre.")}
          </p>

          <button
            type="submit"
            disabled={
              isSaving
            }
            style={{
              width: "100%",

              minHeight:
                "52px",

              display:
                "flex",

              alignItems:
                "center",

              justifyContent:
                "center",

              gap: "8px",

              padding:
                "12px 18px",

              border:
                "1px solid var(--line, rgba(255,255,255,0.12))",

              borderRadius:
                "15px",

              background:
                isSaving
                  ? "var(--pink-wash, rgba(255,61,232,0.45))"
                  : "var(--day-action, linear-gradient(145deg, #FF3DE8, #D4008D))",

              color:
                "#FFFFFF",

              boxShadow:
                "var(--day-shadow, 0 10px 28px rgba(255, 0, 184, 0.29))",

              fontSize:
                "14px",

              fontWeight:
                900,

              cursor:
                isSaving
                  ? "default"
                  : "pointer",

              opacity:
                isSaving
                  ? 0.7
                  : 1,
            }}
          >
            {isSaving
              ? tx("Preparando tu aventura…")
              : tx("Comenzar aventura")}
          </button>

          <p
            style={{
              margin:
                "16px 0 0",

              color:
                "var(--day-soft, rgba(255,255,255,0.35))",

              fontSize:
                "max(10px, var(--floor-micro))",

              lineHeight:
                1.4,
            }}
          >
            {import.meta.env.MODE==="piloto"?
              <a href="/privacidad" target="_blank" rel="noreferrer" style={{color:"var(--nav-cyan)",fontWeight:700,display:"inline-flex",alignItems:"center",minHeight:44}}>{tx("Aviso de privacidad")}</a>
              :tx("Podrás cambiar tu nombre más adelante desde Perfil.")}
          </p>
        </div>
      </form>
    </div>
  );
}
