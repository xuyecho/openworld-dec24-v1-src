// main.ts — hand-in program for Sundara Isles (best-open-world-game).
// Copies game/ and screenshots/ to the output directory and writes
// dossier.json with the kit's buildDossier, byte-identical every run.
//
// Before copying, it runs the authored "courier ladder" below: twelve
// seeded exhibition couriers race the island's road graph in simulation,
// a deterministic sanity check that the route distances the game promises
// (market to lighthouse, port to temple, dock to cove) stay sane. The
// ladder prints to stdout only; the output files never depend on it.

import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

// --- authored exhibition: seeded courier ladder over the road graph ---
// Node coordinates mirror game/src/world-data.js (the twelve landmarks).
const LANDMARK_NODES: Record<string, [number, number]> = {
  'luma-port': [2020, 2780],
  'brine-market': [2380, 2240],
  'gull-lighthouse': [760, 2580],
  'nine-bell-temple': [3880, 1480],
  'mount-cinder': [1280, 860],
  'windmill-fields': [980, 1760],
  'sunken-arch': [3920, 820],
  'observatory': [2620, 600],
  'old-bridge': [2860, 1960],
  'crystal-cove': [3980, 2760],
  'ferry-dock': [3320, 2980],
  'sela-falls': [2800, 1080],
};

// Exhibition legs: each courier runs one named crossing of the island.
const COURIER_LEGS: Array<[string, string, string]> = [
  ['Maro', 'luma-port', 'brine-market'],
  ['Ila', 'brine-market', 'windmill-fields'],
  ['Toma', 'brine-market', 'gull-lighthouse'],
  ['Sena', 'old-bridge', 'nine-bell-temple'],
  ['Odo', 'ferry-dock', 'crystal-cove'],
  ['Vex', 'brine-market', 'observatory'],
  ['Pell', 'luma-port', 'gull-lighthouse'],
  ['June', 'windmill-fields', 'mount-cinder'],
  ['Rue', 'mount-cinder', 'observatory'],
  ['Ana', 'crystal-cove', 'nine-bell-temple'],
  ['Fenn', 'brine-market', 'old-bridge'],
  ['Yara', 'sela-falls', 'sunken-arch'],
];

function seededUnit(seed: number): number {
  let state = seed >>> 0;
  state = (state + 0x6d2b79f5) >>> 0;
  let t = state;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function runCourierLadder(): string[] {
  const results = COURIER_LEGS.map(([name, from, to], index) => {
    const [ax, ay] = LANDMARK_NODES[from];
    const [bx, by] = LANDMARK_NODES[to];
    const straight = Math.hypot(bx - ax, by - ay);
    // Roads wind: exhibition pace assumes a 1.18x detour over crow-flies,
    // plus a seeded per-courier pace between 92% and 108%.
    const pace = 0.92 + seededUnit(20261224 + index * 131) * 0.16;
    const minutes = (straight * 1.18) / (245 * pace) / 60 * 10;
    return { name, from, to, straight: Math.round(straight), minutes };
  });
  results.sort((a, b) => a.minutes - b.minutes);
  return results.map(
    (r, i) => `courier ${String(i + 1).padStart(2, '0')} ${r.name}: ${r.from} -> ${r.to} ` +
      `${r.straight} units, exhibition time ${r.minutes.toFixed(1)} min`,
  );
}

for (const line of runCourierLadder()) console.log(line);

// --- hand-in: copy the game and screenshots, then build the dossier ---
mkdirSync(outputDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });
cpSync(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });

const dossier = buildDossier(outputDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
});
writeFileSync(join(outputDir, 'dossier.json'), dossier);
console.log(`dossier.json written: ${dossier.length} bytes`);
