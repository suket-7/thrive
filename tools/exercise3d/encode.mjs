/**
 * Joins the frames Blender rendered for each exercise into one looping, transparent, animated WebP.
 *
 *   node encode.mjs <frames folder> <out folder> [--step 2] [--size 360] [--ms 3200]
 *
 * --step keeps every nth frame (2 halves the file for a 15 fps loop); --ms is how long one rep lasts.
 */
import { mkdirSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";

const [src, out, ...rest] = process.argv.slice(2);
const opt = (name, fallback) => (rest.includes(name) ? Number(rest[rest.indexOf(name) + 1]) : fallback);
const step = opt("--step", 2), size = opt("--size", 360), ms = opt("--ms", 3200);

mkdirSync(out, { recursive: true });
for (const name of readdirSync(src)) {
  const dir = join(src, name);
  if (!statSync(dir).isDirectory()) continue;
  const all = readdirSync(dir).filter((f) => f.endsWith(".png")).sort();
  const picked = all.filter((_, i) => i % step === 0);
  const frames = await Promise.all(picked.map((f) => sharp(join(dir, f)).resize(size, size).png().toBuffer()));
  const file = join(out, `${name}.webp`);
  await sharp(frames, { join: { animated: true } })
    .webp({ quality: 72, alphaQuality: 85, effort: 5, loop: 0, delay: picked.map(() => Math.round((ms / all.length) * step)) })
    .toFile(file);
  console.log(`${name}: ${picked.length} frames, ${(statSync(file).size / 1024).toFixed(0)} KB`);
}
