// terrain.js — turns the authored geography into ground you can walk on:
// island shape, biomes, the River Sela, road distance, deterministic
// scatter (trees, houses, shards), collision solids and route planning.

import { WORLD_SEED, makeRng, fractalNoise, clamp, distance } from './rng.js';
import { WORLD_W, WORLD_H, ISLAND_CX, ISLAND_CY, LANDMARKS, ROAD_NODES, ROAD_EDGES, RIVER_POINTS, landmarkById } from './world-data.js';

// --- island shape -------------------------------------------------------
// Elliptical falloff warped by fractal noise gives Sundara its coastline.
export function islandField(x, y) {
  const dx = (x - ISLAND_CX) / 2180;
  const dy = (y - ISLAND_CY) / 1520;
  const base = Math.sqrt(dx * dx + dy * dy);
  const warp = (fractalNoise(x, y, 900, WORLD_SEED) - 0.5) * 0.42;
  return base + warp;
}

export function elevationAt(x, y) {
  const cinder = Math.exp(-(distance(x, y, 1280, 860) ** 2) / (2 * 520 * 520));
  const ridge = Math.exp(-(distance(x, y, 2620, 560) ** 2) / (2 * 640 * 640)) * 0.62;
  const templeHill = Math.exp(-(distance(x, y, 3880, 1480) ** 2) / (2 * 560 * 560)) * 0.55;
  const rolling = fractalNoise(x, y, 700, WORLD_SEED + 55) * 0.22;
  return cinder + ridge + templeHill + rolling;
}

function segmentDistance(px, py, ax, ay, bx, by) {
  const abx = bx - ax;
  const aby = by - ay;
  const t = clamp(((px - ax) * abx + (py - ay) * aby) / (abx * abx + aby * aby || 1), 0, 1);
  return distance(px, py, ax + abx * t, ay + aby * t);
}

export function riverDistance(x, y) {
  let best = Infinity;
  for (let i = 0; i < RIVER_POINTS.length - 1; i++) {
    const [ax, ay] = RIVER_POINTS[i];
    const [bx, by] = RIVER_POINTS[i + 1];
    best = Math.min(best, segmentDistance(x, y, ax, ay, bx, by));
  }
  return best;
}

const NODE_BY_ID = new Map(ROAD_NODES.map((n) => [n.id, n]));
export const ROAD_SEGMENTS = ROAD_EDGES.map(([a, b]) => {
  const na = NODE_BY_ID.get(a);
  const nb = NODE_BY_ID.get(b);
  return { a: na, b: nb, length: distance(na.x, na.y, nb.x, nb.y) };
});

export function roadDistance(x, y) {
  let best = Infinity;
  for (const s of ROAD_SEGMENTS) {
    best = Math.min(best, segmentDistance(x, y, s.a.x, s.a.y, s.b.x, s.b.y));
  }
  return best;
}

// --- biomes -------------------------------------------------------------
// One string per point; rendering, movement and the minimap all read it,
// so the map always matches the world under your feet.
export function biomeAt(x, y) {
  const field = islandField(x, y);
  const bridge = landmarkById('old-bridge');
  const onBridge = distance(x, y, bridge.x, bridge.y) < 120;
  if (!onBridge && riverDistance(x, y) < 58 && field < 1.05) return 'river';
  if (field >= 1.09) return 'deep-sea';
  if (field >= 1.0) return 'shallows';
  const elev = elevationAt(x, y);
  if (elev > 0.92) return 'snow';
  if (elev > 0.68) return 'rock';
  if (field >= 0.945) return 'beach';
  // Town, fields, temple and cove grounds fade out on a noise-warped
  // edge so the map shows organic clearings, not stamped discs.
  const edgeWarp = 0.8 + fractalNoise(x, y, 300, WORLD_SEED + 4242) * 0.42;
  const market = landmarkById('brine-market');
  const port = landmarkById('luma-port');
  if (distance(x, y, market.x, market.y) < 330 * edgeWarp || distance(x, y, port.x, port.y) < 300 * edgeWarp) return 'town';
  const fields = landmarkById('windmill-fields');
  if (distance(x, y, fields.x, fields.y) < 430 * edgeWarp) return 'fields';
  const temple = landmarkById('nine-bell-temple');
  if (distance(x, y, temple.x, temple.y) < 300 * edgeWarp) return 'temple-ground';
  const cove = landmarkById('crystal-cove');
  if (distance(x, y, cove.x, cove.y) < 300 * edgeWarp) return 'cove-sand';
  const forestNoise = fractalNoise(x, y, 620, WORLD_SEED + 909);
  const northEast = x > 2900 && y < 1500;
  if (forestNoise > 0.56 || (northEast && forestNoise > 0.46)) return 'forest';
  if (elev > 0.42) return 'hills';
  return 'grass';
}

