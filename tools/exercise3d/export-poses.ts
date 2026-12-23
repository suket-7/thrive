/**
 * Writes the joint positions of each exercise animation, frame by frame, for Blender to pose a 3D character from.
 * Run from the server folder:  npx tsx ../tools/exercise3d/export-poses.ts <out.json> [pattern,pattern...]
 */
import { writeFileSync } from "node:fs";
import { MOTIONS, repPhase, solve, FLOOR, type Motion } from "../../app/src/lib/exerciseMotion";

const [out, only] = process.argv.slice(2);
const FRAMES = 96; // one full rep, start back to start
const ids = only ? only.split(",") : Object.keys(MOTIONS);
const result: Record<string, unknown> = {};
for (const id of ids) {
  const m = (MOTIONS as Record<string, Motion>)[id];
  if (!m) throw new Error(`No motion called ${id}`);
  const frames = [];
  for (let i = 0; i < FRAMES; i++) frames.push(solve(m, repPhase(i / FRAMES, m.lower)));
  result[id] = { view: m.view, floor: FLOOR, scene: m.scene ?? [], carry: m.carry ?? null, loadAt: m.loadAt ?? "hand", frames };
}
writeFileSync(out, JSON.stringify(result));
console.log(`${ids.length} motions, ${FRAMES} frames each -> ${out}`);
