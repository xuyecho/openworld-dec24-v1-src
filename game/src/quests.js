// quests.js — the eight-task story chain that pulls the traveller across
// the whole island: market, lighthouse, temple, ferry, observatory and
// home again for the festival. Pure state machine, no DOM, fully tested.

import { landmarkById, VILLAGERS } from './world-data.js';

function villagerSpot(id) {
  const v = VILLAGERS.find((n) => n.id === id);
  const home = landmarkById(v.home);
  return { x: home.x + v.dx, y: home.y + v.dy, name: v.name };
}

function landmarkSpot(id) {
  const l = landmarkById(id);
  return { x: l.x, y: l.y, name: l.name };
}

// Fixed interactables the renderer draws and the player uses with E.
export const INTERACTABLES = [
  { id: 'lighthouse-lamp', label: 'Light the great lamp', ...landmarkSpot('gull-lighthouse') },
  { id: 'bell-1', label: 'Ring the west bell', x: 3790, y: 1400, name: 'West Bell' },
  { id: 'bell-2', label: 'Ring the high bell', x: 3880, y: 1340, name: 'High Bell' },
  { id: 'bell-3', label: 'Ring the east bell', x: 3970, y: 1400, name: 'East Bell' },
  { id: 'telescope', label: 'Chart a constellation', x: 2660, y: 560, name: 'Great Telescope' },
  { id: 'festival-drum', label: 'Beat the festival drum', x: 1870, y: 2710, name: 'Festival Drum' },
];

// Each quest is a list of stages. Stage kinds: talk, collect, arrive,
// interact (counted), board. The HUD always shows the current stage.
export const QUESTS = [
  {
    id: 'meet-elder', title: 'A Warm Welcome', reward: 20,
    stages: [
      { kind: 'talk', npc: 'elder-maro', text: 'Walk the gold route to Brine Market and meet Elder Maro' },
    ],
  },
  {
    id: 'starfruit', title: 'Five Golden Starfruit', reward: 35,
    stages: [
      { kind: 'collect', item: 'starfruit', count: 5, text: 'Pick 5 glowing starfruit from orchard trees (E)', spot: { x: 2240, y: 2080, name: 'Starfruit Orchard' } },
      { kind: 'talk', npc: 'baker-ila', text: 'Carry the starfruit to Ila the Baker' },
    ],
  },
  {
    id: 'lighthouse', title: 'Keep the Lamp Lit', reward: 50,
    stages: [
      { kind: 'talk', npc: 'keeper-toma', text: 'Ride or walk west to Gull Lighthouse and find Keeper Toma' },
      { kind: 'interact', target: 'lighthouse-lamp', count: 1, text: 'Climb up and light the great lamp (E)' },
    ],
  },
  {
    id: 'nine-bells', title: 'The Nine Bells', reward: 60,
    stages: [
      { kind: 'talk', npc: 'monk-sena', text: 'Cross the Old Stone Bridge to the Nine-Bell Temple' },
      { kind: 'interact', target: 'bell', count: 3, text: 'Ring the 3 temple bells (E at each bell)' },
    ],
  },
  {
    id: 'ferry-crossing', title: 'The Ferry Crossing', reward: 60,
    stages: [
      { kind: 'talk', npc: 'ferryman-odo', text: 'Meet Odo at the Ferry Dock' },
      { kind: 'board', vehicle: 'sailboat', text: 'Board the Ferry Sailboat (E)' },
      { kind: 'arrive', landmark: 'crystal-cove', text: 'Sail east across the bay to Crystal Cove' },
    ],
  },
  {
    id: 'star-chart', title: 'Chart the Heron', reward: 75,
    stages: [
      { kind: 'talk', npc: 'astro-vex', text: 'Climb north to the Star Observatory' },
      { kind: 'interact', target: 'telescope', count: 3, text: 'Chart 3 constellations at the telescope (E)' },
    ],
  },
  {
    id: 'home-festival', title: 'Festival of Lanterns', reward: 100,
    stages: [
      { kind: 'arrive', landmark: 'luma-port', text: 'Return home to Luma Port for the festival' },
      { kind: 'interact', target: 'festival-drum', count: 1, text: 'Beat the festival drum and light the sky (E)' },
    ],
  },
  {
    id: 'free-roam', title: 'Wanderer of Sundara', reward: 0,
    stages: [
      { kind: 'collect', item: 'shard', count: 40, text: 'Free roam: gather all 40 sun shards across the island', spot: { x: 2400, y: 1800, name: 'Sundara Isles' } },
    ],
  },
];

