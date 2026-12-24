// Copies the MapLibre GL worker next to the app so it is served from /maplibre/.
//
// MapLibre GL JS v6 derives its default worker URL from `import.meta.url`, which
// breaks after bundlers (Turbopack / webpack) rewrite module URLs, producing:
//   "Worker failed to load. Check that the worker URL is correct."
// Pointing `maplibregl.setWorkerUrl()` at this same-origin static copy fixes it
// in both `next dev` and `next start`.
//
// Runs automatically on `postinstall`, `predev`, and `prebuild`.
import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const src = resolve(root, "node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs");
const dest = resolve(root, "public/maplibre/maplibre-gl-worker.mjs");

try {
  if (!existsSync(src)) {
    console.warn("[maplibre-worker] maplibre-gl is not installed yet; skipping copy.");
    process.exit(0);
  }
  mkdirSync(dirname(dest), { recursive: true });
  copyFileSync(src, dest);
  console.log("[maplibre-worker] synced public/maplibre/maplibre-gl-worker.mjs");
} catch (error) {
  console.warn("[maplibre-worker] could not sync worker:", error?.message ?? error);
}
