"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";

const MAX_DIMENSION = 2000;

/** Downscales an image file in-browser before upload — keeps mobile data
 * usage and upload time reasonable even for a 12MP phone photo. The server
 * re-validates and re-encodes regardless (see app/api/scan/route.ts), so
 * this is purely a client-side courtesy, not a security boundary. */
async function downscaleToJpeg(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_DIMENSION / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  ctx.drawImage(bitmap, 0, 0, width, height);

  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Encoding failed"))), "image/jpeg", 0.88);
  });
}

export function ScanUploader() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "processing" | "uploading" | "error">("idle");
  const [error, setError] = useState<string | null>(null);

  async function handleFile(file: File) {
    setError(null);
    setPreviewUrl(URL.createObjectURL(file));
    setStatus("processing");
    try {
      const jpeg = await downscaleToJpeg(file);
      setStatus("uploading");
      const form = new FormData();
      form.append("photo", jpeg, "shelf.jpg");
      const res = await fetch("/api/scan", { method: "POST", body: form });
      const data = (await res.json()) as { scanId?: string; bookCount?: number; error?: string };
      if (!res.ok || !data.scanId) {
        setStatus("error");
        setError(data.error ?? "Upload failed. Try again.");
        return;
      }
      router.push(`/scan/${data.scanId}/review`);
    } catch {
      setStatus("error");
      setError("Something went wrong reading that photo. Try again.");
    }
  }

  return (
    <div className="flex flex-col items-center gap-5 px-4 py-6">
      <div className="flex w-full max-w-sm flex-col items-center gap-4 rounded-2xl border border-dashed border-shelf-300 p-6 text-center dark:border-ink-700">
        {previewUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- local object URL preview, not a Next-optimizable asset
          <img src={previewUrl} alt="Selected shelf photo" className="max-h-64 w-full rounded-lg object-cover" />
        ) : (
          <span className="text-5xl" aria-hidden>
            📚
          </span>
        )}

        <div className="flex flex-col gap-1">
          <p className="font-medium text-ink-700 dark:text-shelf-100">
            {status === "processing" && "Getting your photo ready…"}
            {status === "uploading" && "Reading the spines…"}
            {status === "idle" && "Take a photo of a shelf"}
            {status === "error" && "Something went wrong"}
          </p>
          <p className="text-sm text-ink-400">Good, even light and a straight-on angle read best.</p>
        </div>

        {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}

        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleFile(file);
          }}
        />

        <button
          type="button"
          disabled={status === "processing" || status === "uploading"}
          onClick={() => inputRef.current?.click()}
          className="min-h-12 w-full rounded-xl bg-shelf-600 px-4 text-base font-semibold text-white disabled:opacity-60"
        >
          {status === "processing" || status === "uploading" ? "One moment…" : "📷 Open camera"}
        </button>
      </div>
    </div>
  );
}