export function createQuestState() {
  return {
    questIndex: 0,
    stageIndex: 0,
    progress: 0,
    coins: 0,
    completed: [],
    rungBells: [],
    charts: 0,
    festivalLit: false,
  };
}

export function currentQuest(state) {
  return QUESTS[Math.min(state.questIndex, QUESTS.length - 1)];
}

export function currentStage(state) {
  const quest = currentQuest(state);
  return quest.stages[Math.min(state.stageIndex, quest.stages.length - 1)];
}

// Where the gold route should lead right now, with a readable label.
export function questTarget(state) {
  const stage = currentStage(state);
  if (stage.kind === 'talk') return villagerSpot(stage.npc);
  if (stage.kind === 'arrive') return landmarkSpot(stage.landmark);
  if (stage.kind === 'collect') return stage.spot;
  if (stage.kind === 'board') return landmarkSpot('ferry-dock');
  if (stage.kind === 'interact') {
    if (stage.target === 'bell') {
      const next = INTERACTABLES.find((i) => i.id.startsWith('bell-') && !state.rungBells.includes(i.id));
      return next || landmarkSpot('nine-bell-temple');
    }
    const spot = INTERACTABLES.find((i) => i.id === stage.target);
    return spot || landmarkSpot('brine-market');
  }
  return landmarkSpot('brine-market');
}

export function objectiveText(state) {
  const stage = currentStage(state);
  if (stage.count && stage.count > 1) {
    return stage.text + '  (' + state.progress + '/' + stage.count + ')';
  }
  return stage.text;
}

// Feed one gameplay event in; returns what changed so the HUD can react.
// Events: {type:'talk',npc} {type:'pickup',item} {type:'arrive',landmark}
//         {type:'interact',target} {type:'board',vehicle}
export function applyQuestEvent(state, event) {
  const stage = currentStage(state);
  const result = { advanced: false, questDone: false, reward: 0, message: '' };
  let matched = false;

  if (stage.kind === 'talk' && event.type === 'talk' && event.npc === stage.npc) matched = true;
  if (stage.kind === 'collect' && event.type === 'pickup' && event.item === stage.item) {
    state.progress++;
    matched = state.progress >= stage.count;
    result.message = 'Picked ' + stage.item + ' ' + state.progress + '/' + stage.count;
  }
  if (stage.kind === 'arrive' && event.type === 'arrive' && event.landmark === stage.landmark) matched = true;
  if (stage.kind === 'board' && event.type === 'board' && event.vehicle === stage.vehicle) matched = true;
  if (stage.kind === 'interact' && event.type === 'interact') {
    if (stage.target === 'bell' && event.target.startsWith('bell-') && !state.rungBells.includes(event.target)) {
      state.rungBells.push(event.target);
      state.progress = state.rungBells.length;
      matched = state.progress >= stage.count;
      result.message = 'Bell rung ' + state.progress + '/' + stage.count;
    } else if (stage.target === event.target) {
      state.progress++;
      if (stage.target === 'telescope') state.charts = state.progress;
      if (stage.target === 'festival-drum') state.festivalLit = true;
      matched = state.progress >= stage.count;
      result.message = 'Done ' + state.progress + '/' + stage.count;
    }
  }

  if (!matched) return result;
  result.advanced = true;
  state.progress = 0;
  state.stageIndex++;
  const quest = currentQuest(state);
  if (state.stageIndex >= quest.stages.length) {
    state.stageIndex = 0;
    state.completed.push(quest.id);
    state.coins += quest.reward;
    result.questDone = true;
    result.reward = quest.reward;
    result.message = 'Task complete: ' + quest.title + (quest.reward ? '  +' + quest.reward + ' coins' : '');
    if (state.questIndex < QUESTS.length - 1) state.questIndex++;
  }
  return result;
}
