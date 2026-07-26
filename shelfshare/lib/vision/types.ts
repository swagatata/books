export interface DetectedBook {
  title: string;
  author: string | null;
  /** 0–1 confidence that this title/author was read correctly. */
  confidence: number;
  /** Left-to-right position on the shelf, as read by the recognizer. */
  spineOrder: number;
  /** Deterministic hue (0–359) for the procedural cover art. */
  coverHue: number;
}

export interface VisionProvider {
  name: string;
  recognize(image: Buffer, mime: string): Promise<DetectedBook[]>;
}
