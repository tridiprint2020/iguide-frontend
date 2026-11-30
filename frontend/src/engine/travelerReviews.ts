import { pilotRequest } from "./pilotApi";

export type ReviewDraft = { stars: number; visited: boolean; alias: string; body: string };
export type PublicReview = ReviewDraft & { id: string; updated_at: string };
export type OwnReview = ReviewDraft & { updated_at: string; hidden: boolean };
export type ReviewSummary = { visited: boolean; votes: number; average: number };
export const REVIEW_PAGE_SIZE = 6;

export function createReviewService(request: typeof pilotRequest = pilotRequest) {
  let token = "";
  let expires = 0;
  const signedIn = () => Boolean(token) && expires > Date.now();

  async function read<T>(path: string, options: RequestInit = {}, personal = false): Promise<T> {
    if (personal && !signedIn()) throw Error("session");
    const timeout = new AbortController();
    const id = setTimeout(() => timeout.abort(), 15000);
    const abort = () => timeout.abort();
    if (options.signal?.aborted) abort();
    options.signal?.addEventListener("abort", abort, { once: true });
    try {
      const response = await request(path, { ...options, signal: timeout.signal }, personal ? token : undefined);
      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        if (err.code === "40001") throw Error("conflict");
        if (personal && response.status === 401) { token = ""; expires = 0; throw Error("session"); }
        if (path.startsWith("/auth/v1/token")) throw Error("login");
        throw Error("request");
      }
      const raw = await response.text();
      return (raw ? JSON.parse(raw) : null) as T;
    } finally {
      clearTimeout(id);
      options.signal?.removeEventListener("abort", abort);
    }
  }
  const post = (data: unknown): RequestInit => ({ method: "POST", body: JSON.stringify(data) });
  function table<T>(name: string, place: string, query: string, signal?: AbortSignal, personal = false) {
    return read<T>("/rest/v1/iguide_review_" + name + "?place_id=eq." + encodeURIComponent(place) + "&" + query, { signal }, personal);
  }
  return {
    signedIn,
    async signIn(email: string, password: string) {
      const auth = await read<{access_token: string; expires_in: number}>("/auth/v1/token?grant_type=password", post({email:email.trim(), password}));
      if (!auth?.access_token || !(auth.expires_in > 0)) throw Error("login");
      token = auth.access_token;
      expires = Date.now() + Math.max(0, auth.expires_in - 5) * 1000;
    },
    async signOut() {
      try { if (signedIn()) await read("/auth/v1/logout?scope=local", {method:"POST"}, true); }
      finally { token = ""; expires = 0; }
    },
    totals(place: string, signal?: AbortSignal) {
      return table<ReviewSummary[]>("summary", place, "select=visited,votes,average", signal);
    },
    list(place: string, offset = 0, signal?: AbortSignal) {
      return table<PublicReview[]>("feed", place, "select=id,stars,visited,alias,body,updated_at&order=updated_at.desc,id.desc&limit=" + REVIEW_PAGE_SIZE + "&offset=" + offset, signal);
    },
    async mine(place: string) {
      const rows = await table<OwnReview[]>("mine", place, "select=stars,visited,alias,body,updated_at,hidden&limit=1", undefined, true);
      return rows[0] ?? null;
    },
    save(place: string, draft: ReviewDraft, version: string | null) {
      return read<string>("/rest/v1/rpc/iguide_submit_review", post({
        p_place_id: place, p_stars: draft.stars, p_visited: draft.visited, p_alias: draft.alias.trim(),
        p_body: draft.body.trim(), p_expected: version,
      }), true);
    },
    async remove(place: string, version: string) {
      const done = await read<boolean>("/rest/v1/rpc/iguide_remove_review", post({ p_place_id: place, p_expected: version }), true);
      if (!done) throw Error("conflict");
    },
  };
}
export const travelerReviews = createReviewService();
