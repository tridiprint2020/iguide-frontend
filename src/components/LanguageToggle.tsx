import { fs } from "../styles/typeScale";
import {
  useTranslation,
} from "react-i18next";

import {
  tx,
} from "../i18n";

type LanguageToggleProps = {
  variant?: "sidebar" | "welcome";
};

function LanguageToggle({
  variant = "sidebar",
}: LanguageToggleProps) {
  const {
    i18n,
  } = useTranslation();

  const isEnglish =
    i18n.resolvedLanguage
      ?.startsWith("en") ??
    false;

  async function toggleLanguage() {
    await i18n.changeLanguage(
      isEnglish
        ? "es"
        : "en"
    );
  }

  const accessibleLabel =
    isEnglish
      ? tx(
          "Cambiar idioma a español"
        )
      : tx(
          "Cambiar idioma a inglés"
        );
  const isWelcome = variant === "welcome";

  return (
    <button
      type="button"
      className={isWelcome ? "language-welcome" : "language-menu"}
      data-export-ignore="true"
      onClick={() => {
        void toggleLanguage();
      }}
      aria-label={
        accessibleLabel
      }
      title={accessibleLabel}
      style={{
        position: isWelcome ? "static" : "fixed",
        left: isWelcome ? undefined : "7px",
        right: isWelcome ? "12px" : undefined,
        top: isWelcome ? "12px" : undefined,
        bottom: isWelcome
          ? undefined
          : "max(18px, env(safe-area-inset-bottom))",
        zIndex: isWelcome ? 4 : 110000,
        width: isWelcome ? "auto" : "50px",
        minHeight: isWelcome ? "44px" : "84px",
        boxSizing: "border-box",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "4px",
        borderRadius: isWelcome ? "14px" : "17px",
        border: "var(--lang-border)",
        background: "var(--lang-bg)",
        color: "var(--lang-text)",
        boxShadow: "var(--lang-shadow)",
        backdropFilter: "blur(16px)",
        cursor: "pointer",
      }}
    >
      <span
        aria-hidden="true"
        style={{
          display: "inline-flex",
          flexDirection: isWelcome ? "row" : "column",
          alignItems: "center",
          gap: isWelcome ? "2px" : "3px",
          width: "100%",
          fontSize: fs(9, "micro"),
          fontWeight: 900,
          letterSpacing: "0.04em",
        }}
      >
        <span
          style={{
            width: isWelcome ? "46px" : "40px",
            minHeight: isWelcome ? "30px" : "34px",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "2px",
            borderRadius: "12px",
            color: isEnglish
              ? "var(--lang-off)"
              : "#FFFFFF",
            background: isEnglish
              ? "transparent"
              : "var(--brand-grad)",
            boxShadow: isEnglish
              ? "none"
              : "0 5px 15px rgba(255,0,184,0.34)",
          }}
        >
          <span style={{ fontSize: "17px", lineHeight: 1 }}>🇪🇸</span>
          <b>ES</b>
        </span>

        <span
          style={{
            color:
              "var(--lang-sep)",
            width: isWelcome ? "1px" : "24px",
            height: isWelcome ? "24px" : "1px",
            overflow: "hidden",
            background:
              "var(--lang-sep-line)",
          }}
        >
          ⇄
        </span>

        <span
          style={{
            width: isWelcome ? "46px" : "40px",
            minHeight: isWelcome ? "30px" : "34px",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "2px",
            borderRadius: "12px",
            color: isEnglish
              ? "#061014"
              : "var(--lang-off)",
            background: isEnglish
              ? "linear-gradient(145deg, #42E8F5, #00BFD1)"
              : "transparent",
            boxShadow: isEnglish
              ? "0 5px 15px rgba(66,232,245,0.30)"
              : "none",
          }}
        >
          <span style={{ fontSize: "17px", lineHeight: 1 }}>🇬🇧</span>
          <b>EN</b>
        </span>
      </span>
    </button>
  );
}

export default LanguageToggle;
