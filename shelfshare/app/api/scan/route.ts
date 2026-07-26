import { NextResponse } from "next/server";
import { writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { getCurrentUser } from "@/lib/auth";
import { ensureDataDirs, newId } from "@/lib/db";
import { createBook, createScan, getLibraryByUserId, updateScanStatus } from "@/lib/db/queries";
import { lookupBookMetadata } from "@/lib/metadata";
import { currentProviderName, recognizeBooks } from "@/lib/vision";

export const runtime = "nodejs";

// Defense in depth: the client already downscales before upload, but never
// trust that — cap the raw request body regardless of what the browser did.
const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });

  const library = getLibraryByUserId(user.id);
  if (!library) return NextResponse.json({ error: "No library found for this account." }, { status: 404 });

  const form = await request.formData();
  const file = form.get("photo");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Attach a photo of your shelf." }, { status: 400 });
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return NextResponse.json({ error: "Photo is too large (max 20MB)." }, { status: 413 });
  }

  const rawBytes = Buffer.from(await file.arrayBuffer());

  // Every uploaded photo is re-encoded through sharp before it ever touches
  // disk or a model: this validates it's actually a decodable image (sharp
  // throws on garbage/malicious input), auto-rotates from EXIF orientation
  // and then strips all EXIF (including any embedded GPS location) before
  // the photo is ever shown on a public share page, and caps dimensions
  // server-side regardless of what the client sent.
  let normalized: Buffer;
  try {
    normalized = await sharp(rawBytes)
      .rotate()
      .resize({ width: 2000, height: 2000, fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 85 })
      .toBuffer();
  } catch {
    return NextResponse.json({ error: "That doesn't look like a valid image file." }, { status: 400 });
  }

  ensureDataDirs();
  const filename = `${newId()}.jpg`;
  const filePath = path.join(process.cwd(), "public", "uploads", filename);
  await writeFile(filePath, normalized);
  const imagePath = `/uploads/${filename}`;

  const provider = currentProviderName();
  const scan = createScan({ libraryId: library.id, imagePath, provider });

  try {
    const detected = await recognizeBooks(normalized, "image/jpeg");
    updateScanStatus(scan.id, "recognized", JSON.stringify(detected));
    // Best-effort ISBN/cover enrichment, looked up in parallel — a slow or
    // failed Open Library lookup for one book never blocks the others or
    // fails the scan (see lib/metadata.ts).
    const enrichment = await Promise.all(detected.map((book) => lookupBookMetadata(book.title, book.author)));
    detected.forEach((book, i) => {
      const metadata = enrichment[i]!;
      createBook(null, {
        libraryId: library.id,
        scanId: scan.id,
        title: book.title,
        author: book.author,
        isbn: metadata.isbn,
        year: metadata.year,
        coverUrl: metadata.coverUrl,
        confidence: book.confidence,
        coverHue: book.coverHue,
        spineOrder: book.spineOrder,
      });
    });
    return NextResponse.json({ scanId: scan.id, bookCount: detected.length });
  } catch (err) {
    console.error("recognizeBooks failed", err);
    updateScanStatus(scan.id, "failed");
    return NextResponse.json(
      { error: "Couldn't read that photo. Try a clearer, well-lit shot of the shelf." },
      { status: 502 },
    );
  }
}
