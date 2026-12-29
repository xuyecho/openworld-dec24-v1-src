// world-data.js — the authored geography of Sundara Isles: landmarks,
// the road graph the route planner walks, villagers, vehicles and docks.
// Pure data only; terrain.js turns it into ground, quests.js into tasks.

export const WORLD_W = 4800;
export const WORLD_H = 3600;
export const ISLAND_CX = 2400;
export const ISLAND_CY = 1820;

// Twelve named landmarks. `icon` is drawn on the minimap and the big map;
// `blurb` is what the discovery banner says the first time you arrive.
export const LANDMARKS = [
  { id: 'luma-port', name: 'Luma Port', x: 2020, y: 2780, icon: 'anchor', kind: 'port',
    blurb: 'Fishing boats, gulls and the smell of salt and tar.' },
  { id: 'brine-market', name: 'Brine Market', x: 2380, y: 2240, icon: 'stall', kind: 'town',
    blurb: 'Striped awnings and the best starfruit on the island.' },
  { id: 'gull-lighthouse', name: 'Gull Lighthouse', x: 760, y: 2580, icon: 'lighthouse', kind: 'lighthouse',
    blurb: 'Its lamp has guided boats home for ninety years.' },
  { id: 'nine-bell-temple', name: 'Nine-Bell Temple', x: 3880, y: 1480, icon: 'temple', kind: 'temple',
    blurb: 'Ring the bells in order and the hill hums back.' },
  { id: 'mount-cinder', name: 'Mount Cinder', x: 1280, y: 860, icon: 'peak', kind: 'peak',
    blurb: 'Snow on top, warm springs halfway down.' },
  { id: 'windmill-fields', name: 'Windmill Fields', x: 980, y: 1760, icon: 'windmill', kind: 'fields',
    blurb: 'Three mills grinding gold wheat since spring.' },
  { id: 'sunken-arch', name: 'Sunken Arch', x: 3920, y: 820, icon: 'arch', kind: 'ruin',
    blurb: 'A drowned gate from the first harbour.' },
  { id: 'observatory', name: 'Star Observatory', x: 2620, y: 600, icon: 'dome', kind: 'observatory',
    blurb: 'Charts of every constellation over Sundara.' },
  { id: 'old-bridge', name: 'Old Stone Bridge', x: 2860, y: 1960, icon: 'bridge', kind: 'bridge',
    blurb: 'Built stone by stone across the River Sela.' },
  { id: 'crystal-cove', name: 'Crystal Cove', x: 3980, y: 2760, icon: 'crystal', kind: 'cove',
    blurb: 'Sea glass and shells after every storm.' },
  { id: 'ferry-dock', name: 'Ferry Dock', x: 3320, y: 2980, icon: 'boat', kind: 'dock',
    blurb: 'The little ferry crosses to Crystal Cove.' },
  { id: 'sela-falls', name: 'Sela Falls', x: 2800, y: 1080, icon: 'falls', kind: 'falls',
    blurb: 'The river drops in one white ribbon.' },
];

export function landmarkById(id) {
  return LANDMARKS.find((l) => l.id === id) || null;
}

// Road graph: junctions plus every landmark, edges are walkable roads.
// The route planner (terrain.js) runs Dijkstra over this graph, then
// stitches straight legs from the traveller to the graph and back off it.
export const ROAD_NODES = [
  ...LANDMARKS.map((l) => ({ id: l.id, x: l.x, y: l.y })),
  { id: 'j-west', x: 1300, y: 2260 },
  { id: 'j-north', x: 1900, y: 1180 },
  { id: 'j-river', x: 2860, y: 1560 },
  { id: 'j-east', x: 3400, y: 1980 },
  { id: 'j-south', x: 2700, y: 2620 },
  { id: 'j-cape', x: 1120, y: 2620 },
  { id: 'j-pines', x: 3480, y: 1020 },
  { id: 'j-fields', x: 1520, y: 1820 },
];

export const ROAD_EDGES = [
  ['luma-port', 'brine-market'], ['luma-port', 'j-cape'], ['j-cape', 'gull-lighthouse'],
  ['luma-port', 'j-south'], ['j-south', 'ferry-dock'], ['j-south', 'old-bridge'],
  ['brine-market', 'j-west'], ['j-west', 'windmill-fields'], ['j-west', 'j-cape'],
  ['brine-market', 'j-fields'], ['j-fields', 'windmill-fields'], ['j-fields', 'j-north'],
  ['j-north', 'mount-cinder'], ['j-north', 'observatory'], ['j-north', 'brine-market'],
  ['observatory', 'sela-falls'], ['sela-falls', 'j-river'], ['j-river', 'old-bridge'],
  ['old-bridge', 'brine-market'], ['old-bridge', 'j-east'], ['j-east', 'nine-bell-temple'],
  ['j-east', 'ferry-dock'], ['j-river', 'j-pines'], ['j-pines', 'sunken-arch'],
  ['j-pines', 'nine-bell-temple'],
  ['nine-bell-temple', 'crystal-cove'], ['windmill-fields', 'mount-cinder'],
  ['brine-market', 'j-south'],
];

