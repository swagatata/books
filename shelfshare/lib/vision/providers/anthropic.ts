import Anthropic from "@anthropic-ai/sdk";
import { hueFromTitle } from "@/lib/covers";
import type { DetectedBook, VisionProvider } from "@/lib/vision/types";

const MODEL = "claude-opus-5";

const SUPPORTED_MEDIA_TYPES = ["image/jpeg", "image/png", "image/gif", "image/webp"] as const;
type SupportedMediaType = (typeof SUPPORTED_MEDIA_TYPES)[number];

function toSupportedMediaType(mime: string): SupportedMediaType {
  if ((SUPPORTED_MEDIA_TYPES as readonly string[]).includes(mime)) return mime as SupportedMediaType;
  throw new Error(`Unsupported image type for recognition: ${mime}`);
}

const PROMPT = `You are looking at a photo of a physical bookshelf. Identify every book you can make out from its spine or cover, reading left to right and top shelf to bottom shelf.

For each book, report the exact title and author as printed (correct obvious OCR-style misreads, but never invent a book that isn't visible). If a spine is partially obscured, angled, or hard to read, still give your best guess but lower the confidence score accordingly. Skip anything that clearly isn't a book (decor, boxes, unreadable spines with no discernible text).

Call record_books with your findings, preserving left-to-right shelf order.`;

interface RecordBooksInput {
  books: { title: string; author?: string | null; confidence: number }[];
}

function isRecordBooksInput(value: unknown): value is RecordBooksInput {
  if (!value || typeof value !== "object") return false;
  const books = (value as { books?: unknown }).books;
  return Array.isArray(books);
}

export const anthropicProvider: VisionProvider = {
  name: "anthropic",
  async recognize(image: Buffer, mime: string): Promise<DetectedBook[]> {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      throw new Error(
        "BOOK_VISION_PROVIDER=anthropic requires ANTHROPIC_API_KEY to be set. Unset the provider to fall back to the offline mock recognizer.",
      );
    }
    const mediaType = toSupportedMediaType(mime);
    const client = new Anthropic({ apiKey });

    const response = await client.messages.create({
      model: MODEL,
      max_tokens: 4096,
      tools: [
        {
          name: "record_books",
          description: "Record the books identified on the shelf, in left-to-right shelf order.",
          input_schema: {
            type: "object",
            properties: {
              books: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    title: { type: "string", description: "Exact title as printed on the spine/cover." },
                    author: { type: ["string", "null"], description: "Author as printed, or null if unreadable." },
                    confidence: {
                      type: "number",
                      description: "0 to 1 confidence that this title/author was read correctly.",
                    },
                  },
                  required: ["title", "confidence"],
                },
              },
            },
            required: ["books"],
          },
        },
      ],
      tool_choice: { type: "tool", name: "record_books" },
      messages: [
        {
          role: "user",
          content: [
            { type: "image", source: { type: "base64", media_type: mediaType, data: image.toString("base64") } },
            { type: "text", text: PROMPT },
          ],
        },
      ],
    });

    const toolUse = response.content.find(
      (block): block is Anthropic.ToolUseBlock => block.type === "tool_use" && block.name === "record_books",
    );
    if (!toolUse || !isRecordBooksInput(toolUse.input)) {
      throw new Error("Recognition failed: the model didn't return a structured book list.");
    }

    return toolUse.input.books
      .filter((b) => typeof b.title === "string" && b.title.trim().length > 0)
      .map((b, i) => {
        const title = b.title.trim();
        const author = b.author?.trim() || null;
        const confidence = typeof b.confidence === "number" ? Math.max(0, Math.min(1, b.confidence)) : 0.7;
        return { title, author, confidence, spineOrder: i, coverHue: hueFromTitle(title, author) };
      });
  },
};
