import {
  useEffect,
  useState,
} from "react";

import {
  Heart,
} from "lucide-react";

import {
  isFavorite,
  toggleFavorite,
} from "../data/user";

import {
  Theme,
} from "../styles/theme";
import { tx } from "../i18n";
import {
  sensoryFeedbackEngine,
} from "../engine/sensoryFeedbackEngine";
import "./FavoriteButton.css";

type Props = {
  experienceId:
    string;

  compact?:
    boolean;

  surface?:
    | "dark"
    | "light";

  onChange?: (
    isNowFavorite: boolean
  ) => void;
};

function FavoriteButton({
  experienceId,
  compact = false,
  surface = "dark",
  onChange,
}: Props) {
  const [
    selected,
    setSelected,
  ] = useState(
    () =>
      isFavorite(
        experienceId
      )
  );

  const [
    feedbackVersion,
    setFeedbackVersion,
  ] = useState(0);

  useEffect(() => {
    function syncFavorite() {
      setSelected(
        isFavorite(
          experienceId
        )
      );
    }

    window.addEventListener(
      "iguide-user-updated",
      syncFavorite
    );

    return () => {
      window.removeEventListener(
        "iguide-user-updated",
        syncFavorite
      );
    };
  }, [experienceId]);

  function handleClick(
    event:
      React.MouseEvent<HTMLButtonElement>
  ) {
    event.preventDefault();
    event.stopPropagation();

    const profile =
      toggleFavorite(
        experienceId
      );

    const isNowFavorite =
      profile.favorites.some(
        (favorite) =>
          favorite.experienceId ===
          experienceId
      );

    setSelected(
      isNowFavorite
    );

    if (isNowFavorite) {
      setFeedbackVersion(
        (current) => current + 1
      );
      sensoryFeedbackEngine.favorite();
    }

    onChange?.(
      isNowFavorite
    );
  }

  return (
    <button
      type="button"
      onClick={
        handleClick
      }
      aria-pressed={
        selected
      }
      aria-label={
        selected
          ? tx("Quitar de favoritos")
          : tx("Guardar en favoritos")
      }
      title={
        selected
          ? tx("Guardado en Mis lugares")
          : tx("Guardar para después")
      }
      style={{
        minWidth:
          compact
            ? "38px"
            : "44px",

        minHeight:
          compact
            ? "38px"
            : "44px",

        padding:
          compact
            ? "6px"
            : "8px 12px",

        borderRadius:
          Theme.Radius.pill,

        border:
          selected
            ? `1px solid ${Theme.Colors.primary}`
            : surface === "light"
              ? "1px solid rgba(19,19,26,0.13)"
              : "1px solid var(--line, rgba(255,255,255,0.12))",

        backgroundColor:
          selected
            ? "var(--pink-wash, rgba(255,0,122,0.16))"
            : surface === "light"
              ? "rgba(19,19,26,0.04)"
              : "var(--day-inset, rgba(255,255,255,0.05))",

        color:
          selected
            ? Theme.Colors.primary
            : surface === "light"
              ? "#565766"
              : "var(--c-text)",

        display:
          "inline-flex",

        alignItems:
          "center",

        justifyContent:
          "center",

        gap: "6px",

        cursor:
          "pointer",

        fontSize:
          "max(13px, var(--floor-secondary))",

        fontWeight:
          700,

        transition:
          "background-color 0.18s ease, border-color 0.18s ease, transform 0.18s ease",
      }}
    >
      <Heart
        key={feedbackVersion}
        className={
          selected &&
          feedbackVersion > 0
            ? "iguide-favorite-heart--selected"
            : undefined
        }
        size={
          compact
            ? 20
            : 18
        }
        strokeWidth={
          selected
            ? 2.4
            : 2
        }
        fill={
          selected
            ? "currentColor"
            : "none"
        }
      />

      {!compact && (
        <span>
          {selected
            ? tx("Guardado")
            : tx("Guardar")}
        </span>
      )}

    </button>
  );
}

export default FavoriteButton;
