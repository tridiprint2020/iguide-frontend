import { ENCOUNTER_DISTANCE } from "../../engine/arCollection";
import { figureStage, type FigureStage } from "../../engine/figures/stage";
import { tx } from "../../i18n";
import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useState,
  useRef,
} from "react";

import * as THREE from "three";

import { projectArMissionBeaconLabel } from "../../engine/arPinVisualEngine";
import { AR_VIEWER_HEIGHT_METERS, createArViewFilter, getArSmoothingAlpha } from "../../engine/arPoseEngine";

import {
  createArPinModel,
  disposeArPinModel,
  AR_PIN_HEIGHT_METERS,
  updateArPinModel,
} from "../../engine/arPinModelEngine";

import {
  formatArDistance,
  projectArPlacementToWorld,
} from "../../engine/arGeoEngine";

import type {
  ArWorldCoordinates,
} from "../../engine/arGeoEngine";

import type {
  ArPinModel,
} from "../../engine/arPinModelEngine";

import type {
  ArScenePlacement,
  ArQuaternion,
} from "../../types/ar";

import type {
  PlaceMarkerState,
} from "../../engine/placeMarkerVisualEngine";

type ArPinSceneProps = {
  figureId?: string;
  placements: ArScenePlacement[];
  markerStates: ReadonlyMap<
    string,
    PlaceMarkerState
  >;
  selectedExperienceId: string | null;
  viewQuaternion: ArQuaternion | null;
  orientationReceivedAtMs: number | null;
  onRenderAvailability: (available: boolean) => void;
  onMissionVisibility?: (visible: boolean) => void;
  calibrationRevision: number;
  markedHeightMeters?: number;
  screenOrientationDegrees: number;
  viewerPosition: ArWorldCoordinates;
  onSelect?: (experienceId: string) => void;
};

export type ArCaptureLabel = {
  title: string;
  distanceText: string;
  xRatio: number;
  yRatio: number;
  mission: boolean;
};

export type ArPinSceneHandle = {
  getCanvas: () => HTMLCanvasElement | null;
  getCaptureLabels: () => ArCaptureLabel[];
  renderFrame: () => void;
  getDiagnostics: () => ArRenderDiagnostics | null;
};

export type ArRenderDiagnostics = {
  viewQuaternion: ArQuaternion;
  framesPerSecond: number;
  width: number;
  height: number;
  verticalFovDegrees: number;
};

type SceneModel = ArPinModel & {
  placement: ArScenePlacement;
};

// Equivalentes aproximados al ajuste anterior a 60 FPS, en segundos.
const CAMERA_ROTATION_TIME_CONSTANT_SECONDS = 0.075;
const CAMERA_POSITION_TIME_CONSTANT_SECONDS = 0.20;
const AR_CAMERA_FAR_METERS = 20_000;
const MAX_CATALOG_LABELS = 3;