export function isWaterBiome(biome) {
  return biome === 'deep-sea' || biome === 'shallows' || biome === 'river';
}

export function isDeepWater(x, y) {
  const biome = biomeAt(x, y);
  return biome === 'deep-sea' || biome === 'river';
}

// --- deterministic scatter ---------------------------------------------
// buildWorld runs once at load (and in the node self-test). Everything
// placed here is seeded, so screenshots and tests see the same island.
export function buildWorld() {
  const rng = makeRng(WORLD_SEED);
  const decor = [];
  const solids = [];
  const pickups = [];

  const clearOfRoads = (x, y, gap) => roadDistance(x, y) > gap;
  const clearOfLandmarks = (x, y, gap) => LANDMARKS.every((l) => distance(x, y, l.x, l.y) > gap);

  // Trees: pines in the north-east forest, palms on beaches, round
  // canopies elsewhere. Big trees are solid; saplings are not.
  let trees = 0;
  for (let i = 0; i < 5200 && trees < 980; i++) {
    const x = 200 + rng() * (WORLD_W - 400);
    const y = 200 + rng() * (WORLD_H - 400);
    const biome = biomeAt(x, y);
    if (!['forest', 'grass', 'hills', 'beach', 'fields'].includes(biome)) continue;
    if (biome === 'fields' && rng() < 0.8) continue;
    if (!clearOfRoads(x, y, 46) || !clearOfLandmarks(x, y, 120)) continue;
    const kind = biome === 'beach' ? 'palm' : (x > 2700 && y < 1600) || biome === 'hills' ? 'pine' : 'oak';
    const size = 0.75 + rng() * 0.7;
    decor.push({ kind, x, y, size, tone: rng() });
    if (size > 0.95) solids.push({ x, y, r: 13 * size, kind: 'tree' });
    trees++;
  }

  // Rocks, flowers and grass tufts dress the open ground.
  for (let i = 0; i < 2600; i++) {
    const x = 160 + rng() * (WORLD_W - 320);
    const y = 160 + rng() * (WORLD_H - 320);
    const biome = biomeAt(x, y);
    if (isWaterBiome(biome)) continue;
    if (biome === 'rock' || biome === 'snow' || biome === 'hills') {
      if (rng() < 0.55) decor.push({ kind: 'rock', x, y, size: 0.6 + rng(), tone: rng() });
    } else if (biome === 'grass' || biome === 'forest') {
      decor.push({ kind: rng() < 0.4 ? 'flowers' : 'tuft', x, y, size: 0.7 + rng() * 0.8, tone: rng() });
    } else if (biome === 'fields') {
      decor.push({ kind: 'wheat', x, y, size: 0.8 + rng() * 0.6, tone: rng() });
    }
  }

  // Town houses ring the market and the port, roofs in warm colours.
  const roofColors = ['#c0392b', '#d35400', '#b03a2e', '#ca6f1e', '#922b21', '#a93226'];
  const addHouses = (center, count, radius) => {
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + rng() * 0.35;
      const r = radius + rng() * 130;
      const x = center.x + Math.cos(angle) * r;
      const y = center.y + Math.sin(angle) * r * 0.82;
      if (isWaterBiome(biomeAt(x, y)) || !clearOfRoads(x, y, 70)) continue;
      const w = 92 + rng() * 46;
      const h = 78 + rng() * 36;
      decor.push({ kind: 'house', x, y, w, h, roof: roofColors[(rng() * roofColors.length) | 0], tone: rng() });
      solids.push({ x, y, r: Math.max(w, h) * 0.42, kind: 'house' });
    }
  };
  addHouses(landmarkById('brine-market'), 15, 250);
  addHouses(landmarkById('luma-port'), 11, 230);

  // Market stalls with striped awnings around the square.
  const market = landmarkById('brine-market');
  for (let i = 0; i < 9; i++) {
    const angle = (i / 9) * Math.PI * 2 + 0.2;
    const x = market.x + Math.cos(angle) * 150;
    const y = market.y + Math.sin(angle) * 118;
    decor.push({ kind: 'stall', x, y, size: 1, tone: rng() });
    solids.push({ x, y, r: 34, kind: 'stall' });
  }

  // Lamps at every road junction and landmark gate; they glow at dusk.
  for (const node of ROAD_NODES) {
    decor.push({ kind: 'lamp', x: node.x + 42, y: node.y + 30, size: 1, tone: 0 });
  }

  // Starfruit trees: quest fruit glows gold and can be picked with E.
  const fruitSpots = [[2240, 2080], [2540, 2100], [2180, 2420], [1120, 1620], [860, 1900],
    [1560, 1960], [3300, 2140], [3660, 1660], [1900, 1500]];
  fruitSpots.forEach(([x, y], i) => {
    decor.push({ kind: 'starfruit-tree', x, y, size: 1.15, tone: i / fruitSpots.length });
    solids.push({ x, y, r: 15, kind: 'tree' });
    pickups.push({ id: 'fruit-' + i, kind: 'starfruit', x: x + 26, y: y + 20, taken: false });
  });

  // Forty sun shards scattered over land, twelve shells on the beaches.
  let shards = 0;
  for (let i = 0; i < 4000 && shards < 40; i++) {
    const x = 240 + rng() * (WORLD_W - 480);
    const y = 240 + rng() * (WORLD_H - 480);
    const biome = biomeAt(x, y);
    if (isWaterBiome(biome) || biome === 'town') continue;
    pickups.push({ id: 'shard-' + shards, kind: 'shard', x, y, taken: false });
    shards++;
  }
  let shells = 0;
  for (let i = 0; i < 6000 && shells < 12; i++) {
    const x = 200 + rng() * (WORLD_W - 400);
    const y = 200 + rng() * (WORLD_H - 400);
    if (biomeAt(x, y) !== 'beach' && biomeAt(x, y) !== 'cove-sand') continue;
    pickups.push({ id: 'shell-' + shells, kind: 'shell', x, y, taken: false });
    shells++;
  }

  // Crystals glitter in the cove; crates and barrels dress the port.
  const cove = landmarkById('crystal-cove');
  for (let i = 0; i < 11; i++) {
    decor.push({ kind: 'crystal', x: cove.x + (rng() - 0.5) * 420, y: cove.y + (rng() - 0.5) * 320, size: 0.7 + rng(), tone: rng() });
  }
  const port = landmarkById('luma-port');
  for (let i = 0; i < 14; i++) {
    decor.push({ kind: rng() < 0.5 ? 'crate' : 'barrel', x: port.x + (rng() - 0.5) * 520, y: port.y + 90 + rng() * 190, size: 0.8 + rng() * 0.5, tone: rng() });
  }

  decor.sort((a, b) => a.y - b.y);
  return { decor, solids, pickups };
}

