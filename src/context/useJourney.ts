import { createContext, useContext } from "react";
import type { Experience } from "../types/experience/experience";
import type { ActiveJourney } from "../types/journeyFlow";
import type { CompletionResult, TimelineItem } from "../types/tracking/tracking";

interface JourneyContextType {
  journey: ActiveJourney;
  startWalking: (experience: Experience) => boolean;
  pauseJourney: () => void;
  abandonJourney: () => void;
  resetToHome: () => void;
  openCamera: () => void;
  savePoint: (item: TimelineItem) => void;
  resumeWalking: () => void;
  confirmArrival: () => Promise<CompletionResult>;
  completeJourney: () => void;
}

export const JourneyContext =
  createContext<JourneyContextType | undefined>(undefined);

export function useJourney() {
  const context = useContext(JourneyContext);

  if (!context) {
    throw new Error(
      "useJourney debe utilizarse dentro de JourneyProvider"
    );
  }

  return context;
}