export const ArPinScene =
  forwardRef<
    ArPinSceneHandle,
    ArPinSceneProps
  >(function ArPinScene(
    {
      placements,
      figureId,
      markerStates,
      selectedExperienceId,
      viewQuaternion,
      orientationReceivedAtMs,
      onRenderAvailability,
      onMissionVisibility,
      calibrationRevision,
      markedHeightMeters = 0,
      screenOrientationDegrees,
      viewerPosition,
      onSelect,
    },
    forwardedRef
  ) {
    const containerRef =
      useRef<HTMLDivElement | null>(null);

    const canvasRef =
      useRef<HTMLCanvasElement | null>(
        null
      );

    const rendererRef =
      useRef<THREE.WebGLRenderer | null>(
        null
      );

    const sceneRef =
      useRef<THREE.Scene | null>(null);

    const cameraRef =
      useRef<THREE.PerspectiveCamera | null>(
        null
      );

    const [filterView] = useState(createArViewFilter);
    const framesPerSecondRef = useRef(0);

    const targetCameraQuaternionRef =
      useRef(new THREE.Quaternion());

    const targetCameraPositionRef =
      useRef(
        new THREE.Vector3(
          viewerPosition.x,
          AR_VIEWER_HEIGHT_METERS,
          viewerPosition.z
        )
      );

    const calibrationRevisionRef =
      useRef(calibrationRevision);

    const screenAngleRef = useRef(screenOrientationDegrees);

    const modelsRef =
      useRef<Map<string, SceneModel>>(
        new Map()
      );

    const labelRefs =
      useRef<
        Map<string, HTMLButtonElement>
      >(new Map());

    const figure = useRef<FigureStage | null>(null);
    useLayoutEffect(() => {
      if (!figureId) return;
      const current = figureStage(figureId);
      figure.current = current;
      return () => {
        current.dispose();
        figure.current = null;
      };
    }, [figureId]);

    const missionLabelSizeRef = useRef({ width: 0, height: 0 });

    const visibleLabelIdsRef =
      useRef<Set<string>>(new Set());

    const captureLabelsRef =
      useRef<Map<string, ArCaptureLabel>>(
        new Map()
      );

    const renderFrameRef =
      useRef<() => void>(() => undefined);

    const selectedIdRef =
      useRef<string | null>(
        selectedExperienceId
      );

    useImperativeHandle(
      forwardedRef,
      () => ({
        getCanvas: () => canvasRef.current,
        // En la captura, el rótulo de misión también se pinta encima de los demás.
        getCaptureLabels: () => Array.from(captureLabelsRef.current.values())
          .sort((first, second) => Number(first.mission) - Number(second.mission)),
        renderFrame: () =>
          renderFrameRef.current(),
        getDiagnostics: () => {
          const camera = cameraRef.current;
          const container = containerRef.current;
          if (!camera || !container) return null;
          return {
            viewQuaternion: {
              x: camera.quaternion.x,
              y: camera.quaternion.y,
              z: camera.quaternion.z,
              w: camera.quaternion.w,
            },
            framesPerSecond: framesPerSecondRef.current,
            width: container.clientWidth,
            height: container.clientHeight,
            verticalFovDegrees: camera.fov,
          };
        },
      }),
      []
    );

    useEffect(() => {
      selectedIdRef.current =
        selectedExperienceId;
    }, [selectedExperienceId]);

    useLayoutEffect(() => {
      let missionButton: HTMLButtonElement | undefined;
      const visibleIds = new Set(
        placements
          .slice(0, MAX_CATALOG_LABELS)
          .map(
            (placement) =>
              placement.experience
                .experienceId
          )
      );

      placements.forEach((placement) => {
        const experienceId =
          placement.experience
            .experienceId;

        const isMission = markerStates.get(experienceId) === "mission";
        if (isMission) missionButton = labelRefs.current.get(experienceId);
        if (isMission || experienceId === selectedExperienceId) visibleIds.add(experienceId);
      });

      visibleLabelIdsRef.current = visibleIds;
      if (!missionButton) return;
      const button = missionButton;
      // El nombre, el zoom del navegador o los metros pueden cambiar las dimensiones.
      // Medir al cambiar de tamaño evita forzar el layout dentro de la animación.
      const measure = () => {
        missionLabelSizeRef.current = { width: button.offsetWidth, height: button.offsetHeight };
      };
      measure();
      const observer = new ResizeObserver(measure);
      observer.observe(button);
      return () => observer.disconnect();
    }, [
      markerStates,
      placements,
      selectedExperienceId,
    ]);

    useLayoutEffect(() => {
      targetCameraPositionRef.current.set(
        viewerPosition.x,
        AR_VIEWER_HEIGHT_METERS,
        viewerPosition.z
      );
    }, [
      viewerPosition.x,
      viewerPosition.z,
    ]);

    useLayoutEffect(() => {
      const target =
        targetCameraQuaternionRef.current;

      const recentered = calibrationRevisionRef.current !== calibrationRevision;
      const screenChanged = screenAngleRef.current !== screenOrientationDegrees;
      if (viewQuaternion && orientationReceivedAtMs !== null) {
        const pose = filterView(viewQuaternion, orientationReceivedAtMs, recentered || screenChanged);
        target.set(pose.x, pose.y, pose.z, pose.w).normalize();
      } else {
        target.identity();
      }

      // El vídeo ya usa los ejes nuevos. Interpolar el giro de pantalla inventaría balanceo.
      if (recentered || screenChanged) {
        cameraRef.current?.quaternion.copy(target);
      }
      if (recentered) {
        cameraRef.current?.position.copy(targetCameraPositionRef.current);
      }
      calibrationRevisionRef.current = calibrationRevision;
      screenAngleRef.current = screenOrientationDegrees;
    }, [
      calibrationRevision,
      screenOrientationDegrees,
      viewQuaternion,
      orientationReceivedAtMs,
      filterView,
    ]);

    useLayoutEffect(() => {
      const canvas = canvasRef.current;
      const container =
        containerRef.current;

      if (!canvas || !container) {
        return;
      }

      let renderer: THREE.WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({
          canvas,
          alpha: true,
          antialias: true,
          preserveDrawingBuffer: true,
          powerPreference:
            "high-performance",
        });
      } catch {
        onRenderAvailability(false);
        return;
      }
      onRenderAvailability(true);
      const onContextLost = () => onRenderAvailability(false);
      const onContextRestored = () => onRenderAvailability(true);
      canvas.addEventListener("webglcontextlost", onContextLost);
      canvas.addEventListener("webglcontextrestored", onContextRestored);

      const models = modelsRef.current;
      const captureLabels =
        captureLabelsRef.current;

      renderer.setClearColor(
        0x000000,
        0
      );
      renderer.setPixelRatio(
        Math.min(
          window.devicePixelRatio,
          2
        )
      );
      renderer.outputColorSpace =
        THREE.SRGBColorSpace;
      renderer.toneMapping =
        THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.18;

      const scene = new THREE.Scene();

      const camera =
        new THREE.PerspectiveCamera(
          62,
          1,
          0.1,
          AR_CAMERA_FAR_METERS
        );

      camera.position.copy(
        targetCameraPositionRef.current
      );
      camera.lookAt(
        camera.position.x,
        AR_VIEWER_HEIGHT_METERS,
        camera.position.z - 1
      );
      camera.quaternion.copy(targetCameraQuaternionRef.current);

      scene.add(
        new THREE.HemisphereLight(
          0xffffff,
          0x101020,
          1.72
        )
      );

      const directionalLight =
        new THREE.DirectionalLight(
          0xffffff,
          2.15
        );

      directionalLight.position.set(
        -3,
        7,
        4
      );
      scene.add(directionalLight);

      const rimLight =
        new THREE.DirectionalLight(
          0x39e7ff,
          1.3
        );

      rimLight.position.set(4, 2, -5);
      scene.add(rimLight);

      rendererRef.current = renderer;
      sceneRef.current = scene;
      cameraRef.current = camera;

      const viewport = { width: 0, height: 0 };
      const resize = () => {
        const width =
          container.clientWidth;
        const height =
          container.clientHeight;

        viewport.width = width;
        viewport.height = height;
        if (width <= 0 || height <= 0) {
          return;
        }

        renderer.setSize(
          width,
          height,
          false
        );
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
      };

      resize();

      const resizeObserver =
        new ResizeObserver(resize);

      resizeObserver.observe(container);

      const reducedMotion =
        window.matchMedia(
          "(prefers-reduced-motion: reduce)"
        ).matches;

      const startedAt = performance.now();
      let previousFrameAt = startedAt;
      let fpsWindowStartedAt = startedAt;
      let frameCount = 0;
      const labelAnchor =
        new THREE.Vector3();
      const cameraSpaceAnchor =
        new THREE.Vector3();

      let animationFrame = 0;
      let priorVisible = false;

      const renderScene = () => {
        if (viewport.width <= 0 || viewport.height <= 0) {
          captureLabels.clear();
          return;
        }
        const now = performance.now();
        const elapsed = (now - startedAt) / 1000;
        const deltaSeconds = Math.max(0, now - previousFrameAt) / 1000;
        previousFrameAt = now;

        camera.quaternion.slerp(
          targetCameraQuaternionRef.current,
          getArSmoothingAlpha(deltaSeconds, CAMERA_ROTATION_TIME_CONSTANT_SECONDS)
        );
        camera.position.lerp(
          targetCameraPositionRef.current,
          getArSmoothingAlpha(deltaSeconds, CAMERA_POSITION_TIME_CONSTANT_SECONDS)
        );
        camera.updateMatrixWorld();

        captureLabels.clear();
        let missionVisible = false;
        let figureX = 0, figureY = 0, diameter = 0;

        models.forEach(
          (model, experienceId) => {
            updateArPinModel(
              model,
              elapsed,
              reducedMotion,
              selectedIdRef.current ===
                experienceId,
              model.placement
                .distanceMeters
            );

            const label =
              labelRefs.current.get(
                experienceId
              );

            if (!label) return;

            if (
              !visibleLabelIdsRef.current.has(
                experienceId
              )
            ) {
              label.style.visibility = "hidden";
              label.style.opacity = "0";
              label.style.pointerEvents =
                "none";
              return;
            }

            const preferredHeight = AR_PIN_HEIGHT_METERS * model.pinGroup.scale.y + 0.45;
            let visible: boolean;
            if (model.missionBeacon) {
              visible = projectArMissionBeaconLabel(
                camera, model.group.position, preferredHeight, viewport,
                missionLabelSizeRef.current, labelAnchor
              );
            } else {
              labelAnchor.copy(model.group.position);
              labelAnchor.y += preferredHeight;
              cameraSpaceAnchor.copy(labelAnchor).applyMatrix4(camera.matrixWorldInverse);
              labelAnchor.project(camera);
              visible = cameraSpaceAnchor.z < 0 &&
                labelAnchor.z >= -1 && labelAnchor.z <= 1 &&
                Math.abs(labelAnchor.x) <= 1.08 && Math.abs(labelAnchor.y) <= 1.08;
            }

            if (!visible) {
              label.style.visibility = "hidden";
              label.style.opacity = "0";
              label.style.pointerEvents =
                "none";
              return;
            }

            const x =
              (labelAnchor.x * 0.5 +
                0.5) *
              viewport.width;
            const y =
              (-labelAnchor.y * 0.5 +
                0.5) *
              viewport.height;

            label.style.visibility = "visible";
            label.style.opacity = "1";
            label.style.pointerEvents =
              "auto";
            label.style.transform =
              `translate3d(${x}px, ${y}px, 0) translate(-50%, -100%)`;

            if (model.state === "mission") {
              missionVisible = true;
              if (figure.current) {
                // El rótulo ya está proyectado en el haz. Si el destino sale del campo
                // de visión, también lo hace su figura. No interviene en la brújula.
                const above = y - missionLabelSizeRef.current.height;
                const size = Math.min(viewport.width * .33, viewport.height * .215,
                  136 - Math.min(ENCOUNTER_DISTANCE,model.placement.distanceMeters)*.27);
                const fitsAbove = above > 82 + size;
                const available = fitsAbove ? above - 82 : viewport.height - y - 80;
                diameter = Math.min(size, available);
                figureX = x;
                figureY = fitsAbove ? above - diameter/2 - 7 : y + diameter/2 + 12;
              }
            }
            captureLabels.set(
              experienceId,
              {
                title:
                  model.placement
                    .experience.title,
                distanceText:
                  formatArDistance(
                    model.placement
                      .distanceMeters
                  ),
                xRatio:
                  x /
                  viewport.width,
                yRatio:
                  y /
                  viewport.height,
                mission:
                  model.state ===
                  "mission",
              }
            );
          }
        );

        if (priorVisible !== missionVisible) {
          priorVisible = missionVisible;
          onMissionVisibility?.(missionVisible);
        }
        renderer.render(scene, camera);
        if (figure.current && diameter > 30) {
          const auto = renderer.autoClear;
          renderer.autoClear = false;
          try {
            renderer.clearDepth();
            figure.current.draw(renderer,viewport.width,viewport.height,
              figureX,figureY,diameter,elapsed,reducedMotion);
          } finally { renderer.autoClear = auto; }
        }
      };

      renderFrameRef.current = renderScene;

      const render = () => {
        renderScene();
        frameCount += 1;
        const now = performance.now();
        if (now - fpsWindowStartedAt >= 500) {
          framesPerSecondRef.current = frameCount * 1000 / (now - fpsWindowStartedAt);
          frameCount = 0;
          fpsWindowStartedAt = now;
        }
        animationFrame =
          requestAnimationFrame(render);
      };

      render();

      return () => {
        cancelAnimationFrame(
          animationFrame
        );
        resizeObserver.disconnect();

        models.forEach((model) =>
          disposeArPinModel(model)
        );
        models.clear();
        captureLabels.clear();

        canvas.removeEventListener("webglcontextlost", onContextLost);
        canvas.removeEventListener("webglcontextrestored", onContextRestored);
        renderer.dispose();
        renderFrameRef.current =
          () => undefined;
        rendererRef.current = null;
        sceneRef.current = null;
        cameraRef.current = null;
        framesPerSecondRef.current = 0;
      };
    }, [onRenderAvailability, onMissionVisibility]);

    useLayoutEffect(() => {
      const scene = sceneRef.current;

      if (!scene) return;

      const currentIds = new Set(
        placements.map(
          (placement) =>
            placement.experience
              .experienceId
        )
      );

      modelsRef.current.forEach(
        (model, experienceId) => {
          if (
            currentIds.has(experienceId)
          ) {
            return;
          }

          scene.remove(model.group);
          disposeArPinModel(model);
          modelsRef.current.delete(
            experienceId
          );
        }
      );

      placements.forEach((placement) => {
        const experienceId =
          placement.experience
            .experienceId;

        const state =
          markerStates.get(
            experienceId
          ) ?? "catalog";

        const previous =
          modelsRef.current.get(
            experienceId
          );

        let model: SceneModel;

        if (
          previous &&
          previous.state === state
        ) {
          model = previous;
          model.placement = placement;
        } else {
          if (previous) {
            scene.remove(previous.group);
            disposeArPinModel(previous);
          }

          model = {
            ...createArPinModel(
              placement.experience,
              state
            ),
            placement,
          };
          scene.add(model.group);
          modelsRef.current.set(
            experienceId,
            model
          );
        }

        const world =
          projectArPlacementToWorld(
            placement
          );

        // La cámara y el pin cambian de referencia en el mismo fotograma. Interpolar
        // entre dos marcos haría deslizarse la marca justo después de confirmarla.
        model.group.position.set(world.x, model.missionBeacon ? markedHeightMeters : 0, world.z);
      });
    }, [markerStates, placements, markedHeightMeters, onRenderAvailability, onMissionVisibility]);

    return (
      <div
        ref={containerRef}
        aria-label={tx("Faro de misión")}
        style={{
          position: "absolute",
          inset: 0,
          overflow: "hidden",
        }}
      >
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            pointerEvents: "none",
          }}
        />

        {placements.map((placement) => (
          <button
            key={
              placement.experience
                .experienceId
            }
            ref={(element) => {
              const experienceId =
                placement.experience
                  .experienceId;

              if (element) {
                labelRefs.current.set(
                  experienceId,
                  element
                );
              } else {
                labelRefs.current.delete(
                  experienceId
                );
              }
            }}
            type="button"
            disabled={!onSelect}
            onClick={() =>
              onSelect?.(placement.experience.experienceId)
            }
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              zIndex: 7,
              maxWidth: "180px",
              padding: "7px 9px",
              borderRadius: "11px",
              border:
                selectedExperienceId ===
                placement.experience
                  .experienceId
                  ? "1px solid rgba(255,255,255,0.72)"
                  : "1px solid rgba(57,231,255,0.32)",
              background:
                "rgba(7,8,17,0.82)",
              boxShadow:
                "0 0 17px rgba(0,230,255,0.16)",
              ...(markerStates.get(placement.experience.experienceId) === "mission" && {
                zIndex: 8,
                background: "rgba(12,10,20,0.95)",
                boxShadow: "0 0 0 1px #F56CE9, 0 2px 8px rgba(0,0,0,0.35)",
              }),
              color: "#FFFFFF",
              cursor: "pointer",
              visibility: "hidden",
              opacity: 0,
              transition:
                "opacity 100ms linear, border-color 160ms ease",
            }}
          >
            <strong
              style={{
                display: "block",
                overflow: "hidden",
                fontSize: "11px",
                textOverflow:
                  "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {
                placement.experience
                  .title
              }
            </strong>
            <span
              style={{
                display: "block",
                marginTop: "2px",
                color: "#39E7FF",
                fontSize: "10px",
                fontWeight: 800,
              }}
            >
              {placement.labelDetail ?? formatArDistance(placement.distanceMeters)}
            </span>
          </button>
        ))}
      </div>
    );
  });
