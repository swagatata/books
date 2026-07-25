import { mockProvider } from "@/lib/vision/providers/mock";
import { anthropicProvider } from "@/lib/vision/providers/anthropic";
import type { DetectedBook, VisionProvider } from "@/lib/vision/types";

export type { DetectedBook };

function resolveProvider(): VisionProvider {
  const configured = process.env.BOOK_VISION_PROVIDER?.trim().toLowerCase();
  if (configured === "anthropic") return anthropicProvider;
  if (configured === "mock") return mockProvider;
  // No explicit choice: use Claude if a key is present, otherwise the
  // offline mock — so `npm run dev` works with zero configuration.
  return process.env.ANTHROPIC_API_KEY ? anthropicProvider : mockProvider;
}

export function currentProviderName(): string {
  return resolveProvider().name;
}

export async function recognizeBooks(image: Buffer, mime: string): Promise<DetectedBook[]> {
  return resolveProvider().recognize(image, mime);
}
