/** Informe del representante en PDF. Se arma en el celular, sin internet, con las fotos y todos los datos de cada local. */
export type ReportPhoto = { bytes: Uint8Array<ArrayBuffer>; width: number; height: number };
export type ReportItem = { title: string; result: string; rows: [string, string][]; missing: string[]; photos: ReportPhoto[]; lostPhotos: number };
export type ReportData = { title: string; subtitle: string; stats: [string, string][]; items: ReportItem[] };

const W = 595, H = 842, M = 40, INK = "0.08 0.07 0.17", SOFT = "0.38 0.37 0.47", PINK = "0.77 0 0.54";
/** Anchos de Helvetica desde el espacio hasta la virgulilla. */
const WIDTHS = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584];
const CP1252: Record<string, number> = { "€": 128, "…": 133, "‘": 145, "’": 146, "“": 147, "”": 148, "•": 149, "–": 150, "—": 151 };

function code(char: string): number {
  const n = char.codePointAt(0) ?? 63;
  return CP1252[char] ?? ((n >= 32 && n < 127) || (n >= 160 && n < 256) ? n : 0);
}
/** Quita lo que la letra del PDF no puede dibujar, como los emojis. */
export const reportText = (value: string) => [...value.normalize("NFC").replace(/\s/g, " ")].filter(code).join("").replace(/ +/g, " ").trim();
export function textWidth(text: string, size: number, bold = false): number {
  return [...text].reduce((sum, c) => sum + (WIDTHS[code(c) - 32] ?? 600), 0) * size / 1000 * (bold ? 1.08 : 1);
}
export function wrapText(value: string, size: number, width: number, bold = false): string[] {
  const lines: string[] = []; let line = "";
  for (const word of reportText(value).split(" ")) {
    if (textWidth(line ? `${line} ${word}` : word, size, bold) <= width) { line = line ? `${line} ${word}` : word; continue; }
    if (line) lines.push(line);
    line = "";
    for (const c of word) { if (textWidth(line + c, size, bold) > width) { lines.push(line); line = ""; } line += c; }
  }
  if (line) lines.push(line);
  return lines;
}
/** Medidas reales de un JPEG, leídas de sus propios datos. */
export function jpegSize(b: Uint8Array): { width: number; height: number } | null {
  if (b[0] !== 0xff || b[1] !== 0xd8) return null;
  for (let i = 2; i + 9 < b.length && b[i] === 0xff;) {
    const kind = b[i + 1];
    if (kind >= 0xc0 && kind <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(kind)) return { height: b[i + 5] << 8 | b[i + 6], width: b[i + 7] << 8 | b[i + 8] };
    i += 2 + (b[i + 2] << 8 | b[i + 3]);
  }
  return null;
}
const literal = (text: string) => "(" + [...text].map(c => { const n = code(c); return "()\\".includes(c) ? "\\" + c : n > 126 ? "\\" + n.toString(8).padStart(3, "0") : c; }).join("") + ")";

