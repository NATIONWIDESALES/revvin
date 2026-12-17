/** Photo intake: checked, resized and re-encoded in the browser, which also drops location and camera metadata. */
export const MAX_BYTES = 20 * 1024 * 1024;
export const MAX_EDGE = 1600;
export const MIN_EDGE = 600;
const ACCEPTED = ["image/jpeg", "image/png", "image/webp"];
export const ACCEPT_ATTR = ACCEPTED.join(",");

export class PhotoError extends Error {}

/** A plain reason the file cannot be used, or null when it can be tried. */
export function photoProblem(file: { type: string; size: number; name: string }): string | null {
  const heic = /heic|heif/i.test(file.type) || /\.(heic|heif)$/i.test(file.name);
  if (heic) return "This is an HEIC photo. On an iPhone, share it as JPEG or take a screenshot of it, then try again.";
  if (!ACCEPTED.includes(file.type)) return "Choose a photo saved as JPEG, PNG or WebP.";
  if (file.size === 0) return "This file is empty. Choose another photo.";
  if (file.size > MAX_BYTES) return "This photo is over 20 MB. Choose a smaller copy.";
  return null;
}

/** Target size: the long edge is capped, never enlarged. */
export function fitWithin(width: number, height: number, max = MAX_EDGE): { width: number; height: number } {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

export async function processPhoto(file: File): Promise<Blob> {
  const problem = photoProblem(file);
  if (problem) throw new PhotoError(problem);
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new PhotoError("We could not open this photo. Try a different JPEG or PNG.");
  }
  try {
    if (Math.max(bitmap.width, bitmap.height) < MIN_EDGE) throw new PhotoError("This photo is too small to show well. Use one at least 600 pixels wide.");
    const size = fitWithin(bitmap.width, bitmap.height);
    const canvas = document.createElement("canvas");
    canvas.width = size.width; canvas.height = size.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new PhotoError("This browser could not prepare the photo. Try another browser.");
    ctx.drawImage(bitmap, 0, 0, size.width, size.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.86));
    if (!blob) throw new PhotoError("This browser could not prepare the photo. Try another browser.");
    return blob;
  } finally {
    bitmap.close?.();
  }
}

/** Reads a bundled sample image from this site. Used by the tester's fictional example only. */
export async function blobFromAsset(src: string): Promise<Blob> {
  const res = await fetch(src);
  if (!res.ok) throw new PhotoError("The sample photo could not be read.");
  return res.blob();
}
