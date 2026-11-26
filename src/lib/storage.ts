import "server-only";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

// Lokaler Dateispeicher für Belege. Später austauschbar gegen S3 (Schweizer Hosting)
// mit derselben Schnittstelle.
const ROOT = path.resolve(/* turbopackIgnore: true */ process.env.STORAGE_DIR ?? "storage");

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];
const PDF_TYPE = "application/pdf";

export class UploadError extends Error {}

/**
 * Prüft und normalisiert eine hochgeladene Datei.
 * Fotos werden gedreht (EXIF) und auf max. 2000 px verkleinert, damit sie
 * für die KI-Analyse klein genug sind.
 */
export async function prepareUpload(bytes: Buffer, mimeType: string) {
  if (bytes.length === 0) throw new UploadError("Die Datei ist leer.");
  if (bytes.length > MAX_UPLOAD_BYTES) throw new UploadError("Die Datei ist grösser als 10 MB.");

  if (mimeType === PDF_TYPE) {
    if (bytes.subarray(0, 4).toString() !== "%PDF") throw new UploadError("Ungültige PDF-Datei.");
    return { bytes, mimeType: PDF_TYPE, ext: "pdf" };
  }
  if (IMAGE_TYPES.includes(mimeType)) {
    try {
      const out = await sharp(bytes)
        .rotate()
        .resize({ width: 2000, height: 2000, fit: "inside", withoutEnlargement: true })
        .jpeg({ quality: 85 })
        .toBuffer();
      return { bytes: out, mimeType: "image/jpeg", ext: "jpg" };
    } catch {
      throw new UploadError("Das Bild konnte nicht gelesen werden. Bitte als JPG oder PNG hochladen.");
    }
  }
  throw new UploadError("Nur Fotos (JPG, PNG, WebP) und PDF-Dateien sind erlaubt.");
}

export async function saveFile(organizationId: string, name: string, bytes: Buffer) {
  const relative = path.join(organizationId, name);
  const full = path.join(/* turbopackIgnore: true */ ROOT, relative);
  await mkdir(/* turbopackIgnore: true */ path.dirname(full), { recursive: true });
  await writeFile(/* turbopackIgnore: true */ full, bytes, { flag: "wx" }); // nie überschreiben
  return relative;
}

export async function loadFile(relativePath: string) {
  const full = path.resolve(/* turbopackIgnore: true */ ROOT, relativePath);
  if (!full.startsWith(ROOT + path.sep)) throw new Error("Ungültiger Pfad.");
  return readFile(/* turbopackIgnore: true */ full);
}
