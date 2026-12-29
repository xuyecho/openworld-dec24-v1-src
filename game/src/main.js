// main.js — Sundara Isles game loop and state: movement on foot and by
// vehicle, villagers, quest wiring, discovery, day/night, weather,
// particles, camera, click-to-waypoint and the staged screenshot modes.

import { WORLD_W, WORLD_H, LANDMARKS, VEHICLES, VILLAGERS, SPAWN, landmarkById } from './world-data.js';
import { buildWorld, biomeAt, isWaterBiome, planRoute } from './terrain.js';
import { createQuestState, currentQuest, currentStage, questTarget, objectiveText, applyQuestEvent, INTERACTABLES } from './quests.js';
import { buildTerrainCanvas, drawGround, drawRoadsAndRoute, drawRouteLine, drawLandmark, drawDecorItem } from './render-world.js';
import { drawPerson, drawVillager, drawVehicle, drawPickup, drawParticles } from './render-actors.js';
import { drawTaskCard, drawCompass, drawMinimap, drawStatusBars, drawControlsHint, drawPrompt,
  drawToast, drawDiscoveryBanner, drawBigMap, drawInventory, drawMenu, drawPause, drawLandmarkLabel } from './hud.js';
import { createInput } from './input.js';
import { startAudio, toggleMute, playPickup, playQuestFanfare, playBell, playSplash, playStep } from './audio.js';
import { clamp, distance, angleDelta, makeRng } from './rng.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = createInput(canvas);
const world = buildWorld();
const rng = makeRng(987654);

const game = {
  mode: 'menu', // menu | play | map | bag | help | pause
  time: 0,
  timeOfDay: 0.36,
  weather: 'clear',
  weatherTimer: 50,
  player: {
    x: SPAWN.x, y: SPAWN.y, angle: SPAWN.angle, color: '#e4572e', hair: '#3b2f2f',
    walkPhase: 0, moving: false, isPlayer: true, health: 100, stamina: 100, speedNow: 0,
  },
  vehicle: null,
  vehicles: VEHICLES.map((v) => ({ ...v, speedNow: 0 })),
  villagers: VILLAGERS.map((v) => {
    const home = landmarkById(v.home);
    return {
      ...v, x: home.x + v.dx, y: home.y + v.dy, homeX: home.x + v.dx, homeY: home.y + v.dy,
      angle: rng() * Math.PI * 2, walkPhase: rng() * 6, moving: false,
      targetX: home.x + v.dx, targetY: home.y + v.dy, pause: rng() * 3, line: v.lines[0], lineTimer: 4 + rng() * 4,
    };
  }),
  questState: createQuestState(),
  discovered: new Set(['luma-port']),
  shards: 0,
  shells: 0,
  fruit: 0,
  waypoint: null,
  route: null,
  routeLength: 0,
  routeTimer: 0,
  target: { x: 2380, y: 2240, name: 'Brine Market' },
  objective: '',
  questTitle: '',
  prompt: '',
  toast: null,
  banner: null,
  particles: [],
  camera: { x: SPAWN.x, y: SPAWN.y, zoom: 0.78 },
  terrainCanvas: null,
  clockLabel: '',
  weatherLabel: 'Clear skies',
  bigMapRect: null,
  stepTimer: 0,
  fireworksTimer: 0,
};
game.terrainCanvas = buildTerrainCanvas();

function refreshQuestHud() {
  game.questTitle = currentQuest(game.questState).title;
  game.objective = objectiveText(game.questState);
  game.target = questTarget(game.questState);
}
refreshQuestHud();

function toast(text, seconds) {
  game.toast = { text, until: game.time + (seconds || 3.2) };
}

function burst(x, y, color, count, speed) {
  for (let i = 0; i < count; i++) {
    const a = rng() * Math.PI * 2;
    const v = (0.3 + rng() * 0.7) * (speed || 160);
    game.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60,
      life: 0.7 + rng() * 0.7, maxLife: 1.4, size: 3 + rng() * 4, color,
    });
  }
}

