import { useEffect, useRef, useState } from "react";
import { requestRearCameraStream, stopArCameraStream } from "../../engine/arSensorEngine";

export function usePortraitCamera(borrowed: MediaStream | undefined, frozen: boolean) {
  const video = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<"waiting" | "ready" | "error">("waiting");
  const [selfie, setSelfie] = useState(false);
  const [request, setRequest] = useState(0);

  useEffect(() => {
    if (frozen) return;
    const target = video.current!;
    let closed = false, stream: MediaStream | undefined;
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
    const hide = () => { if (document.hidden) fail(); };
    async function connect() {
      try {
        const input = borrowed ?? await (selfie
          ? navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: "user" },
              width: { ideal: 1280 }, height: { ideal: 720 } } })
          : requestRearCameraStream());
        if (closed) { if (!borrowed) stopArCameraStream(input); return; }
        stream = input;
        if (!input.active || document.hidden) { fail(); return; }
        input.addEventListener("inactive", fail);
        input.getVideoTracks().forEach(t => t.addEventListener("ended", fail));
        target.srcObject = input;
        await target.play();
        if (!closed) setState("ready");
      } catch { fail(); }
    }
    window.addEventListener("pagehide", fail);
    document.addEventListener("visibilitychange", hide);
    void connect();
    return () => {
      window.removeEventListener("pagehide", fail);
      document.removeEventListener("visibilitychange", hide);
      release();
    };
  }, [borrowed, selfie, request, frozen]);

  function restart(flip = false) {
    setState("waiting");
    if (flip) setSelfie(value => !value);
    setRequest(n => n + 1);
  }
  return { video, state, selfie, restart };
}
