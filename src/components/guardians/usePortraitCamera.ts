import { useEffect, useRef, useState } from "react";
import { createFrameWatch, framesSeen, FRAME_CHECK_MS, SLOW_CAMERA_MS } from "../../engine/cameraWatch";
import { getCameraProblem, requestCameraStream, stopArCameraStream, type CameraProblem } from "../../engine/arSensorEngine";

export function usePortraitCamera(borrowed: MediaStream | undefined, frozen: boolean) {
  const video = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<"waiting" | "ready" | "error">("waiting");
  const [selfie, setSelfie] = useState(false);
  const [request, setRequest] = useState(0);
  const [problem, setProblem] = useState<CameraProblem | "camera-frozen" | null>(null);
  // El celular aún no contesta: se ofrece otra salida sin cancelar la espera.
  const [slow, setSlow] = useState(false);
  const rescued = useRef(false);
  // La cámara prestada por la misión puede morir (pantalla apagada, otra app). Entonces se abre una propia.
  const [ownCamera, setOwnCamera] = useState(false);
  const source = ownCamera ? undefined : borrowed;

  useEffect(() => {
    if (frozen) return;
    const target = video.current!;
    let closed = false, paused = false, stream: MediaStream | undefined;
    let watching = 0;
    const slowTimer = window.setTimeout(() => { if (!closed) setSlow(true); }, SLOW_CAMERA_MS);
    function release() {
      closed = true;
      window.clearTimeout(slowTimer);
      window.clearInterval(watching);
      if (stream) {
        stream.removeEventListener("inactive", fail);
        stream.getVideoTracks().forEach(t => t.removeEventListener("ended", fail));
        if (!source) stopArCameraStream(stream);
      }
      target.srcObject = null;
    }
    function fail() {
      if (closed) return;
      release();
      if (source) { setOwnCamera(true); return; }
      setState("error");
    }
    // Hay cámara pero la imagen no avanza: se reabre sola una vez; si se repite, se dice.
    function watch() {
      const check = createFrameWatch();
      watching = window.setInterval(() => {
        if (closed) return;
        const seen = check(framesSeen(target), document.hidden);
        if (seen === "steady") rescued.current = false;
        if (seen !== "frozen") return;
        if (rescued.current) { setProblem("camera-frozen"); fail(); return; }
        rescued.current = true;
        setState("waiting");
        if (source) { fail(); return; }
        release();
        setRequest(n => n + 1);
      }, FRAME_CHECK_MS);
    }
    // Al salir de la app se suelta la cámara; al volver se abre sola. También pasa cuando
    // Android tapa la app un momento para preguntar por el permiso.
    const leave = () => {
      if (closed) return;
      release();
      paused = true;
      setSlow(false);
      setState("waiting");
    };
    const hide = () => {
      if (document.hidden) leave();
      else if (paused) {
        paused = false;
        setRequest(n => n + 1);
      }
    };
    async function connect() {
      try {
        const input = source ?? await requestCameraStream(selfie ? "user" : "environment");
        if (closed) { if (!source) stopArCameraStream(input); return; }
        stream = input;
        if (!input.active) { fail(); return; }
        input.addEventListener("inactive", fail);
        input.getVideoTracks().forEach(t => t.addEventListener("ended", fail));
        target.srcObject = input;
        watch();
        await target.play();
        if (!closed) { window.clearTimeout(slowTimer); setSlow(false); setState("ready"); }
      } catch (error) {
        if (!closed) setProblem(getCameraProblem(error));
        fail();
      }
    }
    window.addEventListener("pagehide", leave);
    document.addEventListener("visibilitychange", hide);
    void connect();
    return () => {
      window.removeEventListener("pagehide", leave);
      document.removeEventListener("visibilitychange", hide);
      release();
    };
  }, [source, selfie, request, frozen]);

  function restart(flip = false) {
    setState("waiting");
    setProblem(null);
    setSlow(false);
    rescued.current = false;
    if (flip) setSelfie(value => !value);
    setRequest(n => n + 1);
  }
  return { video, state, selfie, restart, problem, slow: slow && state === "waiting" };
}