function handleQuestEvent(event) {
  const before = game.questState.questIndex;
  const result = applyQuestEvent(game.questState, event);
  if (result.questDone) {
    playQuestFanfare();
    toast('✔ ' + result.message, 4.2);
    burst(game.player.x, game.player.y - 60, '#ffd60a', 42, 240);
    if (game.questState.festivalLit && before === 6) {
      toast('🎆 The Festival of Lanterns lights the sky!', 5);
    }
  } else if (result.advanced) {
    playPickup();
    toast('◆ New objective — follow the gold route', 3);
  } else if (result.message) {
    toast(result.message, 2.2);
  }
  refreshQuestHud();
  game.routeTimer = 0;
  return result;
}

// --- movement -------------------------------------------------------------
function blockedAt(x, y, medium) {
  if (x < 60 || y < 60 || x > WORLD_W - 60 || y > WORLD_H - 60) return true;
  const biome = biomeAt(x, y);
  if (medium === 'water') return !isWaterBiome(biome);
  if (medium === 'land') return isWaterBiome(biome) || biome === 'snow';
  // On foot: shallows can be waded, deep water and the river cannot.
  if (biome === 'deep-sea' || biome === 'river') return true;
  return false;
}

function collideSolids(entity, radius) {
  for (const s of world.solids) {
    const d = distance(entity.x, entity.y, s.x, s.y);
    const min = radius + s.r;
    if (d > 0.01 && d < min) {
      entity.x = s.x + ((entity.x - s.x) / d) * min;
      entity.y = s.y + ((entity.y - s.y) / d) * min;
    }
  }
}

function movePlayer(dt) {
  const axis = input.axis();
  const p = game.player;
  if (game.vehicle) {
    const v = game.vehicle;
    const targetSpeed = Math.hypot(axis.x, axis.y) * v.speed;
    v.speedNow += (targetSpeed - v.speedNow) * Math.min(1, dt * 2.6);
    if (axis.x || axis.y) {
      const want = Math.atan2(axis.y, axis.x);
      v.angle += clamp(angleDelta(v.angle, want), -v.turn * dt, v.turn * dt);
    }
    const nx = v.x + Math.cos(v.angle) * v.speedNow * dt;
    const ny = v.y + Math.sin(v.angle) * v.speedNow * dt;
    if (!blockedAt(nx, ny, v.medium)) {
      v.x = nx;
      v.y = ny;
    } else {
      v.speedNow *= 0.35;
      if (v.medium === 'water') playSplash();
    }
    if (v.medium === 'land') collideSolids(v, 30);
    p.x = v.x;
    p.y = v.y;
    p.angle = v.angle;
    p.moving = Math.abs(v.speedNow) > 20;
    p.speedNow = v.speedNow;
    if (v.medium === 'water' && Math.abs(v.speedNow) > 120 && rng() < 0.5) {
      game.particles.push({
        x: v.x - Math.cos(v.angle) * 70, y: v.y - Math.sin(v.angle) * 70 + 16,
        vx: -Math.cos(v.angle) * 40, vy: 12, life: 0.9, maxLife: 0.9, size: 5, color: 'rgba(255,255,255,0.8)',
      });
    }
    return;
  }
  const biome = biomeAt(p.x, p.y);
  const wading = biome === 'shallows';
  const wantRun = input.running() && p.stamina > 2 && !wading;
  const speed = wading ? 135 : wantRun ? 395 : 245;
  p.moving = !!(axis.x || axis.y);
  p.speedNow = p.moving ? speed : 0;
  if (p.moving) {
    p.angle = Math.atan2(axis.y, axis.x);
    const nx = p.x + axis.x * speed * dt;
    const ny = p.y + axis.y * speed * dt;
    if (!blockedAt(nx, p.y, 'foot')) p.x = nx;
    if (!blockedAt(p.x, ny, 'foot')) p.y = ny;
    collideSolids(p, 17);
    p.walkPhase += dt * (wantRun ? 13 : 9.5);
    game.stepTimer -= dt;
    if (game.stepTimer <= 0) {
      playStep(wantRun);
      game.stepTimer = wantRun ? 0.27 : 0.38;
    }
    if (wantRun) p.stamina = Math.max(0, p.stamina - dt * 17);
  }
  if (!wantRun) p.stamina = Math.min(100, p.stamina + dt * 13);
  p.health = Math.min(100, p.health + dt * 1.6);
}

