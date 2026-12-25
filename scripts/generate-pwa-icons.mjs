// Generates the PNG icons used by the web app manifest, Apple touch icon, and
// install prompts from a single vector source. Run: node scripts/generate-pwa-icons.mjs
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import sharp from "sharp";

const gradient = `
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#FFDD6B"/>
      <stop offset="0.55" stop-color="#FFC629"/>
      <stop offset="1" stop-color="#E5A817"/>
    </linearGradient>
  </defs>`;

const mark = `
  <path d="M20 15v34M20 32l17-17M27 26l14 23" fill="none" stroke="url(#g)" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="50" cy="15" r="3.5" fill="#FFC629"/>`;

/** Standard icon with rounded corners, rendered from the app's /icon.svg motif. */
const iconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  ${gradient}
  <rect width="512" height="512" rx="116" fill="#0B0B0D"/>
  <rect x="8" y="8" width="496" height="496" rx="108" fill="none" stroke="#303034" stroke-width="16"/>
  <g transform="translate(256 256) scale(5.2) translate(-32 -32)">${mark}</g>
</svg>`;

/** Maskable icon: full-bleed background, mark kept inside the 80% safe zone. */
const maskableSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  ${gradient}
  <rect width="512" height="512" fill="#0B0B0D"/>
  <circle cx="256" cy="256" r="196" fill="none" stroke="#FFC629" stroke-opacity="0.14" stroke-width="10"/>
  <g transform="translate(256 256) scale(3.9) translate(-32 -32)">${mark}</g>
</svg>`;

/** iOS applies its own rounded mask; fill the square edge to edge. */
const appleSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 180" width="180" height="180">
  ${gradient}
  <rect width="180" height="180" fill="#0B0B0D"/>
  <g transform="translate(90 90) scale(1.95) translate(-32 -32)">${mark}</g>
</svg>`;

const outDir = fileURLToPath(new URL("../public/icons/", import.meta.url));
await mkdir(outDir, { recursive: true });

const jobs = [
  { name: "icon-192.png", svg: iconSvg, size: 192 },
  { name: "icon-512.png", svg: iconSvg, size: 512 },
  { name: "icon-maskable-192.png", svg: maskableSvg, size: 192 },
  { name: "icon-maskable-512.png", svg: maskableSvg, size: 512 },
  { name: "apple-touch-icon.png", svg: appleSvg, size: 180 },
];

for (const job of jobs) {
  await sharp(Buffer.from(job.svg))
    .resize(job.size, job.size)
    .png({ compressionLevel: 9 })
    .toFile(path.join(outDir, job.name));
  console.log("generated", job.name, `${job.size}x${job.size}`);
}