// --- route planning ------------------------------------------------------
// Dijkstra over the road graph. The returned polyline starts at the
// traveller, joins the nearest junction, follows roads, then leaves
// the graph for the target — the gold route drawn in world and on maps.
const ADJACENCY = new Map(ROAD_NODES.map((n) => [n.id, []]));
for (const s of ROAD_SEGMENTS) {
  ADJACENCY.get(s.a.id).push({ to: s.b.id, length: s.length });
  ADJACENCY.get(s.b.id).push({ to: s.a.id, length: s.length });
}

export function nearestRoadNode(x, y) {
  let best = null;
  let bestDist = Infinity;
  for (const n of ROAD_NODES) {
    const d = distance(x, y, n.x, n.y);
    if (d < bestDist) { bestDist = d; best = n; }
  }
  return best;
}

export function planRoute(fromX, fromY, toX, toY) {
  if (distance(fromX, fromY, toX, toY) < 300) {
    return { points: [{ x: fromX, y: fromY }, { x: toX, y: toY }], length: distance(fromX, fromY, toX, toY) };
  }
  const start = nearestRoadNode(fromX, fromY);
  const goal = nearestRoadNode(toX, toY);
  const dist = new Map([[start.id, 0]]);
  const prev = new Map();
  const open = new Set([start.id]);
  while (open.size) {
    let current = null;
    let currentDist = Infinity;
    for (const id of open) {
      if (dist.get(id) < currentDist) { currentDist = dist.get(id); current = id; }
    }
    open.delete(current);
    if (current === goal.id) break;
    for (const edge of ADJACENCY.get(current)) {
      const next = currentDist + edge.length;
      if (next < (dist.get(edge.to) ?? Infinity)) {
        dist.set(edge.to, next);
        prev.set(edge.to, current);
        open.add(edge.to);
      }
    }
  }
  const chain = [];
  let cursor = goal.id;
  while (cursor) {
    chain.unshift(NODE_BY_ID.get(cursor));
    if (cursor === start.id) break;
    cursor = prev.get(cursor);
  }
  const points = [{ x: fromX, y: fromY }, ...chain.map((n) => ({ x: n.x, y: n.y })), { x: toX, y: toY }];
  let length = 0;
  for (let i = 1; i < points.length; i++) length += distance(points[i - 1].x, points[i - 1].y, points[i].x, points[i].y);
  return { points, length };
}