function updateVillagers(dt) {
  for (const v of game.villagers) {
    v.lineTimer -= dt;
    if (v.lineTimer <= 0) {
      v.line = v.lines[(rng() * v.lines.length) | 0];
      v.lineTimer = 5 + rng() * 5;
    }
    const nearPlayer = distance(v.x, v.y, game.player.x, game.player.y) < 190;
    if (nearPlayer) {
      v.moving = false;
      v.angle = Math.atan2(game.player.y - v.y, game.player.x - v.x);
      continue;
    }
    if (v.pause > 0) {
      v.pause -= dt;
      v.moving = false;
      continue;
    }
    const d = distance(v.x, v.y, v.targetX, v.targetY);
    if (d < 14) {
      v.pause = 1.5 + rng() * 3.5;
      const a = rng() * Math.PI * 2;
      const r = 40 + rng() * 150;
      v.targetX = v.homeX + Math.cos(a) * r;
      v.targetY = v.homeY + Math.sin(a) * r;
      if (blockedAt(v.targetX, v.targetY, 'foot')) { v.targetX = v.homeX; v.targetY = v.homeY; }
      continue;
    }
    v.angle = Math.atan2(v.targetY - v.y, v.targetX - v.x);
    v.x += Math.cos(v.angle) * 72 * dt;
    v.y += Math.sin(v.angle) * 72 * dt;
    v.walkPhase += dt * 8;
    v.moving = true;
  }
}

// --- interaction ------------------------------------------------------------
function nearestInteractable() {
  const p = game.player;
  if (game.vehicle) {
    const v = game.vehicle;
    if (v.medium === 'water' && biomeAt(p.x, p.y) === 'deep-sea') {
      return { kind: 'hint', label: 'Sail to shallows or a dock to step ashore' };
    }
    return { kind: 'dismount', label: 'E — Step off the ' + v.name };
  }
  let best = null;
  let bestDist = 118;
  for (const v of game.vehicles) {
    const d = distance(p.x, p.y, v.x, v.y);
    if (d < bestDist) { bestDist = d; best = { kind: 'vehicle', vehicle: v, label: 'E — Ride the ' + v.name }; }
  }
  for (const v of game.villagers) {
    const d = distance(p.x, p.y, v.x, v.y);
    if (d < bestDist) { bestDist = d; best = { kind: 'talk', villager: v, label: 'E — Talk to ' + v.name }; }
  }
  for (const spot of INTERACTABLES) {
    const d = distance(p.x, p.y, spot.x, spot.y);
    if (d < bestDist + 26) { bestDist = d; best = { kind: 'interact', spot, label: 'E — ' + spot.label }; }
  }
  for (const pickup of world.pickups) {
    if (pickup.taken || pickup.kind !== 'starfruit') continue;
    const d = distance(p.x, p.y, pickup.x, pickup.y);
    if (d < bestDist) { bestDist = d; best = { kind: 'pick', pickup, label: 'E — Pick the starfruit' }; }
  }
  return best;
}

