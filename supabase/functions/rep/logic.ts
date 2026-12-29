/** Reglas del servidor de representantes. No conoce Supabase: recibe un almacén, y así se prueba sin internet. */
export type Role = "rep" | "admin";
export type State = "review" | "fix" | "approved" | "rejected";
export type Person = { id: string; name: string; role: Role; active: boolean };
export type Visit = { person_id: string; local_id: string; title: string; data: Record<string, unknown>; state: State; reason: string; decided_at: string | null; updated_at: string };
export type Photo = { id: string; person_id: string; local_id: string; ref: string; path: string; state: "review" | "approved" | "rejected"; reason: string; removed: boolean };
export type Log = { actor: string; person_id?: string; local_id?: string; photo_id?: string; action: string; reason?: string; previous?: unknown };
export interface Store {
  /** Gasta un código de invitación una sola vez y devuelve a su dueño. */
  claimInvite(hash: string): Promise<string | null>;
  deviceOwner(hash: string): Promise<string | null>;
  addKey(hash: string, person: string, kind: "invite" | "device", expiresAt: string | null): Promise<void>;
  dropKeys(person: string): Promise<void>;
  person(id: string): Promise<Person | null>;
  people(): Promise<Person[]>;
  addPerson(name: string, role: Role): Promise<Person>;
  deactivate(id: string): Promise<void>;
  visit(person: string, local: string): Promise<Visit | null>;
  visits(person?: string): Promise<Visit[]>;
  putVisit(v: Omit<Visit, "decided_at" | "updated_at">): Promise<void>;
  decide(person: string, local: string, state: State, reason: string, by: string): Promise<void>;
  photos(person?: string, local?: string): Promise<Photo[]>;
  photo(id: string): Promise<Photo | null>;
  addPhoto(p: Pick<Photo, "person_id" | "local_id" | "ref" | "path">, bytes: Uint8Array): Promise<void>;
  setPhoto(id: string, patch: Partial<Pick<Photo, "state" | "reason" | "removed">>): Promise<void>;
  sign(paths: string[]): Promise<Record<string, string>>;
  log(entry: Log): Promise<void>;
}

const LOCAL = /^([A-Z]{3}-\d{4}|NUEVO-[a-z0-9]{6,12})$/, UUID = /^[0-9a-f-]{36}$/, MAX_PHOTOS = 5, MAX_BYTES = 5 * 1024 * 1024;
const ALPHABET = "ABCDEFGHJKMNPQRSTVWXYZ23456789";
const HEADERS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type, x-iguide-rep, apikey", "Access-Control-Allow-Methods": "POST, OPTIONS", "Cache-Control": "no-store", "Content-Type": "application/json" };
class Refuse extends Error { status: number; constructor(status: number, message: string) { super(message); this.status = status; } }

export async function sha256(text: string): Promise<string> {
  return [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)))].map(b => b.toString(16).padStart(2, "0")).join("");
}
export const cleanCode = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, "");
export function newCode(): string {
  let out = "";
  while (out.length < 12) for (const n of crypto.getRandomValues(new Uint8Array(24))) if (n < 240 && out.length < 12) out += ALPHABET[n % 30];
  return out;
}
/** El orden de los campos cambia al guardarse en la base: se comparan ordenados. */
const stable = (v: unknown): string => Array.isArray(v) ? `[${v.map(stable).join()}]` : v && typeof v === "object" ? `{${Object.entries(v).sort(([a], [b]) => a < b ? -1 : 1).map(([k, x]) => JSON.stringify(k) + ":" + stable(x)).join()}}` : JSON.stringify(v) ?? "null";
const text = (v: unknown, max: number) => typeof v === "string" ? v.trim().slice(0, max) : "";

