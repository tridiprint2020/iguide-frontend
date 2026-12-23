// Lugares propuestos por la comunidad o por sus dueños.
// No hay servidor: el visitante envía un texto ordenado (y su foto) por correo o WhatsApp,
// y el Fundador lo pega en su bandeja, donde se agrupan los repetidos y se decide.

export type ProposalKind = "lugar" | "local";
export type ProposalCategory = "comida" | "cafe" | "bar" | "artesania" | "atractivo" | "hospedaje" | "otro";

export const proposalCategories: Record<ProposalCategory, [string, string]> = {
  comida: ["Comida", "Food"],
  cafe: ["Café", "Café"],
  bar: ["Bar o noche", "Bar or nightlife"],
  artesania: ["Artesanía o tienda", "Crafts or shop"],
  atractivo: ["Paseo o atractivo", "Walk or sight"],
  hospedaje: ["Hospedaje", "Lodging"],
  otro: ["Otro", "Other"],
};

export const proposalKinds: Record<ProposalKind, [string, string]> = {
  lugar: ["Lugar propuesto", "Suggested place"],
  local: ["Mi establecimiento", "My business"],
};

export type Proposal = {
  code: string; kind: ProposalKind; language: "es" | "en";
  name: string; category: ProposalCategory;
  latitude?: number; longitude?: number; mapLink?: string; address?: string;
  special: string; order?: string; visited?: boolean;
  hours?: string; social?: string; invites?: boolean; photo?: boolean;
};

