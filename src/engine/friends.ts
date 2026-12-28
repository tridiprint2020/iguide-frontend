/**
 * Amigos por QR. El código lleva solo un número al azar, el nombre y los XP, después de «#»:
 * esa parte del enlace no viaja a ningún servidor. La lista vive en este celular.
 */
export type Friend = { id: string; name: string; xp: number; seenAt: number; /** Nivel del Localómetro; falta en los QR antiguos. */ tier?: number };

const ID_KEY = "iguide.friendId";
const LIST_KEY = "iguide.friends";
const MAX_FRIENDS = 100;
const MAX_XP = 1_000_000;
const ID = /^[a-z0-9]{8}$/;

const cleanName = (value: string) => [...value.replace(/[\p{C}<>]/gu, " ").replace(/\s+/g, " ").trim()].slice(0, 24).join("");

export function myFriendId(): string {
  try {
    const saved = localStorage.getItem(ID_KEY);
    if (saved && ID.test(saved)) return saved;
    const id = Array.from(crypto.getRandomValues(new Uint8Array(8)), byte => (byte % 36).toString(36)).join("");
    localStorage.setItem(ID_KEY, id);
    return id;
  } catch { return "00000000"; }
}

export function friendUrl(origin: string, id: string, name: string, xp: number, tier?: number): string {
  return `${origin.replace(/\/$/, "")}/amigos#${id}.${Math.max(0, Math.round(xp))}${tier === undefined ? "" : `-${tier}`}.${encodeURIComponent(cleanName(name))}`;
}

/** Lee el QR de otra persona. Cualquier cosa rara se ignora. */
export function readFriendHash(hash: string, now = Date.now()): Friend | null {
  const match = /^#?([a-z0-9]{8})\.(\d{1,7})(?:-([0-4]))?\.(.{1,200})$/.exec(hash);
  if (!match) return null;
  try {
    const name = cleanName(decodeURIComponent(match[4]));
    return name ? { id: match[1], name, xp: Math.min(Number(match[2]), MAX_XP), seenAt: now, ...(match[3] && { tier: Number(match[3]) }) } : null;
  } catch { return null; }
}

export function loadFriends(): Friend[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(LIST_KEY) ?? "[]");
    if (!Array.isArray(saved)) return [];
    return saved.filter((f): f is Friend => !!f && typeof f === "object" && ID.test(f.id) && typeof f.name === "string" &&
      Number.isFinite(f.xp) && Number.isFinite(f.seenAt)).slice(0, MAX_FRIENDS);
  } catch { return []; }
}

function save(list: Friend[]): boolean {
  try { localStorage.setItem(LIST_KEY, JSON.stringify(list)); return true; } catch { return false; }
}
/** Volver a escanear a un amigo actualiza su nivel. */
export function addFriend(friend: Friend): boolean {
  return save([friend, ...loadFriends().filter(f => f.id !== friend.id)].slice(0, MAX_FRIENDS));
}
export function removeFriend(id: string): boolean { return save(loadFriends().filter(f => f.id !== id)); }
