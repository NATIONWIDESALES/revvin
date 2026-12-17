import qrcode from "qrcode-generator";

export type SignLayout = "letter" | "yard";
export interface SignSpec { id: SignLayout; name: string; note: string; /** Pixels of the drawing. */ width: number; height: number; /** PDF page size in points, 72 to the inch. */ pageWidth: number; pageHeight: number }

export const SIGN_LAYOUTS: Record<SignLayout, SignSpec> = {
  letter: { id: "letter", name: "Letter, 8.5 by 11 in", note: "For a window, a door or a clipboard on site.", width: 1275, height: 1650, pageWidth: 612, pageHeight: 792 },
  yard: { id: "yard", name: "Yard sign, 18 by 24 in", note: "For a print shop. Ask for corrugated plastic with a wire stake.", width: 1800, height: 2400, pageWidth: 1296, pageHeight: 1728 },
};

export interface SignContent { company: string; title: string; cityLabel: string; url: string }

/** The QR code as rows of dark and light squares. */
export function qrModules(url: string): boolean[][] {
  const qr = qrcode(0, "M");
  qr.addData(url);
  qr.make();
  const n = qr.getModuleCount();
  return Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => qr.isDark(r, c)));
}

/** Breaks text into lines that fit, using whatever measures a line's width. */
export function wrapLines(text: string, maxWidth: number, measure: (line: string) => number, maxLines = 3): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.trim().split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (line && measure(next) > maxWidth) { lines.push(line); line = word; } else line = next;
  }
  if (line) lines.push(line);
  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines);
  kept[maxLines - 1] = `${kept[maxLines - 1].replace(/[.,;:]?$/, "")}...`;
  return kept;
}

const PINE = "#074938", INK = "#152D28", CITRUS = "#DAF18E", WHITE = "#FFFFFF", MUTED = "#4A5F5A";
const SERIF = '"R2 Serif", Georgia, serif', SANS = '"R2 Sans", Inter, Arial, sans-serif';

/** Draws the sign. Text and a QR code only, so nothing from another site is ever read into it. */
export async function drawSign(layout: SignLayout, content: SignContent): Promise<HTMLCanvasElement> {
  const spec = SIGN_LAYOUTS[layout];
  const { width: W, height: H } = spec;
  const u = W / 100; // one percent of the width, so both layouts share the same proportions
  try { await Promise.all([document.fonts.load(`500 ${10 * u}px "R2 Serif"`), document.fonts.load(`600 ${3 * u}px "R2 Sans"`)]); } catch { /* fall back to system fonts */ }
  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("This browser cannot draw the sign.");
  const pad = 8 * u;
  ctx.fillStyle = WHITE; ctx.fillRect(0, 0, W, H);

  // Top band
  const bandH = 0.36 * H;
  ctx.fillStyle = PINE; ctx.fillRect(0, 0, W, bandH);
  ctx.fillStyle = CITRUS; ctx.textBaseline = "alphabetic";
  ctx.font = `600 ${3.1 * u}px ${SANS}`;
  ctx.fillText("RECENTLY COMPLETED BY", pad, pad + 3 * u);
  ctx.fillStyle = WHITE;
  let size = 11.5 * u;
  ctx.font = `500 ${size}px ${SERIF}`;
  let lines = wrapLines(content.company, W - 2 * pad, (l) => ctx.measureText(l).width, 3);
  while (lines.length > 2 && size > 7 * u) { size -= 0.5 * u; ctx.font = `500 ${size}px ${SERIF}`; lines = wrapLines(content.company, W - 2 * pad, (l) => ctx.measureText(l).width, 3); }
  let y = pad + 3 * u + size * 1.25;
  for (const l of lines) { ctx.fillText(l, pad, y); y += size * 1.08; }

  // Job
  y = bandH + 7.5 * u;
  ctx.fillStyle = INK; ctx.font = `500 ${5.4 * u}px ${SERIF}`;
  for (const l of wrapLines(content.title, W - 2 * pad, (t) => ctx.measureText(t).width, 2)) { ctx.fillText(l, pad, y); y += 6.4 * u; }
  ctx.fillStyle = MUTED; ctx.font = `400 ${3.2 * u}px ${SANS}`;
  ctx.fillText(content.cityLabel, pad, y + 0.6 * u);

  // QR code with a quiet zone, then what scanning it does
  const footH = 0.1 * H;
  const modules = qrModules(content.url);
  const qrTop = y + 6 * u;
  const qrSize = Math.min(W - 2 * pad, H - footH - qrTop - 14 * u, 46 * u);
  const cell = Math.floor(qrSize / (modules.length + 8));
  const drawn = cell * modules.length;
  const qx = pad + cell * 4, qy = qrTop + cell * 4;
  ctx.fillStyle = INK;
  modules.forEach((row, r) => row.forEach((dark, c) => { if (dark) ctx.fillRect(qx + c * cell, qy + r * cell, cell, cell); }));
  const tx = qx + drawn + 6 * u;
  ctx.font = `500 ${5 * u}px ${SERIF}`;
  let ty = qy + 5 * u;
  for (const l of wrapLines("Scan to see this job and ask for a quote.", W - tx - pad, (t) => ctx.measureText(t).width, 5)) { ctx.fillText(l, tx, ty); ty += 6 * u; }
  ctx.fillStyle = MUTED; ctx.font = `400 ${2.7 * u}px ${SANS}`;
  ty += 1.5 * u;
  for (const l of wrapLines(`Your request goes to ${content.company} only.`, W - tx - pad, (t) => ctx.measureText(t).width, 4)) { ctx.fillText(l, tx, ty); ty += 3.7 * u; }

  // Foot band
  ctx.fillStyle = CITRUS; ctx.fillRect(0, H - footH, W, footH);
  ctx.fillStyle = INK; ctx.font = `700 ${3.6 * u}px ${SANS}`;
  const mark = "R E V V I N";
  ctx.fillText(mark, pad, H - footH / 2 + 1.3 * u);
  ctx.font = `500 ${3.4 * u}px ${SERIF}`;
  const tag = "See who did the work.";
  ctx.fillText(tag, W - pad - ctx.measureText(tag).width, H - footH / 2 + 1.2 * u);
  return canvas;
}

export const canvasBlob = (canvas: HTMLCanvasElement) => new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("The sign could not be made."))), "image/png"));

/** One page at the true print size, with the drawing filling it. */
export async function signPdf(png: Blob, layout: SignLayout): Promise<Blob> {
  const { PDFDocument } = await import("pdf-lib");
  const spec = SIGN_LAYOUTS[layout];
  const doc = await PDFDocument.create();
  doc.setTitle("REVVIN job-site sign");
  const page = doc.addPage([spec.pageWidth, spec.pageHeight]);
  const image = await doc.embedPng(await png.arrayBuffer());
  page.drawImage(image, { x: 0, y: 0, width: spec.pageWidth, height: spec.pageHeight });
  return new Blob([new Uint8Array(await doc.save())], { type: "application/pdf" });
}

/** Starts the download from a click. The link is released later so slow browsers can finish. */
export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