function doInteract() {
  const action = nearestInteractable();
  if (!action || action.kind === 'hint') return;
  if (action.kind === 'dismount') {
    const v = game.vehicle;
    game.vehicle = null;
    game.player.x = v.x + 56;
    game.player.y = v.y + 30;
    if (blockedAt(game.player.x, game.player.y, 'foot')) {
      game.player.x = v.x - 56;
      game.player.y = v.y + 30;
    }
    toast('Stepped off the ' + v.name, 2);
  } else if (action.kind === 'vehicle') {
    game.vehicle = action.vehicle;
    game.player.x = action.vehicle.x;
    game.player.y = action.vehicle.y;
    toast('Riding the ' + action.vehicle.name + ' — W A S D to travel, E to step off', 3);
    handleQuestEvent({ type: 'board', vehicle: action.vehicle.id });
  } else if (action.kind === 'talk') {
    const v = action.villager;
    v.line = v.lines[(rng() * v.lines.length) | 0];
    v.lineTimer = 6;
    const result = handleQuestEvent({ type: 'talk', npc: v.id });
    if (!result.advanced) toast(v.name + ': “' + v.line + '”', 3.4);
  } else if (action.kind === 'interact') {
    const spot = action.spot;
    if (spot.id.startsWith('bell-')) playBell(spot.id === 'bell-2');
    if (spot.id === 'lighthouse-lamp') burst(spot.x, spot.y - 150, '#ffe66d', 36, 200);
    if (spot.id === 'festival-drum') burst(spot.x, spot.y - 80, '#ef476f', 60, 320);
    handleQuestEvent({ type: 'interact', target: spot.id });
  } else if (action.kind === 'pick') {
    action.pickup.taken = true;
    game.fruit++;
    playPickup();
    burst(action.pickup.x, action.pickup.y, '#ffd60a', 18, 140);
    handleQuestEvent({ type: 'pickup', item: 'starfruit' });
  }
}

function updatePickupsAndDiscovery() {
  const p = game.player;
  for (const pickup of world.pickups) {
    if (pickup.taken || pickup.kind === 'starfruit') continue;
    if (distance(p.x, p.y, pickup.x, pickup.y) < 52) {
      pickup.taken = true;
      playPickup();
      burst(pickup.x, pickup.y, pickup.kind === 'shell' ? '#ffb7c5' : '#ffd60a', 20, 150);
      if (pickup.kind === 'shard') {
        game.shards++;
        toast('★ Sun shard ' + game.shards + ' / 40', 2.2);
        handleQuestEvent({ type: 'pickup', item: 'shard' });
      } else {
        game.shells++;
        toast('🐚 Shell ' + game.shells + ' / 12', 2.2);
      }
    }
  }
  for (const l of LANDMARKS) {
    const d = distance(p.x, p.y, l.x, l.y);
    if (d < 320 && !game.discovered.has(l.id)) {
      game.discovered.add(l.id);
      game.questState.coins += 10;
      game.banner = { name: l.name, blurb: l.blurb, count: game.discovered.size, until: game.time + 3.6 };
      playQuestFanfare();
    }
    if (d < 270) handleQuestEvent({ type: 'arrive', landmark: l.id });
  }
  if (game.waypoint && distance(p.x, p.y, game.waypoint.x, game.waypoint.y) < 78) {
    game.waypoint = null;
    toast('⚑ Waypoint reached', 2.2);
    game.routeTimer = 0;
  }
}

// --- clock, weather, route --------------------------------------------------
function updateSky(dt) {
  game.timeOfDay = (game.timeOfDay + dt / 300) % 1;
  const hours = Math.floor(game.timeOfDay * 24);
  const minutes = Math.floor((game.timeOfDay * 24 - hours) * 60);
  const phase = hours < 5 ? 'Night' : hours < 8 ? 'Dawn' : hours < 17 ? 'Daytime' : hours < 20 ? 'Dusk' : 'Night';
  game.clockLabel = phase + ' ' + String(hours).padStart(2, '0') + ':' + String(minutes).padStart(2, '0');
  game.weatherTimer -= dt;
  if (game.weatherTimer <= 0) {
    game.weather = game.weather === 'clear' ? 'rain' : 'clear';
    game.weatherTimer = game.weather === 'rain' ? 26 : 64;
    game.weatherLabel = game.weather === 'rain' ? 'Rain shower' : 'Clear skies';
    if (game.weather === 'rain') toast('🌧 A rain shower sweeps the island', 2.6);
  }
}

