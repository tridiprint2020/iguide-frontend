import ExploreTabs from "../components/ui/ExploreTabs";
import { useAppBack } from "../hooks/useAppBack";
import { readBrowseTypes } from "../engine/navigationPolicy";
import PageHeader from "../components/ui/PageHeader";
import { latLng } from "leaflet";
import NearbyPage from "./NearbyPage";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  CircleMarker,
  MapContainer,
  Marker,
  Popup,
  TileLayer,
} from "react-leaflet";

import "leaflet/dist/leaflet.css";
import "./MapPage.css";

import type {
  Map as LeafletMap,
  Marker as LeafletMarker,
} from "leaflet";

import {
  Beer,
  CalendarDays,
  ChevronDown,
  Coffee,
  Footprints,
  Heart,
  Hotel,
  House,
  Images,
  Landmark,
  MapPinned,
  Music2,
  Palette,
  PartyPopper,
  RotateCcw,
  Search,
  Shapes,
  Share2,
  SlidersHorizontal,
  Sparkles,
  Utensils,
  X,
} from "lucide-react";

import type {
  LucideIcon,
} from "lucide-react";

import {
  useNavigate,
  useSearchParams,
} from "react-router-dom";

import {
  catalog,
} from "../data/catalog";

import {
  getMemoryCardDescriptor,
  getListingRatingLabel,
} from "../engine/experiencePresentation";

import {
  getVerifiedHuariqueProfile,
  getVerifiedHuariques,
  isVerifiedHuarique,
} from "../engine/huariqueEngine";

import {
  loadUserProfile,
} from "../data/user";

import {
  loadAllTrackSessions,
  loadTrack,
} from "../engine/trackingEngine";

import {
  MemoryCardEngine,
} from "../engine/memoryCardEngine";
import {
  loadReturnPoint,
} from "../engine/returnPointEngine";

import {
  Theme,
} from "../styles/theme";

import logoIG from "../assets/branding/logo-dark-bg.png";

import UserLocationLayer from "../components/maps/UserLocationLayer";
import ExperienceMapCard from "../components/maps/ExperienceMapCard";
import IguideMapPinStyles from "../components/maps/IguideMapPinStyles";
import MemoryPreviewModal from "../components/sharing/MemoryPreviewModal";

import {
  createIguidePin,
} from "../components/maps/iguideMapPins";

import {
  useJourney,
} from "../context/useJourney";

import type {
  Experience,
  ExperienceType,
} from "../types/experience";

import type {
  ExpeditionTrack,
  TimelineItem,
} from "../types/tracking/tracking";

import type {
  MemoryCardData,
} from "../types/memoryCard";
import { tx } from "../i18n";
import SundayFairLayer from "../components/maps/SundayFairLayer";

type TypeFilter = {
  type: ExperienceType;
  icon: LucideIcon;
  label: string;
};

function SearchResultRating({
  experience,
}: {
  experience: Experience;
}) {
  const ratingLabel =
    getListingRatingLabel(experience);

  if (!ratingLabel) {
    return null;
  }

  return (
    <small
      style={{
        display: "block",
        marginTop: "2px",
        color: "var(--link, #39E7FF)",
        fontSize: "max(10px, var(--floor-micro))",
        fontWeight: 700,
      }}
    >
      {ratingLabel}
    </small>
  );
}

const TYPE_FILTERS: TypeFilter[] = [
  {
    type: "expedition",
    icon: Footprints,
    label: "Expediciones",
  },
  {
    type: "restaurant",
    icon: Utensils,
    label: "Restaurantes",
  },
  {
    type: "food_route",
    icon: MapPinned,
    label: "Rutas gastronómicas",
  },
  {
    type: "cafe",
    icon: Coffee,
    label: "Cafés",
  },
  {
    type: "bar",
    icon: Beer,
    label: "Bares",
  },
  {
    type: "nightclub",
    icon: Music2,
    label: "Vida nocturna",
  },
  {
    type: "hotel",
    icon: Hotel,
    label: "Hoteles",
  },
  {
    type: "museum",
    icon: Landmark,
    label: "Museos",
  },
  {
    type: "festival",
    icon: PartyPopper,
    label: "Festividades",
  },
  {
    type: "event",
    icon: CalendarDays,
    label: "Eventos",
  },
  {
    type: "craft",
    icon: Palette,
    label: "Artesanías",
  },
];

