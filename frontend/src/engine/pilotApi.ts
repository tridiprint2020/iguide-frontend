const endpoint = (import.meta.env?.VITE_SUPABASE_URL ?? "").trim().replace(/\/$/, "");
const publicKey = (import.meta.env?.VITE_SUPABASE_PUBLISHABLE_KEY ?? "").trim();
export const pilotConfigured = /^https:\/\/[a-z0-9.-]+$/i.test(endpoint) && /^sb_publishable_[\w-]+$/.test(publicKey);

export function pilotRequest(path: string, options: RequestInit = {}, token?: string) {
  if (!pilotConfigured) throw Error("unconfigured");
  const headers = new Headers(options.headers);
  headers.set("apikey", publicKey);
  if (options.body) headers.set("Content-Type", "application/json");
  if (token) headers.set("Authorization", "Bearer " + token);
  return fetch(endpoint + path, { ...options, headers, cache: "no-store", credentials: "omit", referrerPolicy: "no-referrer" });
}