function dayFactor() {
  const t = game.timeOfDay;
  return clamp(Math.sin(((t - 0.25) / 0.5) * Math.PI) * 1.25, 0.06, 1);
}

function updateRoute(dt) {
  game.routeTimer -= dt;
  if (game.routeTimer > 0) return;
  game.routeTimer = 0.6;
  const dest = game.waypoint || game.target;
  if (game.vehicle && game.vehicle.medium === 'water') {
    // At sea the gold route is a straight sailing line, not the roads.
    game.route = {
      points: [{ x: game.player.x, y: game.player.y }, { x: dest.x, y: dest.y }],
      length: distance(game.player.x, game.player.y, dest.x, dest.y),
    };
  } else {
    game.route = planRoute(game.player.x, game.player.y, dest.x, dest.y);
  }
  game.routeLength = game.route.length;
}

// --- input actions ------------------------------------------------------------
function handleTaps() {
  for (const key of input.drainTaps()) {
    startAudio();
    if (game.mode === 'menu') {
      if (key === 'enter' || key === ' ') game.mode = 'play';
      continue;
    }
    if (key === 'n') { toast(toggleMute() ? '🔇 Sound off' : '🔊 Sound on', 1.6); continue; }
    if (game.mode === 'play') {
      if (key === 'e') doInteract();
      else if (key === 'm') game.mode = 'map';
      else if (key === 'i') game.mode = 'bag';
      else if (key === 'h') game.mode = 'help';
      else if (key === 'p' || key === 'escape') game.mode = 'pause';
    } else if (game.mode === 'map') {
      if (key === 'm' || key === 'escape') game.mode = 'play';
    } else if (game.mode === 'bag') {
      if (key === 'i' || key === 'escape') game.mode = 'play';
    } else if (game.mode === 'help' || game.mode === 'pause') {
      if (['h', 'p', 'escape', 'enter'].includes(key)) game.mode = 'play';
    }
  }
  if (input.mouse.wheel !== 0) {
    game.camera.zoom = clamp(game.camera.zoom - input.mouse.wheel * 0.07, 0.48, 1.18);
    input.mouse.wheel = 0;
  }
  if (input.mouse.clicked) {
    const click = input.mouse.clicked;
    input.mouse.clicked = null;
    startAudio();
    if (game.mode === 'menu') {
      game.mode = 'play';
    } else if (game.mode === 'map' && game.bigMapRect) {
      const r = game.bigMapRect;
      if (click.x >= r.x && click.x <= r.x + r.w && click.y >= r.y && click.y <= r.y + r.h) {
        game.waypoint = {
          x: ((click.x - r.x) / r.w) * WORLD_W,
          y: ((click.y - r.y) / r.h) * WORLD_H,
        };
        toast('⚑ Waypoint set — gold route replanned', 2.4);
        game.routeTimer = 0;
      }
    } else if (game.mode === 'play') {
      const wx = game.camera.x + (click.x - canvas.width / 2) / game.camera.zoom;
      const wy = game.camera.y + (click.y - canvas.height / 2) / game.camera.zoom;
      if (distance(wx, wy, game.player.x, game.player.y) < 70) {
        game.waypoint = null;
      } else {
        game.waypoint = { x: clamp(wx, 60, WORLD_W - 60), y: clamp(wy, 60, WORLD_H - 60) };
        toast('⚑ Waypoint set — follow the gold route', 2.2);
      }
      game.routeTimer = 0;
    }
  }
}

