import {
  Clock3,
  MapPin,
  Sparkles,
  Star,
} from "lucide-react";

import type {
  Experience,
  ExperienceType,
} from "../../types/experience";

import FavoriteButton from "../FavoriteButton";
import { usePlaceCoverImage } from "../../hooks/usePlaceCover";
import { tx } from "../../i18n";
import {
  getMemoryCardDescriptor,
  getListingRatingLabel,
} from "../../engine/experiencePresentation";
import {
  getVerifiedHuariqueProfile,
} from "../../engine/huariqueEngine";
import {
  getExperienceScheduleLabel,
} from "../../engine/experienceScheduleEngine";

type Props = {
  experience: Experience;
  isVisited?: boolean;
  isCurrentMission?: boolean;
  primaryActionLabel: string;
  onPrimaryAction: () => void;
  onViewDetails?: () => void;
};

const TYPE_LABELS: Record<
  ExperienceType,
  string
> = {
  expedition: "Expedición",
  restaurant: "Restaurante",
  cafe: "Café",
  bar: "Bar",
  nightclub: "Vida nocturna",
  hotel: "Hotel",
  museum: "Museo",
  festival: "Festividad",
  craft: "Artesanía",
  event: "Evento",
  food_route: "Ruta gastronómica",
};

function ExperienceMapCard({
  experience,
  isVisited = false,
  isCurrentMission = false,
  primaryActionLabel,
  onPrimaryAction,
  onViewDetails,
}: Props) {
  const { src: imageSource = "", alt: photoAlt, onError } = usePlaceCoverImage(experience);

  const isBrandImage =
    /logo|placeholder/i.test(
      imageSource
    );

  const openingHours =
    getExperienceScheduleLabel(experience);

  const averagePricePen =
    "averagePricePen" in experience &&
    typeof experience.averagePricePen === "number"
      ? experience.averagePricePen
      : null;
  const priceFromPen =
    "priceFromPen" in experience &&
    typeof experience.priceFromPen === "number"
      ? experience.priceFromPen
      : null;

  const ratingLabel =
    getListingRatingLabel(experience);

  const huarique =
    getVerifiedHuariqueProfile(
      experience
    );

  return (
    <article
      style={{
        width: "246px",
        boxSizing: "border-box",
        color: "#13131A",
      }}
    >
      <header
        style={{
          display: "grid",
          gridTemplateColumns:
            "62px minmax(0, 1fr) 36px",
          alignItems: "start",
          gap: "10px",
        }}
      >
        <div
          style={{
            width: "62px",
            height: "58px",
            boxSizing: "border-box",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            overflow: "hidden",
            border:
              "1px solid rgba(0,185,203,0.20)",
            borderRadius: "14px",
            background:
              "linear-gradient(145deg, #FFFFFF, #F3FBFC)",
          }}
        >
          {imageSource ? <img
            src={imageSource}
            alt={photoAlt || tx("Imagen de {{title}}", { title: experience.title })}
            loading="lazy"
            onError={onError}
            style={{
              width: "100%",
              height: "100%",
              boxSizing: "border-box",
              objectFit:
                isBrandImage
                  ? "contain"
                  : "cover",
              padding:
                isBrandImage
                  ? "7px"
                  : 0,
            }}
          /> : <MapPin aria-hidden size={26} color="#0A6E7C" />}
        </div>

        <div
          style={{
            minWidth: 0,
            paddingTop: "1px",
          }}
        >
          <p
            style={{
              margin: "0 0 4px",
              color: "var(--link, #009FB1)",
              fontSize: "max(9px, var(--floor-micro))",
              fontWeight: 900,
              textTransform: "uppercase",
              letterSpacing: "0.09em",
            }}
          >
            {tx(TYPE_LABELS[experience.type])}
          </p>

          <h3
            style={{
              margin: 0,
              overflow: "hidden",
              color: "#13131A",
              fontSize: "16px",
              lineHeight: 1.14,
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {experience.title}
          </h3>

          <p
            style={{
              margin: "4px 0 0",
              color: "#8A2BE2",
              fontSize: "max(9px, var(--floor-micro))",
              fontWeight: 800,
              letterSpacing: "0.06em",
            }}
          >
            {getMemoryCardDescriptor(
              experience.placeCategory ??
                experience.type,
              experience.listingStatus
            )}
          </p>

          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              gap: "4px 8px",
              marginTop: "6px",
              color: "#626372",
              fontSize: "max(9px, var(--floor-micro))",
              fontWeight: 700,
            }}
          >
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "3px",
              }}
            >
              <MapPin
                size={11}
                color="#00AFC2"
              />
              {experience.city}
            </span>

            {experience.address && (
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "3px",
                }}
              >
                <MapPin size={11} color="#00AFC2" />
                {experience.address}
              </span>
            )}

            {ratingLabel && (
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "3px",
                }}
              >
                <Star
                  size={11}
                  color="#FF3DE8"
                  fill="#FF3DE8"
                />
                {ratingLabel}
              </span>
            )}
          </div>
        </div>

        <FavoriteButton
          experienceId={
            experience.experienceId
          }
          compact
          surface="light"
        />
      </header>

      {huarique && (
        <aside
          style={{
            marginTop: "10px",
            padding: "8px 9px",
            borderRadius: "11px",
            border: "1px solid rgba(212,0,141,0.18)",
            background: "linear-gradient(145deg, rgba(255,61,232,0.09), rgba(0,175,194,0.06))",
          }}
        >
          <strong
            style={{
              display: "flex",
              alignItems: "center",
              gap: "4px",
              color: "#C00082",
              fontSize: "max(9px, var(--floor-micro))",
              letterSpacing: "0.05em",
              textTransform: "uppercase",
            }}
          >
            <Sparkles size={11} />
            {tx("Huarique verificado")}
          </strong>
          <p style={{ margin: "4px 0 0", color: "rgba(19,19,26,0.72)", fontSize: "max(9.5px, var(--floor-micro))", lineHeight: 1.38 }}>
            {huarique.reason}
          </p>
          {huarique.signatureDish && (
            <small style={{ display: "block", marginTop: "4px", color: "var(--link, #007F90)", fontSize: "max(8.5px, var(--floor-micro))", fontWeight: 800 }}>
              {tx("Plato recomendado")}: {huarique.signatureDish}
            </small>
          )}
          {huarique.hospesTip && (
            <small style={{ display: "block", marginTop: "4px", color: "#A20071", fontSize: "max(8.5px, var(--floor-micro))", fontWeight: 800 }}>
              {tx("Consejo de Hospes")}: {huarique.hospesTip}
            </small>
          )}
        </aside>
      )}

      <p
        style={{
          display: "-webkit-box",
          WebkitBoxOrient: "vertical",
          WebkitLineClamp: 3,
          overflow: "hidden",
          margin: "11px 0 9px",
          color: "rgba(19,19,26,0.70)",
          fontSize: "max(10.5px, var(--floor-micro))",
          lineHeight: 1.42,
        }}
      >
        {experience.description}
      </p>

      {(openingHours ||
        experience.estimatedVisitMinutes ||
        averagePricePen !== null ||
        priceFromPen !== null) && (
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "6px",
            marginBottom: "10px",
          }}
        >
          {openingHours && (
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "4px",
                padding: "5px 7px",
                border:
                  "1px solid rgba(0,185,203,0.18)",
                borderRadius: "999px",
                background:
                  "rgba(0,230,255,0.08)",
                color: "var(--link, #007F90)",
                fontSize: "max(9px, var(--floor-micro))",
                fontWeight: 800,
              }}
            >
              <Clock3 size={11} />
              {openingHours}
            </span>
          )}

          {experience.estimatedVisitMinutes && (
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                padding: "5px 7px",
                borderRadius: "999px",
                background: "#F4F4F8",
                color: "#676878",
                fontSize: "max(9px, var(--floor-micro))",
                fontWeight: 800,
              }}
            >
              {experience.estimatedVisitMinutes} min
            </span>
          )}

          {averagePricePen !== null && (
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                padding: "5px 7px",
                borderRadius: "999px",
                background: "rgba(255,61,232,0.08)",
                color: "#A20071",
                fontSize: "max(9px, var(--floor-micro))",
                fontWeight: 800,
              }}
            >
              {tx("S/ {{price}} aprox.", {
                price: averagePricePen,
              })}
            </span>
          )}

          {priceFromPen !== null && (
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                padding: "5px 7px",
                borderRadius: "999px",
                background: "rgba(255,61,232,0.08)",
                color: "#A20071",
                fontSize: "max(9px, var(--floor-micro))",
                fontWeight: 800,
              }}
            >
              {tx("Desde S/ {{price}}", {
                price: priceFromPen,
              })}
            </span>
          )}

          {isVisited && (
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                padding: "5px 7px",
                borderRadius: "999px",
                background:
                  "rgba(255,61,232,0.09)",
                color: "#C00082",
                fontSize: "max(9px, var(--floor-micro))",
                fontWeight: 850,
              }}
            >
              ✓ {tx("Visitado")}
            </span>
          )}
        </div>
      )}

      <button
        type="button"
        onClick={onPrimaryAction}
        style={{
          width: "100%",
          minHeight: "42px",
          border: "none",
          borderRadius: "12px",
          background:
            isCurrentMission
              ? "var(--link, linear-gradient(145deg, #00D8EE, #009FB1))"
              : "var(--day-action, linear-gradient(145deg, #FF3DE8, #D4008D))",
          color: "#FFFFFF",
          boxShadow:
            isCurrentMission
              ? "0 8px 22px rgba(0,210,230,0.22)"
              : "0 8px 22px rgba(255,0,184,0.25)",
          fontSize: "12px",
          fontWeight: 850,
          cursor: "pointer",
        }}
      >
        {primaryActionLabel}
      </button>

      {onViewDetails && (
        <button
          type="button"
          onClick={onViewDetails}
          style={{
            width: "100%",
            minHeight: "37px",
            marginTop: "7px",
            border:
              "1px solid rgba(0,185,203,0.24)",
            borderRadius: "11px",
            background:
              "rgba(0,230,255,0.06)",
            color: "var(--link, #007F90)",
            fontSize: "max(11px, var(--floor-micro))",
            fontWeight: 800,
            cursor: "pointer",
          }}
        >
          {tx("Ver detalles")}
        </button>
      )}
    </article>
  );
}

export default ExperienceMapCard;
