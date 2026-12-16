import { catalog } from "../data/catalog";
import type { MemoryCardData } from "../types/memoryCard";

const aliases: Record<string, string> = { "HOT-0103": "kiya", "HOT-0101": "wanka" };

export function placeCode(id: string): string {
  return aliases[id] ?? id.toLowerCase();
}

export function placeForCode(code: string | undefined) {
  return code ? catalog.find(place => placeCode(place.experienceId) === code.toLowerCase()) : undefined;
}

export function getMemoryShareUrl(card: Pick<MemoryCardData, "experienceId" | "title" | "city">, origin = window.location.origin): string | null {
  const matches = card.experienceId
    ? catalog.filter(place => place.experienceId === card.experienceId)
    : catalog.filter(place => place.title === card.title && place.city === card.city);
  if (matches.length !== 1) return null;
  return new URL("/m/" + encodeURIComponent(placeCode(matches[0].experienceId)) + "/", origin).href;
}

export function memoryShareCaption(card: Pick<MemoryCardData, "experienceId" | "title" | "city">, origin = window.location.origin): string {
  const place = [card.title, card.city].filter(Boolean).join(" · ");
  return [place, getMemoryShareUrl(card, origin)].filter(Boolean).join("\n");
}