const DEFAULT_CENTER: [number, number] = [
  -12.066,
  -75.21,
];

const MAGENTA = "var(--day-pink, #FF00FF)";
const CYAN = "#42E8F5";

type HistoricalMemory = {
  experience: Experience;
  track: ExpeditionTrack;
  item: TimelineItem;
};

function isActiveJourneyState(
  state: string
): boolean {
  return (
    state !== "IDLE" &&
    state !== "COMPLETED"
  );
}

function getTypeLabel(
  type: ExperienceType
): string {
  return (
    TYPE_FILTERS.find(
      (filter) => filter.type === type
    )?.label
      ? tx(TYPE_FILTERS.find((filter) => filter.type === type)!.label)
      : type
  );
}

function normalizeSearchValue(
  value: string
): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function buildExperienceSearchText(
  experience: Experience
): string {
  const huarique =
    getVerifiedHuariqueProfile(
      experience
    );
  const searchableExperience =
    experience as Experience & {
      tags?: string[];
      specialty?: string;
      description?: string;
      address?: string;
      neighborhood?: string;
    };

  return normalizeSearchValue(
    [
      experience.title,
      getTypeLabel(experience.type),
      searchableExperience.specialty,
      searchableExperience.description,
      searchableExperience.address,
      searchableExperience.neighborhood,
      huarique
        ? tx("Huarique verificado")
        : null,
      huarique?.reason,
      huarique?.signatureDish,
      ...(searchableExperience.tags ?? []),
    ]
      .filter(Boolean)
      .join(" ")
  );
}

