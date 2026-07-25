/**
 * Generates the PWA app icons from a simple inline SVG (an open book on a
 * shelf-brown background). Run once at setup time; output is committed to
 * public/icons so the build doesn't depend on this script.
 */
import sharp from "sharp";
import { mkdirSync } from "node:fs";
import path from "node:path";

const svg = (size: number, padding: number) => `
<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <rect width="${size}" height="${size}" fill="#7d5324"/>
  <g transform="translate(${size / 2} ${size / 2})">
    <g transform="translate(${-(size - padding * 2) / 2} ${-(size - padding * 2) / 4})">
      <path d="M0 0 C ${(size - padding * 2) * 0.22} ${-(size - padding * 2) * 0.08}, ${(size - padding * 2) * 0.28} ${-(size - padding * 2) * 0.08}, ${(size - padding * 2) * 0.5} 0 L ${(size - padding * 2) * 0.5} ${(size - padding * 2) * 0.55} C ${(size - padding * 2) * 0.28} ${(size - padding * 2) * 0.47}, ${(size - padding * 2) * 0.22} ${(size - padding * 2) * 0.47}, 0 ${(size - padding * 2) * 0.55} Z" fill="#fbf7f0"/>
      <path d="M${(size - padding * 2)} 0 C ${(size - padding * 2) * 0.78} ${-(size - padding * 2) * 0.08}, ${(size - padding * 2) * 0.72} ${-(size - padding * 2) * 0.08}, ${(size - padding * 2) * 0.5} 0 L ${(size - padding * 2) * 0.5} ${(size - padding * 2) * 0.55} C ${(size - padding * 2) * 0.72} ${(size - padding * 2) * 0.47}, ${(size - padding * 2) * 0.78} ${(size - padding * 2) * 0.47}, ${(size - padding * 2)} ${(size - padding * 2) * 0.55} Z" fill="#e4cfa8"/>
    </g>
  </g>
</svg>`;

const outDir = path.join(process.cwd(), "public", "icons");
mkdirSync(outDir, { recursive: true });

const sizes = [
  { size: 192, padding: 40, name: "icon-192.png" },
  { size: 512, padding: 100, name: "icon-512.png" },
  { size: 512, padding: 40, name: "icon-maskable-512.png" }, // less padding: safe-zone fill for maskable
];

for (const { size, padding, name } of sizes) {
  await sharp(Buffer.from(svg(size, padding)))
    .png()
    .toFile(path.join(outDir, name));
  console.log(`wrote ${name}`);
}
