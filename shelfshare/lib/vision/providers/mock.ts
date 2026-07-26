import { createHash } from "node:crypto";
import { hueFromTitle } from "@/lib/covers";
import { FIXTURE_BOOKS } from "@/lib/vision/fixtures";
import type { DetectedBook, VisionProvider } from "@/lib/vision/types";

/** Small deterministic PRNG (mulberry32) so a given photo always "recognizes"
 * the same books — makes the whole app runnable and testable with zero
 * network access and no API key. */
function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seedFromBuffer(buf: Buffer): number {
  const digest = createHash("sha256").update(buf).digest();
  return digest.readUInt32BE(0);
}

function shuffle<T>(arr: T[], rand: () => number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

export const mockProvider: VisionProvider = {
  name: "mock",
  async recognize(image: Buffer): Promise<DetectedBook[]> {
    const rand = mulberry32(seedFromBuffer(image));
    const count = 6 + Math.floor(rand() * 7); // 6–12 books, deterministic per photo
    const picked = shuffle(FIXTURE_BOOKS, rand).slice(0, count);

    return picked.map((book, i) => {
      // ~1 in 5 detections comes back low-confidence, so the review screen
      // always has something worth double-checking.
      const isUncertain = rand() < 0.2;
      const confidence = isUncertain ? 0.35 + rand() * 0.3 : 0.82 + rand() * 0.17;
      return {
        title: book.title,
        author: book.author,
        confidence: Math.round(confidence * 100) / 100,
        spineOrder: i,
        coverHue: hueFromTitle(book.title, book.author),
      };
    });
  },
};
