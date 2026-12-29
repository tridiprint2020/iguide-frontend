import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { handle, type Person, type Photo, type Store, type Visit } from "./logic.ts";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const BUCKET = "iguide-rep-photos", now = () => new Date().toISOString();
// deno-lint-ignore no-explicit-any
async function ok<T>(query: PromiseLike<{ data: any; error: { message: string } | null }>): Promise<T> { const { data, error } = await query; if (error) throw new Error(error.message); return data as T; }

const store: Store = {
  claimInvite: async hash => (await ok<{ person_id: string }[]>(db.from("iguide_rep_keys").update({ used_at: now() }).eq("hash", hash).eq("kind", "invite").is("used_at", null).gt("expires_at", now()).select("person_id")))[0]?.person_id ?? null,
  deviceOwner: async hash => (await ok<{ person_id: string } | null>(db.from("iguide_rep_keys").select("person_id").eq("hash", hash).eq("kind", "device").maybeSingle()))?.person_id ?? null,
  addKey: async (hash, person_id, kind, expires_at) => { await ok(db.from("iguide_rep_keys").insert({ hash, person_id, kind, expires_at })); },
  dropKeys: async person => { await ok(db.from("iguide_rep_keys").delete().eq("person_id", person)); },
  person: id => ok<Person | null>(db.from("iguide_rep_people").select("id,name,role,active").eq("id", id).maybeSingle()),
  people: () => ok<Person[]>(db.from("iguide_rep_people").select("id,name,role,active").order("created_at")),
  addPerson: (name, role) => ok<Person>(db.from("iguide_rep_people").insert({ name, role }).select("id,name,role,active").single()),
  deactivate: async id => { await ok(db.from("iguide_rep_people").update({ active: false }).eq("id", id)); },
  visit: (person, local) => ok<Visit | null>(db.from("iguide_rep_visits").select("*").eq("person_id", person).eq("local_id", local).maybeSingle()),
  visits: person => { const q = db.from("iguide_rep_visits").select("*").order("updated_at", { ascending: false }); return ok<Visit[]>(person ? q.eq("person_id", person) : q); },
  putVisit: async v => { await ok(db.from("iguide_rep_visits").upsert({ ...v, decided_at: null, decided_by: null, updated_at: now() })); },
  decide: async (person, local, state, reason, by) => { await ok(db.from("iguide_rep_visits").update({ state, reason, decided_by: by, decided_at: now() }).eq("person_id", person).eq("local_id", local)); },
  photos: (person, local) => { let q = db.from("iguide_rep_photos").select("*").order("created_at"); if (person) q = q.eq("person_id", person); if (local) q = q.eq("local_id", local); return ok<Photo[]>(q); },
  photo: id => ok<Photo | null>(db.from("iguide_rep_photos").select("*").eq("id", id).maybeSingle()),
  addPhoto: async (p, bytes) => { await ok(db.storage.from(BUCKET).upload(p.path, bytes, { contentType: "image/jpeg" })); await ok(db.from("iguide_rep_photos").insert(p)); },
  setPhoto: async (id, patch) => { await ok(db.from("iguide_rep_photos").update(patch).eq("id", id)); },
  sign: async paths => Object.fromEntries((await ok<{ path: string | null; signedUrl: string }[]>(db.storage.from(BUCKET).createSignedUrls(paths, 3600))).map(s => [s.path ?? "", s.signedUrl])),
  log: async e => { await ok(db.from("iguide_rep_log").insert(e)); },
};
Deno.serve(req => handle(req, store));
