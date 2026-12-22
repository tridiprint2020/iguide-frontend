// Small, centered comparisons of a mostly planar entrance. This result is never a GPS fix.
export const FACADE_GRID = 96;
export const FACADE_MIN_POINTS = 18;
const MAX_POINTS = 56;
const MARGIN = 10;
type Point = { x: number; y: number; words: number[] };
export type FacadeMask = { x: number; y: number };
export const MASK_RADIUS = 0.1;
export type FacadeMatch = "centered" | "off-center" | "unknown";

function samplePairs() {
  let seed = 94073;
  function offset() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return (seed >>> 16) % 17 - 8;
  }
  return Array.from({ length: 128 }, () => [offset(), offset(), offset(), offset()]);
}
const pairs = samplePairs();

export function extractFacadeSignature(gray: Uint8Array, masks: FacadeMask[] = []): string {
  const n = FACADE_GRID;
  if (gray.length !== n * n) return "";
  const smooth = new Uint8Array(gray.length);
  for (let y = 1; y < n - 1; y++) for (let x = 1; x < n - 1; x++) {
    const i = y * n + x;
    smooth[i] = (4 * gray[i] + gray[i-1] + gray[i+1] + gray[i-n] + gray[i+n]) / 8;
  }
  const candidates: { x: number; y: number; score: number }[] = [];
  for (let y = MARGIN; y < n - MARGIN; y++) for (let x = MARGIN; x < n - MARGIN; x++) {
    if (masks.some(mask => Math.hypot(x / n - mask.x, y / n - mask.y) < MASK_RADIUS + MARGIN / n)) continue;
    let xx = 0, xy = 0, yy = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const k = (y + dy) * n + x + dx;
      const gx = smooth[k+1] - smooth[k-1], gy = smooth[k+n] - smooth[k-n];
      xx += gx * gx; yy += gy * gy; xy += gx * gy;
    }
    const score = (xx + yy - Math.hypot(xx - yy, 2 * xy)) / 2;
    if (score > 420) candidates.push({ x, y, score });
  }
  candidates.sort((a, b) => b.score - a.score);
  const points: { x: number; y: number }[] = [];
  const hex = (value: number, length: number) => (value >>> 0).toString(16).padStart(length, "0");
  let signature = "";
  for (const p of candidates) {
    if (points.some(other => (p.x - other.x) ** 2 + (p.y - other.y) ** 2 < 36)) continue;
    points.push(p);
    signature += hex(p.x, 2) + hex(p.y, 2);
    for (let word = 0; word < 4; word++) {
      let bits = 0;
      for (let bit = 0; bit < 32; bit++) {
        const [ax, ay, bx, by] = pairs[word * 32 + bit];
        if (smooth[(p.y+ay)*n + p.x+ax] < smooth[(p.y+by)*n + p.x+bx]) bits |= 1 << bit;
      }
      signature += hex(bits, 8);
    }
    if (points.length === MAX_POINTS) break;
  }
  return points.length >= FACADE_MIN_POINTS ? signature : "";
}

function decode(signature: string): Point[] {
  if (typeof signature !== "string" || signature.length % 36 || signature.length < FACADE_MIN_POINTS * 36 ||
      signature.length > MAX_POINTS * 36 || !/^[a-f0-9]+$/.test(signature)) return [];
  const result: Point[] = [];
  for (let i = 0; i < signature.length; i += 36) {
    const x = parseInt(signature.slice(i, i+2), 16), y = parseInt(signature.slice(i+2, i+4), 16);
    if (x < MARGIN || y < MARGIN || x >= FACADE_GRID-MARGIN || y >= FACADE_GRID-MARGIN) return [];
    const words = [];
    for (let j = 4; j < 36; j += 8) words.push(parseInt(signature.slice(i+j, i+j+8), 16));
    result.push({ x, y, words });
  }
  return result;
}

function hamming(a: Point, b: Point) {
  let distance = 0;
  for (let i = 0; i < 4; i++) {
    let v = a.words[i] ^ b.words[i];
    v -= (v >>> 1) & 0x55555555;
    v = (v & 0x33333333) + ((v >>> 2) & 0x33333333);
    distance += (Math.imul((v + (v >>> 4)) & 0x0f0f0f0f, 0x01010101) >>> 24);
  }
  return distance;
}

// A match must agree on appearance AND the geometry of points around the entrance.
export function matchFacadeSignature(reference: string, query: string): FacadeMatch {
  const known = decode(reference), live = decode(query);
  if (!known.length || !live.length) return "unknown";
  const used = new Set<Point>();
  const matches: { from: Point; to: Point; distance: number }[] = [];
  for (const from of known) {
    const nearest = live.map(to => ({ from, to, distance: hamming(from, to) })).sort((a,b) => a.distance - b.distance);
    if (nearest[0].distance <= 30 && nearest[0].distance < 0.76 * nearest[1].distance) matches.push(nearest[0]);
  }
  const unique = matches.sort((a,b) => a.distance-b.distance).filter(({to}) => {
    if (used.has(to)) return false;
    used.add(to); return true;
  });
  if (unique.length < 9) return "unknown";
  let bestSupport = 0, best: FacadeMatch = "unknown";
  const half = FACADE_GRID / 2;
  for (let i = 0; i < unique.length; i++) for (let j = i + 1; j < unique.length; j++) {
    const a = unique[i], b = unique[j];
    const sx = b.from.x-a.from.x, sy = b.from.y-a.from.y, span = sx*sx + sy*sy;
    if (span < 16*16) continue;
    const dx = b.to.x-a.to.x, dy = b.to.y-a.to.y;
    const u = (dx*sx + dy*sy) / span, v = (dy*sx-dx*sy) / span;
    const scale = Math.hypot(u,v);
    if (scale < 0.70 || scale > 1.43 || Math.abs(Math.atan2(v,u)) > 0.48) continue;
    const tx = a.to.x-u*a.from.x+v*a.from.y, ty = a.to.y-v*a.from.x-u*a.from.y;
    let support = 0, quadrants = 0;
    for (const {from, to} of unique) {
      const ex = u*from.x-v*from.y+tx-to.x, ey = v*from.x+u*from.y+ty-to.y;
      if (ex*ex+ey*ey > 12.25) continue;
      support++;
      quadrants |= 1 << ((from.x < half ? 1 : 0) + (from.y < half ? 2 : 0));
    }
    if (support < Math.max(9, unique.length * 0.60) || support <= bestSupport ||
        ![7,11,13,14,15].includes(quadrants)) continue;
    bestSupport = support;
    best = Math.hypot((u-v)*half+tx-half, (v+u)*half+ty-half) <= 8 ? "centered" : "off-center";
  }
  return best;
}
