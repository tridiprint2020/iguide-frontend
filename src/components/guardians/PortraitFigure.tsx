import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";
import { WebGLRenderer } from "three";
import { figureStage } from "../../engine/figures/stage";
import { releaseRenderer } from "../../engine/figures/releaseRenderer";
import { figureScale, fitPose, type Pose } from "../../engine/guardianPhoto";

type Props = {
  id: string;
  surface: RefObject<HTMLCanvasElement | null>;
  pose: Pose;
  ratio: number;
  paused: boolean;
  onReady: (ready: boolean) => void;
};

export default function PortraitFigure({ id, surface, pose, ratio, paused, onReady }: Props) {
  const stop = useRef(paused);
  useLayoutEffect(() => { stop.current = paused; }, [paused]);
  useEffect(() => {
    const canvas = surface.current!;
    const stage = figureStage(id);
    let gpu: WebGLRenderer | undefined, frame = 0;
    const failed = () => { cancelAnimationFrame(frame); onReady(false); };
    canvas.addEventListener("webglcontextlost", failed);
    try {
      // El lienzo transparente conserva exactamente la pose mostrada al pulsar el disparador.
      gpu = new WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
      const side = 800;
      gpu.setSize(side, side, false);
      const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
      let elapsed = 0, last = 0;
      const draw = (now: number) => {
        if (!last || (!stop.current && now - last >= 32)) {
          if (last) elapsed += Math.min(.08, (now - last)/1000);
          last = now;
          stage.draw(gpu!, side, side, side/2, side/2, side * figureScale, elapsed, false);
        }
        if (!reduced) frame = requestAnimationFrame(draw);
      };
      draw(performance.now());
      onReady(true);
    } catch { failed(); }
    return () => {
      cancelAnimationFrame(frame);
      canvas.removeEventListener("webglcontextlost", failed);
      stage.dispose();
      releaseRenderer(gpu, canvas);
    };
  }, [id, surface, onReady]);

  const bounds = fitPose(pose, ratio);
  return <canvas ref={surface} aria-hidden="true" className="gp-figure" style={{
    width: bounds.width * 100 + "%", left: bounds.x * 100 + "%", top: bounds.y * 100 + "%",
  }}/>;
}
