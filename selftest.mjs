// selftest.mjs — node checks for Sundara Isles' pure modules.
// Run: node selftest.mjs   (exits non-zero on the first failure)

import { LANDMARKS, VILLAGERS, VEHICLES, ROAD_NODES, ROAD_EDGES } from './game/src/world-data.js';
import { buildWorld, biomeAt, isWaterBiome, planRoute, nearestRoadNode } from './game/src/terrain.js';
import { QUESTS, createQuestState, currentStage, questTarget, objectiveText, applyQuestEvent } from './game/src/quests.js';
import { makeRng, fractalNoise, distance } from './game/src/rng.js';

let passed = 0;
function check(name, condition, detail) {
  if (!condition) {
    console.error('FAIL', name, detail || '');
    process.exit(1);
  }
  passed++;
  console.log('PASS', name, detail || '');
}

// World shape and authored content counts.
check('12 landmarks', LANDMARKS.length === 12);
check('14 villagers', VILLAGERS.length === 14);
check('4 vehicles, 2 land + 2 water',
  VEHICLES.length === 4 && VEHICLES.filter((v) => v.medium === 'land').length === 2);
check('road graph connected size', ROAD_NODES.length === 20 && ROAD_EDGES.length >= 28);
check('8 quests in chain', QUESTS.length === 8);

// Determinism: same seed, same island scatter.
const worldA = buildWorld();
const worldB = buildWorld();
check('buildWorld deterministic',
  worldA.decor.length === worldB.decor.length &&
  worldA.pickups.length === worldB.pickups.length &&
  worldA.decor[10].x === worldB.decor[10].x,
  worldA.decor.length + ' decor items');
const rngA = makeRng(42);
const rngB = makeRng(42);
check('rng deterministic', rngA() === rngB() && rngA() === rngB());
check('noise in range', fractalNoise(1000, 1000, 600, 7) >= 0 && fractalNoise(1000, 1000, 600, 7) <= 1);

// Pickups: 40 shards, 12 shells, 9 starfruit, all on sensible ground.
const shards = worldA.pickups.filter((p) => p.kind === 'shard');
const shells = worldA.pickups.filter((p) => p.kind === 'shell');
const fruit = worldA.pickups.filter((p) => p.kind === 'starfruit');
check('40 sun shards', shards.length === 40);
check('12 shells', shells.length === 12, 'got ' + shells.length);
check('9 starfruit', fruit.length === 9);
check('shards on land', shards.every((p) => !isWaterBiome(biomeAt(p.x, p.y))));
check('shells on sand', shells.every((p) => ['beach', 'cove-sand'].includes(biomeAt(p.x, p.y))));

// Biomes at known places.
check('port is town', biomeAt(2020, 2780) === 'town');
check('market is town', biomeAt(2380, 2240) === 'town');
check('open sea is deep', biomeAt(120, 120) === 'deep-sea');
check('river is water', biomeAt(2840, 1500) === 'river');
check('bridge is dry', !isWaterBiome(biomeAt(2860, 1960)));
check('cinder summit snowy or rocky', ['snow', 'rock'].includes(biomeAt(1280, 860)));

// Route planning: port to temple crosses the bridge, sane length.
const route = planRoute(2020, 2780, 3880, 1480);
check('route port->temple exists', route.points.length >= 4, route.points.length + ' points');
check('route length sane', route.length > 2200 && route.length < 4200, Math.round(route.length) + ' units');
const shortRoute = planRoute(2380, 2240, 2470, 2310);
check('short route is direct', shortRoute.points.length === 2);
check('nearest node at market', nearestRoadNode(2400, 2260).id === 'brine-market');
// Every landmark reachable from spawn by road.
for (const l of LANDMARKS) {
  const r = planRoute(2050, 2700, l.x, l.y);
  if (!(r.length > 0 && r.points.length >= 2)) check('route to ' + l.id, false);
}
check('all 12 landmarks routable from spawn', true);

// Quest chain: play the whole story with synthetic events.
const state = createQuestState();
check('starts at welcome quest', currentStage(state).kind === 'talk');
check('first target is Elder Maro area', questTarget(state).name === 'Elder Maro');
check('objective text present', objectiveText(state).length > 10);
applyQuestEvent(state, { type: 'talk', npc: 'elder-maro' });
check('welcome done, starfruit next', state.questIndex === 1 && state.coins === 20);
for (let i = 0; i < 5; i++) applyQuestEvent(state, { type: 'pickup', item: 'starfruit' });
check('5 starfruit advances stage', state.stageIndex === 1);
applyQuestEvent(state, { type: 'talk', npc: 'baker-ila' });
applyQuestEvent(state, { type: 'talk', npc: 'keeper-toma' });
applyQuestEvent(state, { type: 'interact', target: 'lighthouse-lamp' });
check('lighthouse quest done', state.questIndex === 3);
applyQuestEvent(state, { type: 'talk', npc: 'monk-sena' });
applyQuestEvent(state, { type: 'interact', target: 'bell-1' });
applyQuestEvent(state, { type: 'interact', target: 'bell-1' }); // duplicate must not count
check('duplicate bell ignored', state.progress === 1);
applyQuestEvent(state, { type: 'interact', target: 'bell-2' });
applyQuestEvent(state, { type: 'interact', target: 'bell-3' });
check('bells done, ferry next', state.questIndex === 4);
applyQuestEvent(state, { type: 'talk', npc: 'ferryman-odo' });
applyQuestEvent(state, { type: 'board', vehicle: 'sailboat' });
applyQuestEvent(state, { type: 'arrive', landmark: 'crystal-cove' });
applyQuestEvent(state, { type: 'talk', npc: 'astro-vex' });
for (let i = 0; i < 3; i++) applyQuestEvent(state, { type: 'interact', target: 'telescope' });
applyQuestEvent(state, { type: 'arrive', landmark: 'luma-port' });
applyQuestEvent(state, { type: 'interact', target: 'festival-drum' });
check('festival lit', state.festivalLit === true);
check('free roam is final quest', state.questIndex === 7);
check('coins earned along the way', state.coins === 20 + 35 + 50 + 60 + 60 + 75 + 100, state.coins + ' coins');
check('7 story quests completed', state.completed.length === 7);

// Movement sanity: walking the route legs at foot speed is finite.
const walkSeconds = route.length / 245;
check('port->temple walk under 20s of road time', walkSeconds < 20, walkSeconds.toFixed(1) + 's');
check('distance helper', Math.abs(distance(0, 0, 3, 4) - 5) < 1e-9);

console.log('\nALL ' + passed + ' CHECKS PASS');