const clean = (value: string | undefined, max: number) =>
  // eslint-disable-next-line no-control-regex -- quitar saltos y caracteres de control del texto pegado
  (value ?? "").replace(/[\u0000-\u001f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max);

/** Lee un pin: coordenadas pegadas («-12.07, -75.20») o un enlace de Google Maps con @lat,lng o q=lat,lng. */
export function readPin(text: string): { latitude: number; longitude: number } | { mapLink: string } | null {
  const value = text.trim();
  if (!value) return null;
  const pair = /(-?\d{1,2}(?:\.\d+)?)\s*[,\s]\s*(-?\d{1,3}(?:\.\d+)?)/.exec(
    /[@=]/.test(value) ? value.split(/[@=]/).slice(1).join(" ") : value);
  if (pair) {
    const latitude = Number(pair[1]), longitude = Number(pair[2]);
    if (Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180 && pair[1].includes(".") && pair[2].includes("."))
      return { latitude: Math.round(latitude * 1e6) / 1e6, longitude: Math.round(longitude * 1e6) / 1e6 };
  }
  if (/^https:\/\/(maps\.app\.goo\.gl|goo\.gl\/maps|(www\.)?google\.[a-z.]+\/maps)\//i.test(value) && value.length <= 300)
    return { mapLink: value };
  return null;
}

const yes = (en: boolean) => (en ? "Yes" : "Sí");
const no = (en: boolean) => (en ? "No" : "No");

/** Texto que el visitante envía. Etiquetas fijas para que la bandeja lo lea sin dudas. */
export function proposalText(p: Proposal, version: string): string {
  const en = p.language === "en";
  const L = (es: string, eng: string) => (en ? eng : es);
  const lines = [
    "I·GUIDE " + version + " · " + proposalKinds[p.kind][en ? 1 : 0] + " · " + (en ? "EN" : "ES"),
    L("Nombre: ", "Name: ") + clean(p.name, 80),
    L("Categoría: ", "Category: ") + proposalCategories[p.category][en ? 1 : 0],
  ];
  if (p.latitude !== undefined && p.longitude !== undefined) lines.push(L("Ubicación: ", "Location: ") + p.latitude + ", " + p.longitude);
  else if (p.mapLink) lines.push(L("Mapa: ", "Map: ") + p.mapLink);
  if (p.address) lines.push(L("Dirección: ", "Address: ") + clean(p.address, 120));
  lines.push(L("Especial: ", "Special: ") + clean(p.special, 280));
  if (p.order) lines.push(L("Recomienda: ", "Recommends: ") + clean(p.order, 160));
  if (p.kind === "lugar" && p.visited !== undefined) lines.push(L("Lo visitó: ", "Visited: ") + (p.visited ? yes(en) : no(en)));
  if (p.kind === "local") {
    if (p.hours) lines.push(L("Horario: ", "Hours: ") + clean(p.hours, 120));
    if (p.social) lines.push(L("Redes: ", "Social: ") + clean(p.social, 80));
    lines.push(L("Invita a conocerlo: ", "Invites a visit: ") + (p.invites ? yes(en) : no(en)));
  }
  lines.push(L("Foto: ", "Photo: ") + (p.photo ? L("adjunta", "attached") : L("sin foto", "none")));
  lines.push("#LP-" + p.code.toUpperCase());
  return lines.join("\n");
}

const fields: Record<string, keyof Proposal> = {
  "Nombre": "name", "Name": "name", "Categoría": "category", "Category": "category",
  "Ubicación": "latitude", "Location": "latitude", "Mapa": "mapLink", "Map": "mapLink",
  "Dirección": "address", "Address": "address", "Especial": "special", "Special": "special",
  "Recomienda": "order", "Recommends": "order", "Lo visitó": "visited", "Visited": "visited",
  "Horario": "hours", "Hours": "hours", "Redes": "social", "Social": "social",
  "Invita a conocerlo": "invites", "Invites a visit": "invites", "Foto": "photo", "Photo": "photo",
};

/** Lee uno o varios informes pegados juntos (por ejemplo, varios correos seguidos). */
export function parseProposals(raw: string): Proposal[] {
  const out: Proposal[] = [];
  const blocks = raw.replaceAll("\r", "").split(/(?=^I[.·]GUIDE 2\.0-)/m);
  for (const block of blocks) {
    const lines = block.trim().split("\n").map(l => l.trim()).filter(Boolean);
    const head = /^I[.·]GUIDE 2\.0-[a-z0-9.-]{1,30} · (.+) · (ES|EN)$/.exec(lines[0] ?? "");
    const code = /^#LP-([A-F0-9]{8})$/.exec(lines.at(-1) ?? "")?.[1];
    if (!head || !code) continue;
    const en = head[2] === "EN";
    const kind = (Object.keys(proposalKinds) as ProposalKind[]).find(k => proposalKinds[k][en ? 1 : 0] === head[1]);
    if (!kind) continue;
    const p: Partial<Proposal> = { code: code.toLowerCase(), kind, language: en ? "en" : "es" };
    for (const line of lines.slice(1, -1)) {
      const at = line.indexOf(": ");
      if (at < 0) continue;
      const key = fields[line.slice(0, at)], value = line.slice(at + 2).trim();
      if (!key || !value) continue;
      if (key === "category") p.category = (Object.keys(proposalCategories) as ProposalCategory[])
        .find(c => proposalCategories[c][en ? 1 : 0] === value) ?? "otro";
      else if (key === "latitude") {
        const pin = readPin(value);
        if (pin && "latitude" in pin) { p.latitude = pin.latitude; p.longitude = pin.longitude; }
      } else if (key === "mapLink") { const pin = readPin(value); if (pin && "mapLink" in pin) p.mapLink = pin.mapLink; }
      else if (key === "visited" || key === "invites") p[key] = /^(sí|si|yes)$/i.test(value);
      else if (key === "photo") p.photo = /^(adjunta|attached)$/i.test(value);
      else (p as Record<string, unknown>)[key] = clean(value, 280);
    }
    if (p.name && p.special && p.category) out.push(p as Proposal);
  }
  return out;
}

const simplify = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
  .replace(/\b(el|la|los|las|de|del|restaurante|restaurant|cafe|bar|huarique)\b/g, " ").replace(/[^a-z0-9]+/g, " ").trim();

function meters(a: Proposal, b: Proposal) {
  if (a.latitude === undefined || b.latitude === undefined || a.longitude === undefined || b.longitude === undefined) return Infinity;
  const rad = Math.PI / 180, dLat = (b.latitude - a.latitude) * rad, dLng = (b.longitude - a.longitude) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.latitude * rad) * Math.cos(b.latitude * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(h));
}

export type ProposalStage = "registrar" | "evaluar" | "prioridad" | "aprobable";
export const proposalStages: Record<ProposalStage, string> = {
  registrar: "Registrada", evaluar: "En evaluación", prioridad: "Revisión prioritaria", aprobable: "Aprobable sin visita",
};

export type ProposalGroup = {
  name: string; proposals: Proposal[]; recommendations: number; invited: boolean; fromOwner: boolean;
  stage: ProposalStage; photos: number; needsLocation: boolean;
};

/**
 * Une las propuestas del mismo lugar (mismo nombre simplificado, o a menos de 60 m con nombre parecido)
 * y cuenta recomendaciones independientes: cada código cuenta una vez y la del dueño no suma.
 * Reglas iniciales: 1 registrar · 3 evaluar · 5 prioridad · 10 aprobable sin visita. La decisión es del Fundador.
 */
export function groupProposals(list: Proposal[]): ProposalGroup[] {
  const seen = new Set<string>();
  const groups: Proposal[][] = [];
  for (const p of list) {
    if (seen.has(p.code)) continue;
    seen.add(p.code);
    const key = simplify(p.name);
    const group = groups.find(g => g.some(q => {
      const other = simplify(q.name);
      const close = meters(p, q) <= 60;
      return (key && key === other) || (close && (key.includes(other) || other.includes(key) || key.split(" ")[0] === other.split(" ")[0]));
    }));
    if (group) group.push(p); else groups.push([p]);
  }
  return groups.map(proposals => {
    const recommendations = proposals.filter(p => p.kind === "lugar").length;
    const stage: ProposalStage = recommendations >= 10 ? "aprobable" : recommendations >= 5 ? "prioridad" : recommendations >= 3 ? "evaluar" : "registrar";
    const best = proposals.find(p => p.kind === "local") ?? proposals[0];
    return {
      name: best.name, proposals, recommendations, stage,
      invited: proposals.some(p => p.kind === "local" && p.invites),
      fromOwner: proposals.some(p => p.kind === "local"),
      photos: proposals.filter(p => p.photo).length,
      needsLocation: !proposals.some(p => p.latitude !== undefined),
    };
  }).sort((a, b) => b.recommendations - a.recommendations || Number(b.invited) - Number(a.invited) || a.name.localeCompare(b.name));
}