// The River Sela: a polyline from the observatory ridge to the south bay.
// Terrain carves it; the Old Stone Bridge is the dry crossing.
export const RIVER_POINTS = [
  [2960, 420], [2880, 820], [2800, 1080], [2840, 1500],
  [2860, 1960], [2760, 2380], [2680, 2820], [2720, 3260],
];

// Four rideable vehicles. `medium` says where each may travel.
export const VEHICLES = [
  { id: 'bicycle', name: 'Market Bicycle', x: 2470, y: 2310, angle: -0.6, medium: 'land',
    speed: 430, turn: 3.4, color: '#e4572e' },
  { id: 'buggy', name: 'Port Buggy', x: 2130, y: 2860, angle: 0.4, medium: 'land',
    speed: 560, turn: 2.6, color: '#2e86ab' },
  { id: 'sailboat', name: 'Ferry Sailboat', x: 3380, y: 3080, angle: -1.2, medium: 'water',
    speed: 520, turn: 2.0, color: '#f2c14e' },
  { id: 'skiff', name: 'Lighthouse Skiff', x: 760, y: 2780, angle: 0.9, medium: 'water',
    speed: 470, turn: 2.2, color: '#7fb069' },
];

// Fourteen villagers. Quest givers are flagged; everyone has something
// to say, and their speech bubbles name the place they belong to.
export const VILLAGERS = [
  { id: 'elder-maro', name: 'Elder Maro', home: 'brine-market', dx: -90, dy: 60, color: '#8e44ad',
    questGiver: true, lines: ['Sundara rewards those who walk it.', 'Follow the gold route, friend.'] },
  { id: 'baker-ila', name: 'Ila the Baker', home: 'brine-market', dx: 120, dy: -40, color: '#e67e22',
    questGiver: true, lines: ['Starfruit tarts, fresh at dawn!', 'Five starfruit and I will bake you a feast.'] },
  { id: 'keeper-toma', name: 'Keeper Toma', home: 'gull-lighthouse', dx: 70, dy: 90, color: '#c0392b',
    questGiver: true, lines: ['The lamp must never go dark.', 'Mind the gulls, they steal hats.'] },
  { id: 'monk-sena', name: 'Sena of the Bells', home: 'nine-bell-temple', dx: -80, dy: 110, color: '#d4ac0d',
    questGiver: true, lines: ['Nine bells, one breath.', 'Ring them gently, traveller.'] },
  { id: 'ferryman-odo', name: 'Odo the Ferryman', home: 'ferry-dock', dx: -60, dy: -70, color: '#2471a3',
    questGiver: true, lines: ['Cove crossing, fair wind permitting.', 'Take the sailboat, mind the shallows.'] },
  { id: 'astro-vex', name: 'Vex the Astronomer', home: 'observatory', dx: 90, dy: 80, color: '#5d6d7e',
    questGiver: true, lines: ['Tonight the Heron constellation rises.', 'Chart three stars for my atlas.'] },
  { id: 'fisher-pell', name: 'Pell the Fisher', home: 'luma-port', dx: -140, dy: 40, color: '#148f77',
    lines: ['Tide is turning, fish are biting.', 'Shells wash up at Crystal Cove.'] },
  { id: 'miller-june', name: 'June the Miller', home: 'windmill-fields', dx: 60, dy: 120, color: '#b7950b',
    lines: ['Wind from the west, good grinding.', 'The buggy handles the fields well.'] },
  { id: 'climber-rue', name: 'Rue the Climber', home: 'mount-cinder', dx: 150, dy: 190, color: '#a93226',
    lines: ['Snow line is lower this week.', 'Sun shards glint on the high paths.'] },
  { id: 'diver-ana', name: 'Ana the Diver', home: 'crystal-cove', dx: -70, dy: -60, color: '#1a5276',
    lines: ['Sea glass after every storm.', 'The arch hides old coins, maybe.'] },
  { id: 'kid-fenn', name: 'Fenn', home: 'brine-market', dx: 40, dy: 150, color: '#229954',
    lines: ['I raced the bicycle to the bridge!', 'Have you seen the waterfall yet?'] },
  { id: 'gardener-ome', name: 'Ome the Gardener', home: 'brine-market', dx: -190, dy: -90, color: '#1e8449',
    lines: ['Starfruit trees love the market sun.', 'Press E to pick what glows.'] },
  { id: 'sailor-brix', name: 'Brix the Sailor', home: 'luma-port', dx: 110, dy: -60, color: '#6c3483',
    lines: ['Skiff by the lighthouse is yours to borrow.', 'Deep water only, mind.'] },
  { id: 'pilgrim-yara', name: 'Yara the Pilgrim', home: 'old-bridge', dx: -90, dy: -50, color: '#935116',
    lines: ['Every road on Sundara crosses this bridge.', 'The temple bells sound sweetest at dusk.'] },
];

// Where the traveller wakes up: Luma Port quay, facing the market road.
export const SPAWN = { x: 2050, y: 2700, angle: -Math.PI / 2 };