export function buildReport(data: ReportData): Blob {
  const pages: { ops: string[]; images: number[] }[] = [], images: ReportPhoto[] = [];
  let y = 0;
  const page = () => pages[pages.length - 1];
  const open = () => { pages.push({ ops: [], images: [] }); y = H - M; };
  const room = (height: number) => { if (y - height < M + 14) open(); };
  const put = (text: string, x: number, at: number, size: number, bold: boolean, color: string) => { page().ops.push(`BT /${bold ? "B" : "R"} ${size} Tf ${color} rg ${x.toFixed(1)} ${at.toFixed(1)} Td ${literal(text)} Tj ET`); };
  const write = (text: string, size: number, bold = false, color = INK) => { for (const line of wrapText(text, size, W - 2 * M, bold)) { room(size * 1.35); y -= size * 1.35; put(line, M, y, size, bold, color); } };

  open();
  write(data.title, 22, true, PINK); y -= 2; write(data.subtitle, 11, false, SOFT); y -= 12;
  data.stats.forEach(([label, value], i) => {
    const x = M + i % 3 * 175;
    if (i % 3 === 0) { room(46); y -= 40; }
    put(reportText(value), x, y + 14, 18, true, INK); put(reportText(label), x, y, 10, false, SOFT);
  });
  y -= 18;
  data.items.forEach((item, i) => {
    const left = wrapText(`${i + 1}. ${item.title}`, 11, 290, true), right = wrapText(item.result, 10.5, 200);
    const height = Math.max(left.length, right.length) * 15 + 5;
    room(height);
    left.forEach((line, n) => put(line, M, y - 13 - n * 15, 11, true, INK)); right.forEach((line, n) => put(line, M + 310, y - 13 - n * 15, 10.5, false, SOFT));
    y -= height;
  });

  data.items.forEach((item, i) => {
    open();
    write(`${i + 1}. ${item.title}`, 18, true); write(item.result, 12, true, PINK); y -= 6;
    for (const [label, value] of item.rows) {
      const empty = !reportText(value), lines = empty ? ["Sin dato"] : wrapText(value, 11, W - 2 * M - 165);
      lines.forEach((line, n) => { room(16); y -= 16; if (!n) put(reportText(label), M, y, 10.5, true, SOFT); put(line, M + 165, y, 11, false, empty ? SOFT : INK); });
    }
    y -= 6;
    write(item.missing.length ? `Falta para activar: ${item.missing.join(", ")}.` : "Ficha completa.", 11, true, item.missing.length ? PINK : "0.04 0.45 0.24");
    if (item.lostPhotos) write(`${item.lostPhotos} foto(s) no se pudieron leer en este celular.`, 11, true, PINK);
    y -= 8;
    for (let n = 0; n < item.photos.length; n += 2) {
      const row = item.photos.slice(n, n + 2), wide = row.length > 1 ? (W - 2 * M - 10) / 2 : W - 2 * M;
      const sizes = row.map(p => { const k = Math.min(wide / p.width, 270 / p.height); return [p.width * k, p.height * k]; }), tall = Math.max(...sizes.map(s => s[1]));
      room(tall + 10);
      row.forEach((photo, c) => { const id = images.push(photo) - 1; page().images.push(id);
        page().ops.push(`q ${sizes[c][0].toFixed(1)} 0 0 ${sizes[c][1].toFixed(1)} ${(M + c * (wide + 10)).toFixed(1)} ${(y - sizes[c][1]).toFixed(1)} cm /F${id} Do Q`); });
      y -= tall + 10;
    }
  });
  pages.forEach((p, i) => { p.ops.push(`BT /R 9 Tf ${SOFT} rg ${M} 24 Td ${literal(`Uso interno de I·GUIDE · Página ${i + 1} de ${pages.length}`)} Tj ET`); });

  // Objetos: 1 catálogo, 2 páginas, 3 y 4 letras, luego fotos y al final cada página con su contenido.
  const parts: BlobPart[] = [], offsets: number[] = []; let size = 0;
  const add = (part: string | Uint8Array<ArrayBuffer>) => { parts.push(part); size += part.length; };
  const object = (body: string, stream?: string | Uint8Array<ArrayBuffer>) => { offsets.push(size); add(`${offsets.length} 0 obj\n${body}\n`); if (stream !== undefined) { add("stream\n"); add(stream); add("\nendstream\n"); } add("endobj\n"); };
  const firstPage = 5 + images.length;
  add("%PDF-1.4\n");
  object("<< /Type /Catalog /Pages 2 0 R /Lang (es-PE) >>");
  object(`<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${firstPage + i * 2} 0 R`).join(" ")}] >>`);
  for (const font of ["Helvetica", "Helvetica-Bold"]) object(`<< /Type /Font /Subtype /Type1 /BaseFont /${font} /Encoding /WinAnsiEncoding >>`);
  for (const p of images) object(`<< /Type /XObject /Subtype /Image /Width ${p.width} /Height ${p.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.bytes.length} >>`, p.bytes);
  pages.forEach((p, i) => {
    const content = p.ops.join("\n");
    object(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /R 3 0 R /B 4 0 R >> /XObject << ${p.images.map(id => `/F${id} ${5 + id} 0 R`).join(" ")} >> >> /Contents ${firstPage + i * 2 + 1} 0 R >>`);
    object(`<< /Length ${content.length} >>`, content);
  });
  const start = size;
  add(`xref\n0 ${offsets.length + 1}\n0000000000 65535 f \n${offsets.map(o => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size ${offsets.length + 1} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF`);
  return new Blob(parts, { type: "application/pdf" });
}