function MapExplorerPage() {
  const navigate = useNavigate();
  const { detailState } = useAppBack();
  const [searchParams, setSearchParams] = useSearchParams();
  const foodNearbyMode =
    searchParams.get("nearby") === "food";
  const huariqueNearbyMode =
    searchParams.get("nearby") ===
    "huariques";
  const focusReturnPointMode =
    searchParams.get("return") === "1";
  const {
    journey,
    startWalking,
  } = useJourney();

  const [box, setBox] = useState<Box | null>(null);

  const [activeFilters, setActiveFilters] =
    useState<ExperienceType[]>(() =>
      searchParams.has("types") ? readBrowseTypes(searchParams) as ExperienceType[] : foodNearbyMode
        ? ["restaurant", "cafe"]
        : []
    );

  const [onlyFavorites, setOnlyFavorites] =
    useState(searchParams.get("favorites") === "1");

  const [onlyUnvisited, setOnlyUnvisited] =
    useState(searchParams.get("unvisited") === "1");

  const [onlyHuariques, setOnlyHuariques] =
    useState(huariqueNearbyMode || searchParams.get("huariques") === "1");

  /*
   * Los recuerdos se cargan solo cuando el usuario los pide.
   * Esto evita recorrer localStorage completo al abrir el mapa
   * y reduce de forma visible la latencia inicial.
   */
  const [showMemories, setShowMemories] =
    useState(searchParams.get("memories") === "1");

  const [shareOpen, setShareOpen] =
    useState(false);

  const [activeMemory, setActiveMemory] =
    useState<MemoryCardData | null>(null);

  const [selectedExperience, setSelectedExperience] =
    useState<Experience | null>(null);

  const [searchQuery, setSearchQuery] =
    useState(searchParams.get("q") ?? "");

  useEffect(() => {
    const next = new URLSearchParams(searchParams);
    next.set("types", activeFilters.join(","));
    for (const [key, value] of Object.entries({q:searchQuery, favorites:onlyFavorites ? "1":"", unvisited:onlyUnvisited ? "1":"", huariques:onlyHuariques ? "1":"", memories:showMemories ? "1":""})) {
      if(value) next.set(key,value); else next.delete(key);
    }
    if (next.toString() !== searchParams.toString()) setSearchParams(next, {replace:true});
  }, [activeFilters, searchQuery, onlyFavorites, onlyUnvisited, onlyHuariques, showMemories, searchParams, setSearchParams]);

  const [returnPoint] =
    useState(() => loadReturnPoint());

  const mapRef =
    useRef<LeafletMap | null>(null);

  const mapSectionRef =
    useRef<HTMLElement | null>(null);

  const markerRefs = useRef(
    new Map<
      string,
      LeafletMarker
    >()
  );

  const [user, setUser] =
    useState(() => loadUserProfile());

  useEffect(() => {
    function syncUser() {
      setUser(loadUserProfile());
    }

    window.addEventListener(
      "iguide-user-updated",
      syncUser
    );

    return () => {
      window.removeEventListener(
        "iguide-user-updated",
        syncUser
      );
    };
  }, []);

  const favoriteIds = useMemo(
    () =>
      new Set(
        user.favorites.map(
          (favorite) =>
            favorite.experienceId
        )
      ),
    [user.favorites]
  );

  const visitedIds = useMemo(
    () =>
      new Set(
        user.visitedExperiences
      ),
    [user.visitedExperiences]
  );

  const activeCatalog = useMemo(
    () =>
      catalog.filter(
        (experience) =>
          experience.isActive !== false
      ),
    []
  );

  const center: [number, number] =
    activeCatalog.length > 0
      ? [
          activeCatalog[0].latitude,
          activeCatalog[0].longitude,
        ]
      : DEFAULT_CENTER;

  function toggleFilter(
    type: ExperienceType
  ) {
    const isRemoving =
      activeFilters.includes(type);

    const nextFilters = isRemoving
      ? activeFilters.filter(
          (activeType) =>
            activeType !== type
        )
      : [
          ...activeFilters,
          type,
        ];

    setActiveFilters(nextFilters);

    if (!isRemoving) {
      const matchingExperiences =
        activeCatalog.filter(
          (experience) =>
            nextFilters.includes(
              experience.type
            )
        );

      window.setTimeout(() => {
        const map = mapRef.current;

        if (
          map &&
          matchingExperiences.length === 1
        ) {
          map.flyTo(
            [
              matchingExperiences[0]
                .latitude,
              matchingExperiences[0]
                .longitude,
            ],
            17,
            {
              animate: true,
              duration: 0.45,
            }
          );
        } else if (
          map &&
          matchingExperiences.length > 1
        ) {
          map.fitBounds(
            matchingExperiences.map(
              (experience) =>
                [
                  experience.latitude,
                  experience.longitude,
                ] as [number, number]
            ),
            {
              padding: [28, 28],
              maxZoom: 16,
              animate: true,
            }
          );
        }
      }, 90);
    }
  }

  function clearFilters() {
    setActiveFilters([]);
    setOnlyFavorites(false);
    setOnlyUnvisited(false);
    setOnlyHuariques(false);
  }

  const visibleExperiences =
    useMemo(() => {
      return activeCatalog.filter(
        (experience) => {
          const matchesType =
            activeFilters.length === 0 ||
            activeFilters.includes(
              experience.type
            );

          const matchesFavorite =
            !onlyFavorites ||
            favoriteIds.has(
              experience.experienceId
            );

          const matchesUnvisited =
            !onlyUnvisited ||
            !visitedIds.has(
              experience.experienceId
            );

          const matchesHuarique =
            !onlyHuariques ||
            isVerifiedHuarique(
              experience
            );

          const normalizedQuery =
            normalizeSearchValue(
              searchQuery
            );

          const matchesSearch =
            normalizedQuery.length === 0 ||
            buildExperienceSearchText(
              experience
            ).includes(
              normalizedQuery
            );

          return (
            matchesType &&
            matchesFavorite &&
            matchesUnvisited &&
            matchesHuarique &&
            matchesSearch
          );
        }
      );
    }, [
      activeCatalog,
      activeFilters,
      favoriteIds,
      onlyFavorites,
      onlyHuariques,
      onlyUnvisited,
      searchQuery,
      visitedIds,
    ]);

  const normalizedSearchQuery =
    normalizeSearchValue(
      searchQuery
    );

  const searchResults = useMemo(
    () => {
      if (!normalizedSearchQuery) {
        return [];
      }

      return activeCatalog
        .filter((experience) =>
          buildExperienceSearchText(
            experience
          ).includes(
            normalizedSearchQuery
          )
        )
        .slice(0, 6);
    }, [
      activeCatalog,
      normalizedSearchQuery,
    ]
  );

  const categoryCounts =
    useMemo(() => {
      const counts =
        new Map<
          ExperienceType,
          number
        >();

      for (const filter of TYPE_FILTERS) {
        const count =
          activeCatalog.filter(
            (experience) =>
              experience.type ===
              filter.type
          ).length;

        counts.set(
          filter.type,
          count
        );
      }

      return counts;
    }, [activeCatalog]);

  const huariqueCount =
    useMemo(
      () =>
        getVerifiedHuariques(
          activeCatalog
        ).length,
      [activeCatalog]
    );

  const historicalMemories =
    useMemo<HistoricalMemory[]>(() => {
      if (!showMemories) {
        return [];
      }

      const results:
        HistoricalMemory[] = [];

      for (
        const experience of activeCatalog
      ) {
        const sessions =
          loadAllTrackSessions(
            experience.experienceId
          );

        for (const session of sessions) {
          const memories =
            session.timeline.filter(
              (item) =>
                item.type === "memory"
            );

          for (const memory of memories) {
            results.push({
              experience,
              track: session,
              item: memory,
            });
          }
        }
      }

      return results;
    }, [activeCatalog, showMemories]);

  const latestJourney =
    useMemo<{
      experience: Experience;
      track: ExpeditionTrack;
    } | null>(() => {
      let latest: {
        experience: Experience;
        track: ExpeditionTrack;
      } | null = null;

      for (const experience of activeCatalog) {
        const sessions = loadAllTrackSessions(
          experience.experienceId
        );

        for (const session of sessions) {
          if (
            session.timeline.length > 0 &&
            (!latest || session.startedAt > latest.track.startedAt)
          ) {
            latest = {
              experience,
              track: session,
            };
          }
        }
      }

      return latest;
    }, [activeCatalog]);

  const selectedTrack =
    selectedExperience
      ? loadTrack(
          selectedExperience.experienceId
        )
      : null;

  const currentPath:
    [number, number][] =
    selectedTrack
      ? selectedTrack.timeline
          .filter(
            (item) =>
              item.type !== "memory"
          )
          .map(
            (item) => [
              item.lat,
              item.lng,
            ]
          )
      : [];

  const currentMemories =
    selectedTrack
      ? selectedTrack.timeline.filter(
          (item) =>
            item.type === "memory"
        )
      : [];

  function focusExperienceOnMap(
    experience: Experience
  ) {
    setActiveFilters([]);
    setOnlyFavorites(false);
    setOnlyUnvisited(false);
    setSearchQuery("");
    setSelectedExperience(
      experience
    );

    window.setTimeout(() => {
      mapRef.current?.flyTo(
        [
          experience.latitude,
          experience.longitude,
        ],
        18,
        {
          animate: true,
          duration: 0.55,
        }
      );

      window.setTimeout(() => {
        markerRefs.current
          .get(
            experience.experienceId
          )
          ?.openPopup();
      }, 260);
    }, 0);
  }

  function handleStartMission(
    experience: Experience
  ) {
    const activeExperience =
      journey.experience;

    if (
      activeExperience &&
      isActiveJourneyState(
        journey.state
      ) &&
      activeExperience.experienceId !==
        experience.experienceId
    ) {
      alert(
        tx(
          "Ya tienes una misión activa: {{title}}. Continúala o abandónala antes de iniciar otra.",
          { title: activeExperience.title }
        )
      );

      return;
    }

    const missionStarted =
      startWalking(
        experience
      );

    if (missionStarted) {
      navigate("/journey");
    }
  }

  function focusReturnPoint() {
    if (!returnPoint) {
      return;
    }

    mapRef.current?.flyTo(
      [returnPoint.lat, returnPoint.lng],
      18,
      {
        animate: true,
        duration: 0.55,
      }
    );
  }

  useEffect(() => {
    if (
      !focusReturnPointMode ||
      !returnPoint
    ) {
      return;
    }

    const focusTimer =
      window.setTimeout(() => {
        mapRef.current?.flyTo(
          [
            returnPoint.lat,
            returnPoint.lng,
          ],
          18,
          {
            animate: true,
            duration: 0.55,
          }
        );

        mapSectionRef.current
          ?.scrollIntoView({
            behavior: "smooth",
            block: "start",
          });
      }, 220);

    return () => {
      window.clearTimeout(
        focusTimer
      );
    };
  }, [
    focusReturnPointMode,
    returnPoint,
  ]);

  function openHistoricalMemory(
    historicalMemory:
      HistoricalMemory
  ) {
    const cardData =
      MemoryCardEngine
        .buildFromTimelineItem(
          historicalMemory.experience,
          historicalMemory.track,
          historicalMemory.item
        );

    setSelectedExperience(
      historicalMemory.experience
    );

    setActiveMemory(cardData);
    setShareOpen(true);
  }

  function openLatestJourneyCard() {
    if (!latestJourney) {
      return;
    }

    setSelectedExperience(
      latestJourney.experience
    );
    setActiveMemory(
      MemoryCardEngine.build(
        latestJourney.experience,
        latestJourney.track
      )
    );
    setShareOpen(true);
  }

  const hasActiveFilters =
    activeFilters.length > 0 ||
    onlyFavorites ||
    onlyUnvisited ||
    onlyHuariques;

  return (
    <main className="guide-map"
      style={{
        minHeight: "100vh",
        boxSizing: "border-box",
        padding:
          "18px 18px 40px",
        background:
          "var(--day-background, radial-gradient(circle at 50% -10%, rgba(255,0,255,0.10), transparent 34%), #090A12)",
        color: Theme.Colors.text,
      }}
    >
      <PageHeader />
      <ExploreTabs />

      <header
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          maxWidth: "1000px",
          margin: "0 auto 12px",
          textAlign: "center",
        }}
      >
        <h1 className="guide-title"
          style={{
            margin: 0,
            color: Theme.Colors.text,
            fontFamily:
              Theme.Typography.title,
            fontSize:
              "clamp(1.6rem, 6vw, 2.6rem)",
            lineHeight: 1.05,
          }}
        >
          {onlyHuariques
            ? tx("Huariques del Valle del Mantaro")
            : foodNearbyMode
            ? tx("¿Dónde comer algo rico cerca?")
            : tx("Explora el mapa del Valle")}
        </h1>

        {(onlyHuariques || foodNearbyMode) && <p className="map-lead">
          {onlyHuariques
            ? tx("Locales y rutas gastronómicas con historia y evidencia, sin perder su identidad original.")
            : tx("Mostramos restaurantes y cafés para elegir desde tu ubicación.")}
        </p>}
      </header>

      {onlyHuariques &&
        huariqueCount === 0 && (
          <section
            role="status"
            style={{
              width: "100%",
              maxWidth: "760px",
              boxSizing: "border-box",
              margin: "0 auto 12px",
              padding: "14px",
              borderRadius: "16px",
              border: "1px solid var(--tinted-line, rgba(255,61,232,0.24))",
              background: "var(--day-surface, linear-gradient(145deg, rgba(255,61,232,0.10), rgba(14,15,29,0.96)))",
              textAlign: "center",
            }}
          >
            <Sparkles size={22} color={MAGENTA} aria-hidden="true" />
            <strong style={{ display: "block", marginTop: "6px", fontSize: "max(13px, var(--floor-secondary))" }}>
              {tx("Aún estamos verificando los primeros huariques del Valle del Mantaro.")}
            </strong>
            <p style={{ margin: "5px 0 10px", color: Theme.Colors.textSoft, fontSize: "max(11px, var(--floor-secondary))" }}>
              {tx("Mientras tanto, puedes explorar restaurantes y cafés cercanos.")}
            </p>
            <button
              type="button"
              onClick={() => {
                setOnlyHuariques(false);
                setActiveFilters(["restaurant", "cafe"]);
              }}
              style={{
                minHeight: "44px",
                padding: "8px 13px",
                border: "none",
                borderRadius: "12px",
                background: `var(--day-action, linear-gradient(145deg, ${MAGENTA}, #C90079))`,
                color: "#FFFFFF",
                fontSize: "max(11px, var(--floor-secondary))",
                fontWeight: 800,
                cursor: "pointer",
              }}
            >
              {tx("Ver restaurantes cercanos")}
            </button>
          </section>
        )}

      <section
        aria-label={tx("Buscar en el mapa")}
        style={{
          position: "relative",
          zIndex: 900,
          width: "100%",
          maxWidth: "760px",
          margin: "0 auto 12px",
        }}
      >
        <div className="map-search">
          <Search size={22} strokeWidth={2.6} aria-hidden="true" />

          <input
            type="search"
            value={searchQuery}
            onChange={(event) =>
              setSearchQuery(
                event.target.value
              )
            }
            placeholder={tx("Buscar Don Juko, Café Colonial, museo...")}
            aria-label={tx("Buscar lugar por nombre o categoría")}
          />

          {searchQuery && (
            <button
              type="button"
              onClick={() =>
                setSearchQuery("")
              }
              aria-label={tx("Limpiar búsqueda")}
            >
              <X size={16} />
            </button>
          )}
        </div>

        {normalizedSearchQuery && (
          <div
            style={{
              position: "absolute",
              top: "58px",
              left: 0,
              right: 0,
              overflow: "hidden",
              borderRadius: "16px",
              border:
                "1px solid var(--line, rgba(255,255,255,0.10))",
              background:
                "var(--day-surface, rgba(13,14,27,0.98))",
              boxShadow:
                "var(--day-shadow, 0 18px 38px rgba(0,0,0,0.46))",
              backdropFilter: "blur(14px)",
            }}
          >
            {searchResults.length > 0 ? (
              searchResults.map(
                (experience) => (
                  <button
                    key={
                      experience.experienceId
                    }
                    type="button"
                    onClick={() =>
                      focusExperienceOnMap(
                        experience
                      )
                    }
                    style={{
                      width: "100%",
                      minHeight: "52px",
                      padding: "10px 13px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent:
                        "space-between",
                      gap: "12px",
                      border: "none",
                      borderBottom:
                        "1px solid var(--line, rgba(255,255,255,0.06))",
                      background:
                        "transparent",
                      color: "var(--c-text)",
                      textAlign: "left",
                      cursor: "pointer",
                    }}
                  >
                    <span>
                      <strong
                        style={{
                          display: "block",
                          fontSize: "max(13px, var(--floor-secondary))",
                        }}
                      >
                        {experience.title}
                      </strong>

                      <small
                        style={{
                          display: "block",
                          marginTop: "3px",
                          color:
                            Theme.Colors
                              .textSoft,
                          fontSize: "max(10px, var(--floor-micro))",
                          letterSpacing:
                            "0.04em",
                        }}
                      >
                        {getMemoryCardDescriptor(
                          experience.placeCategory ??
                            experience.type,
                          experience.listingStatus
                        )}
                      </small>

                      <SearchResultRating
                        experience={experience}
                      />
                    </span>

                    <span
                      style={{
                        color: MAGENTA,
                        fontWeight: 850,
                      }}
                    >
                      {tx("Ver")} →
                    </span>
                  </button>
                )
              )
            ) : (
              <div
                style={{
                  padding: "14px",
                  color:
                    Theme.Colors.textSoft,
                  fontSize: "max(12px, var(--floor-secondary))",
                  textAlign: "center",
                }}
              >
                {tx("Todavía no encontramos ese lugar.")}
              </div>
            )}
          </div>
        )}
      </section>

      <section className="map-boxes" aria-label={tx("Filtros del mapa")}>
        <div className="map-boxes__tabs">
          <BoxButton id="types" open={box} onToggle={setBox} icon={Shapes} label={tx("Categorías")} count={activeFilters.length} />
          <BoxButton id="mine" open={box} onToggle={setBox} icon={SlidersHorizontal} label={tx("Filtros")}
            count={[onlyHuariques, onlyUnvisited, onlyFavorites, showMemories].filter(Boolean).length} />
          <BoxButton id="home" open={box} onToggle={setBox} icon={House} label={tx("Mi casita")} />
        </div>

        {box === "types" && <div className="map-box" id="map-box-types">
          {TYPE_FILTERS.filter(filter => (categoryCounts.get(filter.type) ?? 0) > 0).map(filter => <Chip key={filter.type}
            active={activeFilters.includes(filter.type)} icon={filter.icon}
            label={`${tx(filter.label)} (${categoryCounts.get(filter.type)})`} onClick={() => toggleFilter(filter.type)} />)}
        </div>}

        {box === "mine" && <div className="map-box" id="map-box-mine">
          <Chip active={onlyHuariques} icon={Utensils} label={`${tx("Huariques")} (${huariqueCount})`} onClick={() => setOnlyHuariques(on => !on)} />
          <Chip active={onlyUnvisited} icon={Sparkles} label={tx("Sin visitar")} onClick={() => setOnlyUnvisited(on => !on)} />
          <Chip active={onlyFavorites} icon={Heart} label={tx("Favoritos")} onClick={() => setOnlyFavorites(on => !on)} />
          <Chip active={showMemories} icon={Images} label={tx("Recuerdos")} onClick={() => setShowMemories(on => !on)} />
          {latestJourney && <Chip active={false} icon={Share2} label={tx("Compartir mi última misión")} onClick={openLatestJourneyCard} />}
        </div>}

        {box === "home" && <div className="map-box map-box--home" id="map-box-home">
          <p>{returnPoint ? tx("Tu punto de regreso está guardado") : tx("Guarda tu punto de regreso desde Perfil")}</p>
          {returnPoint && <Chip active={false} icon={House} label={tx("Ver casita")} onClick={focusReturnPoint} />}
          <Chip active={false} icon={MapPinned} label={returnPoint ? tx("Editar en Perfil") : tx("Configurar en Perfil")} onClick={() => navigate("/perfil")} />
        </div>}

        <div className="map-summary">
          <span role="status">{tx("Mostrando")} <strong>{visibleExperiences.length}</strong> {tx("lugares")}</span>
          {hasActiveFilters && <button type="button" onClick={clearFilters}><RotateCcw size={15} aria-hidden="true" />{tx("Limpiar filtros")}</button>}
        </div>
      </section>

      <section
        ref={mapSectionRef}
        style={{
          position: "relative",
          width: "100%",
          maxWidth: "1240px",
          height:
            "clamp(470px, 67vh, 720px)",
          margin: "0 auto",
          overflow: "hidden",
          borderRadius: "22px",
          border:
            "1px solid var(--line, rgba(255,255,255,0.07))",
          boxShadow:
            "var(--day-shadow, 0 15px 38px rgba(0,0,0,0.42), 0 0 30px rgba(255,0,255,0.05))",
        }}
      >
        <MapContainer
          ref={mapRef}
          center={center}
          bounds={latLng(center[0], center[1]).toBounds(20000)}
          boundsOptions={{ padding: [16, 16] }}
          preferCanvas
          zoomControl
          scrollWheelZoom
          doubleClickZoom
          touchZoom
          style={{
            height: "100%",
            width: "100%",
          }}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
            maxNativeZoom={19}
            maxZoom={20}
          />

          <SundayFairLayer />

          <UserLocationLayer
            initialZoom={18}
            radiusMeters={10000}
          />

          {returnPoint && (
            <Marker
              position={[
                returnPoint.lat,
                returnPoint.lng,
              ]}
              icon={createIguidePin(
                "home",
                tx("Mi hotel / punto de regreso")
              )}
            >
              <Popup minWidth={210}>
                <div
                  style={{
                    padding: "5px",
                    color: "#161616",
                    textAlign: "center",
                  }}
                >
                  <strong>{tx("Mi punto de regreso")}</strong>
                  <p
                    style={{
                      margin: "5px 0 0",
                      color: "#666666",
                      fontSize: "max(11px, var(--floor-secondary))",
                    }}
                  >
                    {tx("Esta casita queda guardada en este celular.")}
                  </p>
                </div>
              </Popup>
            </Marker>
          )}

          {visibleExperiences.map(
            (experience) => {
              const isVisited =
                visitedIds.has(
                  experience.experienceId
                );

              const isCurrentMission =
                journey.experience
                  ?.experienceId ===
                  experience.experienceId &&
                isActiveJourneyState(
                  journey.state
                );

              return (
                <Marker
                  key={
                    experience.experienceId
                  }
                  ref={(marker) => {
                    if (marker) {
                      markerRefs.current.set(
                        experience.experienceId,
                        marker
                      );
                    } else {
                      markerRefs.current.delete(
                        experience.experienceId
                      );
                    }
                  }}
                  eventHandlers={{
                    click: () => {
                      setSelectedExperience(
                        experience
                      );

                      mapRef.current?.flyTo(
                        [
                          experience.latitude,
                          experience.longitude,
                        ],
                        18,
                        {
                          animate: true,
                          duration: 0.45,
                        }
                      );
                    },
                  }}
                  position={[
                    experience.latitude,
                    experience.longitude,
                  ]}
                  icon={createIguidePin(
                    isCurrentMission
                      ? "mission"
                      : isVisited
                        ? "visited"
                        : "catalog",
                    experience.title
                  )}
                >
                  <Popup minWidth={270}>
                    <ExperienceMapCard
                      experience={experience}
                      isVisited={isVisited}
                      isCurrentMission={
                        isCurrentMission
                      }
                      primaryActionLabel={
                        isCurrentMission
                          ? `${tx("Continuar misión")} →`
                          : `${tx("Iniciar misión")} →`
                      }
                      onPrimaryAction={() =>
                        handleStartMission(
                          experience
                        )
                      }
                      onViewDetails={() =>
                        navigate(
                          `/expedition/${experience.slug}`, { state: detailState }
                        )
                      }
                    />
                  </Popup>
                </Marker>
              );
            }
          )}

          {showMemories &&
            historicalMemories.map(
              (
                historicalMemory,
                index
              ) => (
                <CircleMarker
                  key={
                    historicalMemory
                      .item.id ??
                    `memory-${historicalMemory.experience.experienceId}-${historicalMemory.track.sessionId}-${index}`
                  }
                  center={[
                    historicalMemory.item
                      .lat,
                    historicalMemory.item
                      .lng,
                  ]}
                  radius={7}
                  pathOptions={{
                    color: "#FFFFFF",
                    weight: 2,
                    fillColor: CYAN,
                    fillOpacity: 1,
                  }}
                >
                  <Popup minWidth={200}>
                    <div
                      style={{
                        padding: "5px",
                        color: "#161616",
                        textAlign: "center",
                      }}
                    >
                      <strong>
                        {tx("Recuerdo guardado")}
                      </strong>

                      <p
                        style={{
                          margin:
                            "6px 0 10px",
                          color: "#666666",
                          fontSize: "max(11px, var(--floor-secondary))",
                        }}
                      >
                        {
                          historicalMemory
                            .experience.title
                        }
                      </p>

                      <button
                        type="button"
                        onClick={() =>
                          openHistoricalMemory(
                            historicalMemory
                          )
                        }
                        style={{
                          width: "100%",
                          minHeight: "37px",
                          border: "none",
                          borderRadius: "9px",
                          backgroundColor:
                            Theme.Colors
                              .primary,
                          color: "#FFFFFF",
                          fontSize: "max(11px, var(--floor-secondary))",
                          fontWeight: 750,
                          cursor: "pointer",
                        }}
                      >
                        {tx("Ver MemoryCard")}
                      </button>
                    </div>
                  </Popup>
                </CircleMarker>
              )
            )}
        </MapContainer>

        <div
          aria-hidden="true"
          style={{
            position: "absolute",
            top: "12px",
            right: "12px",
            zIndex: 500,
            padding: "7px 10px",
            display: "flex",
            alignItems: "center",
            gap: "6px",
            borderRadius: "12px",
            background:
              "rgba(12,12,14,0.77)",
            border:
              "1px solid rgba(255,255,255,0.10)",
            color: "#FFFFFF",
            boxShadow:
              "0 6px 18px rgba(0,0,0,0.24)",
            backdropFilter: "blur(9px)",
            pointerEvents: "none",
          }}
        >
          <img
            src={logoIG}
            alt=""
            style={{
              width: "23px",
              height: "23px",
              objectFit: "contain",
            }}
          />

          <span
            style={{
              fontSize: "max(9px, var(--floor-micro))",
              fontWeight: 800,
              letterSpacing: "0.07em",
              textTransform: "uppercase",
            }}
          >
            I·GUIDE
          </span>
        </div>
      </section>

      <IguideMapPinStyles />

      <MemoryPreviewModal
        isOpen={shareOpen}
        onClose={() =>
          setShareOpen(false)
        }
        memoryData={activeMemory}
        experienceContext={
          selectedExperience
        }
        mapContext={{
          center: selectedExperience
            ? [
                selectedExperience.latitude,
                selectedExperience.longitude,
              ]
            : center,
          path: currentPath,
          memories: currentMemories,
        }}
      />
    </main>
  );
}

type Box = "types" | "mine" | "home";

/** Una caja a la vez: se abre lo que se busca y el resto queda guardado. */
function BoxButton({ id, open, onToggle, icon: Icon, label, count = 0 }: {
  id: Box; open: Box | null; onToggle: (box: Box | null) => void; icon: LucideIcon; label: string; count?: number;
}) {
  const active = open === id;
  return <button type="button" aria-expanded={active} aria-controls={active ? `map-box-${id}` : undefined} onClick={() => onToggle(active ? null : id)}>
    <Icon size={18} aria-hidden="true" /><span>{label}</span>
    {count > 0 && <b>{count}</b>}<ChevronDown size={15} aria-hidden="true" />
  </button>;
}

function Chip({ active, icon: Icon, label, onClick }: { active: boolean; icon: LucideIcon; label: string; onClick: () => void }) {
  return <button type="button" className="map-chip" aria-pressed={active} onClick={onClick}><Icon size={16} aria-hidden="true" />{label}</button>;
}

export default function MapPage() {
  const [params] = useSearchParams();
  return params.get("nearby") === "all" ? <NearbyPage /> : <MapExplorerPage />;
}
