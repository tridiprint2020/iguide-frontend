import { useCallback, useEffect, useRef, useState } from "react";
import { claimCode, loadMarks, loadSession, repCall, RepCloudError, saveMarks, saveSession, uploadVisit, waiting, type RepMark, type RepMarks, type RepSession, type RepState } from "../../engine/repCloud";
import type { RepVisits } from "../../engine/repVisits";

type Mine = { name: string; role: RepSession["role"]; visits: { id: string; state: RepState; reason: string }[]; photos: { id: string; ref: string; state: RepState; reason: string }[] };

/** Sube lo pendiente a los pocos segundos de cada cambio, al abrir y cuando vuelve internet. */
export function useRepCloud(visits: RepVisits, titleOf: (id: string) => string) {
  const [session, setSession] = useState(loadSession);
  const [marks, setMarks] = useState(loadMarks);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const live = useRef({ visits, titleOf, marks, session, running: false });
  useEffect(() => { live.current.visits = visits; live.current.titleOf = titleOf; live.current.session = session; });

  const put = useCallback((next: RepMarks) => { live.current.marks = next; setMarks(next); saveMarks(next); }, []);
  const leave = useCallback((message = "") => { saveSession(null); setSession(null); setError(message); }, []);
  const fail = useCallback((e: unknown) => { if (e instanceof RepCloudError && e.status === 401) leave(e.message); else setError(e instanceof Error ? e.message : "No se pudo subir."); }, [leave]);

  const upload = useCallback(async () => {
    const now = live.current;
    if (!now.session || now.running) return;
    now.running = true; let lost = 0;
    try {
      const tried = new Set<string>();
      // Si algo cambia mientras sube, la siguiente vuelta lo toma.
      for (let id = waiting(now.visits, now.marks)[0]; id && now.session; id = waiting(now.visits, now.marks).find(x => !tried.has(x)) ?? "") {
        setBusy(true); tried.add(id);
        const save = (mark: RepMark) => put({ ...live.current.marks, [id]: mark });
        lost += await uploadVisit(id, now.titleOf(id), now.visits[id], now.session.token, save, now.marks[id]);
      }
      setError(lost ? `${lost} foto(s) ya no están en este celular. Tómalas otra vez.` : "");
    } catch (e) { fail(e); }
    finally { now.running = false; setBusy(false); }
  }, [fail, put]);

  const refresh = useCallback(async () => {
    const s = live.current.session; if (!s) return;
    try {
      const mine = await repCall<Mine>("mine", {}, s.token), next = { ...live.current.marks };
      for (const v of mine.visits) if (next[v.id]) next[v.id] = { ...next[v.id], state: v.state, reason: v.reason, notes: Object.fromEntries(mine.photos.filter(p => p.id === v.id && p.state === "rejected").map(p => [p.ref, p.reason])) };
      put(next);
    } catch (e) { if (e instanceof RepCloudError && e.status === 401) fail(e); }
  }, [fail, put]);

  useEffect(() => {
    if (!session) return;
    const wake = () => { if (!document.hidden) void upload().then(refresh); };
    const first = window.setTimeout(wake, 300);
    window.addEventListener("online", wake); document.addEventListener("visibilitychange", wake);
    return () => { window.clearTimeout(first); window.removeEventListener("online", wake); document.removeEventListener("visibilitychange", wake); };
  }, [session, upload, refresh]);
  useEffect(() => { if (!session) return; const timer = window.setTimeout(() => void upload(), 2500); return () => window.clearTimeout(timer); }, [visits, session, upload]);

  async function enter(code: string) {
    setBusy(true); setError("");
    try { const s = await claimCode(code); if (!saveSession(s)) { setError("El celular no pudo guardar el acceso."); return; } setSession(s); }
    catch (e) { setError(e instanceof Error ? e.message : "No se pudo entrar."); }
    finally { setBusy(false); }
  }
  return { session, marks, busy, error, pending: waiting(visits, marks).length, enter, leave, retry: () => void upload().then(refresh) };
}
