import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const FIXTURE_DIR = path.dirname(fileURLToPath(import.meta.url));

/**
 * Writes a small, byte-for-byte reproducible JPEG to use as a "shelf photo".
 *
 * The offline recognizer (lib/vision/providers/mock.ts) seeds a PRNG from a
 * SHA-256 of the uploaded image bytes — it never looks at pixels — so a flat
 * colour field is a perfectly good stand-in for a real bookshelf and keeps a
 * binary blob out of the repository.
 */
export async function generateShelfPhoto(fileName = "shelf.jpg"): Promise<string> {
  const filePath = path.join(FIXTURE_DIR, fileName);
  await mkdir(FIXTURE_DIR, { recursive: true });

  const jpeg = await sharp({
    create: {
      width: 1200,
      height: 800,
      channels: 3,
      background: { r: 138, g: 96, b: 62 }, // a shelf-ish brown
    },
  })
    .jpeg({ quality: 90 })
    .toBuffer();

  await writeFile(filePath, jpeg);
  return filePath;
}
