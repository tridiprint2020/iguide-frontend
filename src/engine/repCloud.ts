/** Subida automática del representante. El celular guarda primero y sube después; sin internet, espera. */
import { loadPhotoBlob } from "./mediaStorage";
import type { RepVisit, RepVisits } from "./repVisits";

const URL_ = "https://qfggzzwrfptqghyvuikf.supabase.co/functions/v1/rep", KEY = "iguide.rep.key", MARKS = "iguide.rep.cloud";
export type RepSession = { token: string; name: string; role: "rep" | "admin" };
export type RepState = "review" | "fix" | "approved" | "rejected";
export type RepMark = { sig: string; photos: string[]; state: RepState; reason: string; notes: Record<string, string> };
export type RepMarks = Record<string, RepMark>;
export type ReviewPhoto = { id: string; state: RepState; reason: string; url: string };
export type ReviewVisit = { person_id: string; local_id: string; title: string; rep: string; data: RepVisit; state: RepState; reason: string; updated_at: string; photos: ReviewPhoto[] };
export type RepPerson = { id: string; name: string; role: string; active: boolean; me: boolean };
export const REP_STATE: Record<RepState, string> = { review: "En revisión", fix: "Corregir", approved: "Aprobado", rejected: "No va" };
export class RepCloudError extends Error { status: number; constructor(status: number, message: string) { super(message); this.status = status; } }

export function loadSession(): RepSession | null {
  try { const s = JSON.parse(localStorage.getItem(KEY) ?? "null") as RepSession | null; return s && typeof s.token === "string" && s.token ? s : null; } catch { return null; }
}
export function saveSession(s: RepSession | null): boolean {
  try { if (s) localStorage.setItem(KEY, JSON.stringify(s)); else localStorage.removeItem(KEY); return true; } catch { return false; }
}
export function loadMarks(): RepMarks {
  try { const v = JSON.parse(localStorage.getItem(MARKS) ?? "{}") as RepMarks | null; return v && typeof v === "object" ? v : {}; } catch { return {}; }
}
export function saveMarks(m: RepMarks) { try { localStorage.setItem(MARKS, JSON.stringify(m)); } catch { /* Solo se volvería a subir lo mismo: el servidor no duplica. */ } }

/** Huella de la ficha: si no cambia, no se sube otra vez. */
export function visitSignature(v: RepVisit): string {
  let h = 5381; for (const c of JSON.stringify({ ...v, sentAt: "" })) h = (h * 33 ^ c.charCodeAt(0)) >>> 0;
  return h.toString(36);
}
export const worthSending = (v: RepVisit) => v.status !== "pending" || v.photos.length > 0 || Boolean(v.activatedAt);
export const isUploaded = (v: RepVisit, m?: RepMark) => Boolean(m) && m!.sig === visitSignature(v) && v.photos.every(p => m!.photos.includes(p));
export const waiting = (visits: RepVisits, marks: RepMarks) => Object.entries(visits).filter(([id, v]) => worthSending(v) && !isUploaded(v, marks[id])).map(([id]) => id);

export async function repCall<T>(action: string, body: unknown, token = "", query = ""): Promise<T> {
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 45000), file = body instanceof Blob;
  let response: Response;
  try {
    response = await fetch(`${URL_}?a=${action}${query}`, { method: "POST", signal: stop.signal, credentials: "omit", referrerPolicy: "no-referrer", cache: "no-store",
      headers: { "Content-Type": file ? "image/jpeg" : "application/json", ...(token && { "x-iguide-rep": token }) }, body: file ? body : JSON.stringify(body) });
  } catch { throw new RepCloudError(0, "Sin internet por ahora."); }
  finally { clearTimeout(timer); }
  const data = await response.json().catch(() => ({})) as T & { error?: string };
  if (!response.ok) throw new RepCloudError(response.status, data.error || "El servidor no respondió bien.");
  return data;
}
export async function claimCode(code: string): Promise<RepSession> { return repCall<RepSession>("claim", { code }); }

/** Sube un local y sus fotos. Devuelve cuántas fotos ya no están en el celular. */
export async function uploadVisit(id: string, title: string, v: RepVisit, token: string, save: (mark: RepMark) => void, old?: RepMark): Promise<number> {
  const sig = visitSignature(v), put = await repCall<{ have: string[]; state: RepState; reason: string }>("put", { id, title, data: { ...v, sentAt: "" }, photos: v.photos }, token);
  const mark: RepMark = { sig: "", photos: v.photos.filter(p => put.have.includes(p)), state: put.state, reason: put.reason, notes: old?.notes ?? {} };
  let lost = 0;
  for (const ref of v.photos.filter(p => !put.have.includes(p))) {
    const blob = await loadPhotoBlob(ref).catch(() => null);
    if (!blob) { lost += 1; continue; }
    await repCall("photo", blob, token, `&local=${encodeURIComponent(id)}&ref=${encodeURIComponent(ref)}`);
    mark.photos = [...mark.photos, ref]; save({ ...mark });
  }
  save({ ...mark, sig, photos: v.photos });
  return lost;
}
