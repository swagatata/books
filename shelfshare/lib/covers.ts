/** Deterministic "procedural cover" hue so every book gets consistent, decent-looking
 * cover art even when no real cover image was found — never depends on the network. */
export function hueFromTitle(title: string, author?: string | null): number {
  const key = `${title}|${author ?? ""}`;
  let hash = 2166136261; // FNV-1a
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash) % 360;
}