// --- update -------------------------------------------------------------------
function update(dt) {
  game.time += dt;
  handleTaps();
  if (game.mode !== 'play' && game.mode !== 'menu') return;
  updateSky(dt);
  if (game.mode === 'play') {
    movePlayer(dt);
    updateVillagers(dt);
    updatePickupsAndDiscovery();
    const action = nearestInteractable();
    game.prompt = action ? action.label : '';
  } else {
    updateVillagers(dt);
    game.prompt = '';
  }
  updateRoute(dt);
  // Particles and festival fireworks.
  for (const p of game.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 130 * dt;
    p.life -= dt;
  }
  game.particles = game.particles.filter((p) => p.life > 0);
  if (game.questState.festivalLit) {
    game.fireworksTimer -= dt;
    if (game.fireworksTimer <= 0) {
      game.fireworksTimer = 0.55;
      const port = landmarkById('luma-port');
      const colors = ['#ef476f', '#ffd60a', '#06d6a0', '#8ecae6', '#c77dff'];
      burst(port.x + (rng() - 0.5) * 700, port.y - 260 - rng() * 220, colors[(rng() * colors.length) | 0], 34, 260);
    }
  }
  // Camera glides after the traveller.
  const cam = game.camera;
  const lookX = game.mode === 'menu' ? landmarkById('brine-market').x : game.player.x;
  const lookY = game.mode === 'menu' ? landmarkById('brine-market').y : game.player.y;
  cam.x += (lookX - cam.x) * Math.min(1, dt * 4.5);
  cam.y += (lookY - cam.y) * Math.min(1, dt * 4.5);
}

// --- render ---------------------------------------------------------------------
function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener('resize', resize);
resize();

