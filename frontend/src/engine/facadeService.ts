import { AR_MAX_GPS_AGE_MS, AR_REQUIRED_ACCURACY_METERS, AR_REQUIRED_STABLE_GPS_SAMPLES } from "./arSensorEngine";

const endpoint = (import.meta.env?.VITE_SUPABASE_URL ?? "").trim().replace(/\/$/, "");
const publicKey = (import.meta.env?.VITE_SUPABASE_PUBLISHABLE_KEY ?? "").trim();
export const facadeConfigured = /^https:\/\/[a-z0-9.-]+$/i.test(endpoint) && /^sb_publishable_[\w-]+$/.test(publicKey);
export const FACADE_PILOT_ID = "HOT-0103";
export const FACADE_RANGE_METERS = 100;
export const FACADE_CONSENT = "facade-v1";

type Fix = { gpsMeasuredAtMs: number | null; measuredAccuracyMeters: number | null; stableGpsSamples: number };
export function canUseFacade(missionId: string | null, distance: number | undefined, fix: Fix, now = performance.now()) {
  return missionId === FACADE_PILOT_ID && distance !== undefined && distance >= 0 && distance <= FACADE_RANGE_METERS &&
    fix.stableGpsSamples >= AR_REQUIRED_STABLE_GPS_SAMPLES && fix.measuredAccuracyMeters !== null &&
    fix.measuredAccuracyMeters <= AR_REQUIRED_ACCURACY_METERS && fix.gpsMeasuredAtMs !== null &&
    now >= fix.gpsMeasuredAtMs && now - fix.gpsMeasuredAtMs <= AR_MAX_GPS_AGE_MS;
}

async function api(path: string, options: RequestInit = {}, token?: string) {
  if (!facadeConfigured) throw Error("unconfigured");
  const headers = new Headers(options.headers);
  headers.set("apikey", publicKey);
  if (options.body) headers.set("Content-Type", "application/json");
  if (token) headers.set("Authorization", "Bearer " + token);
  const response = await fetch(endpoint + path, { ...options, headers, cache: "no-store", credentials: "omit", referrerPolicy: "no-referrer" });
  return response;
}
export async function getFacadeReferences(missionId: string, signal: AbortSignal): Promise<string[]> {
  const response = await api("/rest/v1/iguide_facade_references?select=signature&mission_id=eq." +
    encodeURIComponent(missionId) + "&order=approved_at.desc&limit=48", { signal });
  if (!response.ok) throw Error("network");
  const rows: { signature: string }[] = await response.json();
  return rows.map(row => row.signature);
}
export async function contributeFacade(id: string, missionId: string, signature: string, preview: string) {
  const response = await api("/rest/v1/iguide_facade_submissions", { method: "POST", headers: { Prefer: "return=minimal" },
    body: JSON.stringify({ id, mission_id: missionId, signature, preview, consent_version: FACADE_CONSENT }) });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    if (response.status === 409 && body.code === "23505") return;
    throw Error(body.message === "facade queue full" ? "full" : "network");
  }
}
export async function signInFacadeEditor(email: string, password: string) {
  const response = await api("/auth/v1/token?grant_type=password", { method: "POST", body: JSON.stringify({ email, password }) });
  if (!response.ok) throw Error("login");
  const session: { access_token: string; user: { id: string } } = await response.json();
  const check = await api("/rest/v1/iguide_photo_editors?select=user_id&user_id=eq." + encodeURIComponent(session.user.id), {}, session.access_token);
  if (!check.ok || !(await check.json()).length) {
    await signOutFacadeEditor(session.access_token).catch(() => {});
    throw Error("editor");
  }
  return session.access_token;
}
export type FacadeSubmission = { id: string; mission_id: string; preview: string; created_at: string };
export async function getFacadeSubmissions(token: string): Promise<FacadeSubmission[]> {
  const response = await api("/rest/v1/iguide_facade_submissions?select=id,mission_id,created_at,preview&order=created_at&limit=12", {}, token);
  if (!response.ok) throw Error("editor");
  return response.json();
}
export async function reviewFacade(id: string, publish: boolean, token: string) {
  const response = await api("/rest/v1/rpc/iguide_review_facade", { method: "POST", body: JSON.stringify({ submission: id, publish }) }, token);
  if (!response.ok) throw Error("review");
}
export async function signOutFacadeEditor(token: string) {
  await api("/auth/v1/logout?scope=local", { method: "POST" }, token);
}
