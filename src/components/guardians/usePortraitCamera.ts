import { useEffect, useRef, useState } from "react";
import { getCameraProblem, requestCameraStream, stopArCameraStream, type CameraProblem } from "../../engine/arSensorEngine";

export function usePortraitCamera(borrowed: MediaStream | undefined, frozen: boolean) {
  const video = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<"waiting" | "ready" | "error">("waiting");
  const [selfie, setSelfie] = useState(false);
  const [request, setRequest] = useState(0);
  const [problem, setProblem] = useState<CameraProblem | null>(null);

  useEffect(() => {
    if (frozen) return;
    const target = video.current!;
    let closed = false, paused = false, stream: MediaStream | undefined;
    function release() {
      closed = true;
      if (stream) {
        stream.removeEventListener("inactive", fail);
        stream.getVideoTracks().forEach(t => t.removeEventListener("ended", fail));
        if (!borrowed) stopArCameraStream(stream);
      }
      target.srcObject = null;
    }
    function fail() {
      if (closed) return;
      release();
      setState("error");
    }
    // Al salir de la app se suelta la cámara; al volver se abre sola. También pasa cuando
    // Android tapa la app un momento para preguntar por el permiso.
    const hide = () => {
      if (document.hidden) {
        if (closed) return;
        release();
        paused = true;
        setState("waiting");
      } else if (paused) {
        paused = false;
        setRequest(n => n + 1);
      }
    };
    async function connect() {
      try {
        const input = borrowed ?? await requestCameraStream(selfie ? "user" : "environment");
        if (closed) { if (!borrowed) stopArCameraStream(input); return; }
        stream = input;
        if (!input.active) { fail(); return; }
        input.addEventListener("inactive", fail);
        input.getVideoTracks().forEach(t => t.addEventListener("ended", fail));
        target.srcObject = input;
        await target.play();
        if (!closed) setState("ready");
      } catch (error) {
        if (!closed) setProblem(getCameraProblem(error));
        fail();
      }
    }
    window.addEventListener("pagehide", release);
    document.addEventListener("visibilitychange", hide);
    void connect();
    return () => {
      window.removeEventListener("pagehide", release);
      document.removeEventListener("visibilitychange", hide);
      release();
    };
  }, [borrowed, selfie, request, frozen]);

  function restart(flip = false) {
    setState("waiting");
    setProblem(null);
    if (flip) setSelfie(value => !value);
    setRequest(n => n + 1);
  }
  return { video, state, selfie, restart, problem };
}