function render() {
  const W = canvas.width;
  const H = canvas.height;
  const cam = game.camera;
  const viewW = W / cam.zoom;
  const viewH = H / cam.zoom;
  const view = {
    x: clamp(cam.x - viewW / 2, -260, WORLD_W - viewW + 260),
    y: clamp(cam.y - viewH / 2, -260, WORLD_H - viewH + 260),
    w: viewW, h: viewH,
  };
  ctx.fillStyle = '#1b6ca8';
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-view.x, -view.y);
  drawGround(ctx, game.terrainCanvas, view, game.time);
  drawRoadsAndRoute(ctx, null, null, game.time);

  // Depth-sorted world: decor, landmarks, villagers, vehicles, pickups.
  const drawables = [];
  for (const item of world.decor) {
    if (item.x < view.x - 160 || item.x > view.x + view.w + 160 || item.y < view.y - 220 || item.y > view.y + view.h + 160) continue;
    drawables.push({ y: item.y, draw: () => drawDecorItem(ctx, item, game.time, dayFactor()) });
  }
  for (const l of LANDMARKS) {
    if (l.x < view.x - 340 || l.x > view.x + view.w + 340 || l.y < view.y - 420 || l.y > view.y + view.h + 300) continue;
    drawables.push({ y: l.y + 46, draw: () => drawLandmark(ctx, l, game.time, dayFactor()) });
  }
  for (const pickup of world.pickups) {
    if (pickup.taken) continue;
    if (pickup.x < view.x - 60 || pickup.x > view.x + view.w + 60 || pickup.y < view.y - 60 || pickup.y > view.y + view.h + 60) continue;
    drawables.push({ y: pickup.y, draw: () => drawPickup(ctx, pickup, game.time) });
  }
  const stage = currentStage(game.questState);
  for (const v of game.villagers) {
    if (v.x < view.x - 200 || v.x > view.x + view.w + 200 || v.y < view.y - 260 || v.y > view.y + view.h + 160) continue;
    const isTarget = stage.kind === 'talk' && stage.npc === v.id;
    const near = distance(v.x, v.y, game.player.x, game.player.y) < 250;
    drawables.push({
      y: v.y,
      draw: () => drawVillager(ctx, v, game.time, near && game.mode !== 'menu', isTarget ? '!' : v.questGiver ? '?' : null),
    });
  }
  for (const v of game.vehicles) {
    const rider = game.vehicle === v ? game.player : null;
    drawables.push({ y: v.y + 18, draw: () => drawVehicle(ctx, v, game.time, rider) });
  }
  if (!game.vehicle) {
    drawables.push({ y: game.player.y, draw: () => drawPerson(ctx, game.player, game.time) });
  }
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.draw();
  if (game.mode !== 'menu') drawRouteLine(ctx, game.route, game.waypoint, game.time);
  drawParticles(ctx, game.particles);
  for (const l of LANDMARKS) {
    if (l.x < view.x - 200 || l.x > view.x + view.w + 200 || l.y < view.y - 200 || l.y > view.y + view.h + 200) continue;
    if (distance(l.x, l.y, game.player.x, game.player.y) < 1150 || game.mode === 'menu') {
      drawLandmarkLabel(ctx, l, game.discovered.has(l.id));
    }
  }
  ctx.restore();

  // Sky tint: dusk gold, night indigo, plus rain streaks.
  const df = dayFactor();
  if (df < 0.98) {
    const dusk = game.timeOfDay > 0.68 && game.timeOfDay < 0.86;
    ctx.fillStyle = dusk
      ? 'rgba(255,140,66,' + (0.34 * (1 - df)) + ')'
      : 'rgba(16,24,64,' + (0.62 * (1 - df)) + ')';
    ctx.fillRect(0, 0, W, H);
    if (df < 0.45) {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      for (let i = 0; i < 90; i++) {
        const sx = (i * 173) % W;
        const sy = (i * 97) % (H * 0.55);
        ctx.globalAlpha = (0.45 - df) * (0.5 + ((i * 37) % 10) / 14);
        ctx.fillRect(sx, sy, 2.4, 2.4);
      }
      ctx.globalAlpha = 1;
    }
  }
  if (game.weather === 'rain') {
    ctx.strokeStyle = 'rgba(190,225,250,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 130; i++) {
      const rx = (i * 211 + game.time * 620) % (W + 80) - 40;
      const ry = (i * 149 + game.time * 980) % (H + 60) - 30;
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 7, ry + 24);
    }
    ctx.stroke();
  }
  // Soft vignette keeps the eye on the traveller.
  const vig = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(8,14,24,0.34)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);

  if (game.mode === 'menu') {
    drawMenu(ctx, game, W, H, game.time);
    return;
  }
  drawTaskCard(ctx, game);
  drawCompass(ctx, game, W);
  drawMinimap(ctx, game, W);
  drawStatusBars(ctx, game, H);
  drawControlsHint(ctx, game, W, H);
  drawPrompt(ctx, game.mode === 'play' ? game.prompt : '', W, H);
  drawToast(ctx, game.toast, W, game.time);
  drawDiscoveryBanner(ctx, game.banner, W, game.time);
  if (game.mode === 'map') drawBigMap(ctx, game, W, H);
  if (game.mode === 'bag') drawInventory(ctx, game, W, H);
  if (game.mode === 'help') {
    drawPause(ctx, W, H, 'HOW TO EXPLORE', [
      'W A S D / arrows — walk        Shift — run (stamina)',
      'E — talk, pick starfruit, ride vehicles, ring bells',
      'M — big map        I — traveller’s bag        P — pause',
      'Click world or map — set a waypoint, gold route replans',
      'Mouse wheel — zoom        N — sound on/off',
      'Bicycle and buggy need land; boats need water.',
      'Discover 12 landmarks, finish 8 tasks, gather 40 shards.',
      '',
      'H or Esc to return',
    ]);
  }
  if (game.mode === 'pause') {
    drawPause(ctx, W, H, 'PAUSED', [
      'Sundara waits for you, traveller.',
      'Tasks complete: ' + game.questState.completed.length + ' / 8    •    Landmarks: ' + game.discovered.size + ' / 12',
      'Sun shards: ' + game.shards + ' / 40    •    Shells: ' + game.shells + ' / 12',
      '',
      'P or Esc to keep exploring',
    ]);
  }
}