export async function handle(req: Request, store: Store): Promise<Response> {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: HEADERS });
  const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: HEADERS });
  try {
    if (req.method !== "POST") throw new Refuse(405, "Método no permitido.");
    const query = new URL(req.url).searchParams, action = query.get("a") ?? "";
    if (Number(req.headers.get("content-length") ?? 0) > MAX_BYTES + 1024) throw new Refuse(413, "Es demasiado grande.");

    if (action === "claim") {
      const body = await json(req), id = await store.claimInvite(await sha256(cleanCode(text(body.code, 40))));
      const owner = id ? await store.person(id) : null;
      if (!owner?.active) throw new Refuse(403, "Ese código no sirve o ya se usó. Pide uno nuevo.");
      const token = newCode() + newCode() + newCode();
      await store.addKey(await sha256(token), owner.id, "device", null);
      await store.log({ actor: owner.id, action: "claim" });
      return reply(200, { token, name: owner.name, role: owner.role });
    }

    const key = req.headers.get("x-iguide-rep") ?? "", ownerId = key ? await store.deviceOwner(await sha256(key)) : null;
    const me = ownerId ? await store.person(ownerId) : null;
    if (!me?.active) throw new Refuse(401, "Este celular ya no tiene acceso. Pide un código nuevo.");

    if (action === "photo") {
      const local = localId(query.get("local")), ref = text(query.get("ref"), 120);
      if (!ref) throw new Refuse(400, "Falta la foto.");
      const have = await store.photos(me.id, local);
      if (have.some(p => p.ref === ref)) return reply(200, { ok: true });
      if (!await store.visit(me.id, local)) throw new Refuse(409, "Primero sube la ficha.");
      if (have.filter(p => !p.removed).length >= MAX_PHOTOS) throw new Refuse(409, "Ya hay 5 fotos de este local.");
      const bytes = new Uint8Array(await req.arrayBuffer());
      if (bytes.length > MAX_BYTES || bytes.length < 100 || bytes[0] !== 0xff || bytes[1] !== 0xd8) throw new Refuse(400, "Esa foto no se pudo leer.");
      await store.addPhoto({ person_id: me.id, local_id: local, ref, path: `${me.id}/${local}/${crypto.randomUUID()}.jpg` }, bytes);
      return reply(200, { ok: true });
    }

    const body = await json(req);
    if (action === "put") {
      const local = localId(body.id), data = body.data;
      if (!data || typeof data !== "object" || Array.isArray(data) || JSON.stringify(data).length > 40000) throw new Refuse(400, "La ficha no se pudo leer.");
      const refs = Array.isArray(body.photos) ? body.photos.filter((r): r is string => typeof r === "string").slice(0, MAX_PHOTOS) : [];
      const old = await store.visit(me.id, local), have = await store.photos(me.id, local);
      const title = text(body.title, 300) || local;
      const changed = !old || stable(old.data) !== stable(data) || old.title !== title || refs.some(r => !have.some(p => p.ref === r && !p.removed)) || have.some(p => !p.removed && !refs.includes(p.ref));
      if (changed) {
        // Un dato nuevo vuelve a pedir revisión; lo anterior queda en el historial.
        await store.putVisit({ person_id: me.id, local_id: local, title, data: data as Record<string, unknown>, state: "review", reason: "" });
        await store.log({ actor: me.id, person_id: me.id, local_id: local, action: old ? "update" : "create", previous: old ? { data: old.data, state: old.state, reason: old.reason } : undefined });
      }
      for (const p of have) if (p.removed === refs.includes(p.ref)) await store.setPhoto(p.id, { removed: !p.removed });
      return reply(200, { have: have.map(p => p.ref), state: changed ? "review" : old!.state, reason: changed ? "" : old!.reason });
    }
    if (action === "mine") {
      const [visits, photos] = await Promise.all([store.visits(me.id), store.photos(me.id)]);
      return reply(200, { name: me.name, role: me.role, visits: visits.map(v => ({ id: v.local_id, state: v.state, reason: v.reason })), photos: photos.filter(p => !p.removed).map(p => ({ id: p.local_id, ref: p.ref, state: p.state, reason: p.reason })) });
    }

    if (me.role !== "admin") throw new Refuse(403, "Solo el administrador puede hacer eso.");
    if (action === "list") {
      const [visits, all, people] = await Promise.all([store.visits(), store.photos(), store.people()]), photos = all.filter(p => !p.removed);
      const urls = photos.length ? await store.sign(photos.map(p => p.path)) : {};
      return reply(200, { people: people.map(p => ({ ...p, me: p.id === me.id })), visits: visits.map(v => ({ ...v, rep: people.find(p => p.id === v.person_id)?.name ?? "", photos: photos.filter(p => p.person_id === v.person_id && p.local_id === v.local_id).map(p => ({ id: p.id, state: p.state, reason: p.reason, url: urls[p.path] ?? "" })) })) });
    }
    if (action === "decide") {
      const state = body.state as State, reason = text(body.reason, 400);
      if (!["review", "fix", "approved", "rejected"].includes(state)) throw new Refuse(400, "Decisión no válida.");
      if ((state === "fix" || state === "rejected") && reason.length < 3) throw new Refuse(400, "Escribe el motivo.");
      if (typeof body.photo === "string") {
        const photo = UUID.test(body.photo) ? await store.photo(body.photo) : null;
        if (!photo || state === "fix") throw new Refuse(404, "Esa foto ya no está.");
        await store.setPhoto(photo.id, { state, reason: state === "rejected" ? reason : "" });
        await store.log({ actor: me.id, person_id: photo.person_id, local_id: photo.local_id, photo_id: photo.id, action: `photo:${state}`, reason });
        return reply(200, { ok: true });
      }
      const local = localId(body.local), person = text(body.person, 36), visit = UUID.test(person) ? await store.visit(person, local) : null;
      if (!visit) throw new Refuse(404, "Ese local ya no está.");
      // Si el representante cambió la ficha mientras se revisaba, no se aprueba lo que no se vio.
      if (body.seen !== visit.updated_at) throw new Refuse(409, "La ficha cambió mientras la mirabas. Revísala otra vez.");
      await store.decide(person, local, state, state === "fix" || state === "rejected" ? reason : "", me.id);
      await store.log({ actor: me.id, person_id: person, local_id: local, action: state, reason });
      return reply(200, { ok: true });
    }
    if (action === "invite") {
      const existing = typeof body.person === "string" && UUID.test(body.person) ? await store.person(body.person) : null;
      const name = text(body.name, 60);
      if (!existing && name.length < 2) throw new Refuse(400, "Escribe el nombre.");
      if (existing && !existing.active) throw new Refuse(409, "Esa persona ya no tiene acceso.");
      const person = existing ?? await store.addPerson(name, "rep"), code = newCode();
      await store.addKey(await sha256(code), person.id, "invite", new Date(Date.now() + 48 * 3600000).toISOString());
      await store.log({ actor: me.id, person_id: person.id, action: "invite" });
      return reply(200, { code: code.replace(/(.{4})(?=.)/g, "$1-"), name: person.name });
    }
    if (action === "revoke") {
      const id = text(body.person, 36);
      if (id === me.id) throw new Refuse(409, "No puedes quitarte el acceso a ti mismo.");
      if (!UUID.test(id) || !await store.person(id)) throw new Refuse(404, "No encontré a esa persona.");
      await store.deactivate(id); await store.dropKeys(id);
      await store.log({ actor: me.id, person_id: id, action: "revoke" });
      return reply(200, { ok: true });
    }
    throw new Refuse(404, "No existe esa acción.");
  } catch (error) {
    if (error instanceof Refuse) return reply(error.status, { error: error.message });
    console.error(error instanceof Error ? error.message : "error");
    return reply(500, { error: "El servidor tuvo un problema. Prueba otra vez." });
  }
}
function localId(v: unknown): string { if (typeof v !== "string" || !LOCAL.test(v)) throw new Refuse(400, "Local no válido."); return v; }
async function json(req: Request): Promise<Record<string, unknown>> {
  const raw = await req.text(); if (raw.length > 60000) throw new Refuse(413, "Es demasiado grande.");
  try { const v: unknown = JSON.parse(raw || "{}"); if (v && typeof v === "object" && !Array.isArray(v)) return v as Record<string, unknown>; } catch { /* Se rechaza abajo. */ }
  throw new Refuse(400, "No se pudo leer el envío.");
}