// --- staged screenshot scenes ---------------------------------------------------
// ?shot=cover|map|lighthouse|boat places the real game in a real state
// (quest, route, minimap, vehicles) so screenshots show actual play.
function applyShot(name) {
  game.mode = 'play';
  game.weather = 'clear';
  game.weatherLabel = 'Clear skies';
  game.weatherTimer = 9999;
  const place = (x, y, angle, zoom, tod) => {
    game.player.x = x;
    game.player.y = y;
    game.player.angle = angle;
    game.camera.x = x;
    game.camera.y = y;
    game.camera.zoom = zoom;
    game.timeOfDay = tod;
  };
  if (name === 'cover') {
    game.questState.questIndex = 2;
    game.questState.stageIndex = 0;
    game.questState.progress = 0;
    game.questState.coins = 65;
    game.fruit = 2;
    game.shards = 7;
    game.shells = 3;
    game.discovered = new Set(['luma-port', 'brine-market', 'windmill-fields', 'old-bridge']);
    place(2420, 2405, -2.25, 0.72, 0.37);
    const bike = game.vehicles.find((v) => v.id === 'bicycle');
    bike.x = 2510; bike.y = 2435; bike.angle = -0.5;
    const buggy = game.vehicles.find((v) => v.id === 'buggy');
    buggy.x = 2260; buggy.y = 2520; buggy.angle = 0.25;
  } else if (name === 'map') {
    game.questState.questIndex = 3;
    game.questState.stageIndex = 0;
    game.questState.coins = 140;
    game.shards = 13;
    game.shells = 5;
    game.fruit = 5;
    game.discovered = new Set(['luma-port', 'brine-market', 'windmill-fields', 'old-bridge', 'gull-lighthouse', 'ferry-dock', 'sela-falls', 'nine-bell-temple', 'observatory']);
    place(2920, 1930, 0.1, 0.72, 0.42);
    game.mode = 'map';
  } else if (name === 'lighthouse') {
    game.questState.questIndex = 2;
    game.questState.stageIndex = 1;
    game.questState.coins = 105;
    game.shards = 10;
    game.shells = 4;
    game.discovered = new Set(['luma-port', 'brine-market', 'gull-lighthouse', 'windmill-fields']);
    place(712, 2692, -2.35, 0.8, 0.72);
    const keeper = game.villagers.find((v) => v.id === 'keeper-toma');
    keeper.x = 892; keeper.y = 2632; keeper.homeX = 892; keeper.homeY = 2632; keeper.targetX = 892; keeper.targetY = 2632;
    const skiff = game.vehicles.find((v) => v.id === 'skiff');
    skiff.x = 700; skiff.y = 2855; skiff.angle = 0.7;
  } else if (name === 'boat') {
    game.questState.questIndex = 4;
    game.questState.stageIndex = 2;
    game.questState.coins = 225;
    game.shards = 19;
    game.shells = 8;
    game.discovered = new Set(['luma-port', 'brine-market', 'old-bridge', 'ferry-dock', 'nine-bell-temple', 'gull-lighthouse']);
    const boat = game.vehicles.find((v) => v.id === 'sailboat');
    boat.x = 3440; boat.y = 3060; boat.angle = -0.32; boat.speedNow = 380;
    game.vehicle = boat;
    place(3440, 3060, -0.32, 0.66, 0.4);
  } else if (name === 'play') {
    place(SPAWN.x, SPAWN.y, SPAWN.angle, 0.78, 0.37);
  }
  refreshQuestHud();
  game.routeTimer = 0;
  updateRoute(1);
  updateSky(0);
}

const shotName = new URLSearchParams(window.location.search).get('shot');
if (shotName) applyShot(shotName);

// Snapshot hook for automated playtests (read-only state summary).
window.__sundara = () => ({
  mode: game.mode,
  player: { x: Math.round(game.player.x), y: Math.round(game.player.y) },
  vehicle: game.vehicle ? game.vehicle.id : null,
  quest: game.questState.questIndex,
  stage: game.questState.stageIndex,
  objective: game.objective,
  coins: game.questState.coins,
  shards: game.shards,
  discovered: game.discovered.size,
  routeLength: Math.round(game.routeLength),
  prompt: game.prompt,
});

let lastTimestamp = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTimestamp) / 1000);
  lastTimestamp = now;
  update(dt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
