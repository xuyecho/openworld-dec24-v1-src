// render-world.js — draws the island itself: pre-rendered biome ground,
// roads, the gold route line, landmark structures and scattered decor.
// Actors live in render-actors.js; HUD and maps live in hud.js.

import { WORLD_W, WORLD_H, LANDMARKS, RIVER_POINTS } from './world-data.js';
import { biomeAt, ROAD_SEGMENTS } from './terrain.js';
import { latticeHash } from './rng.js';

export const BIOME_COLORS = {
  'deep-sea': '#1b6ca8',
  'shallows': '#3fa7c4',
  'river': '#4db6d9',
  'beach': '#f2ddae',
  'cove-sand': '#f6e3ba',
  'grass': '#79c25f',
  'forest': '#4e9a4e',
  'hills': '#8fbf6a',
  'fields': '#e3c565',
  'town': '#d9c39a',
  'temple-ground': '#cbb98f',
  'rock': '#9a8f85',
  'snow': '#f4f8fb',
};

function shade(hex, factor) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, ((n >> 16) & 255) * factor) | 0;
  const g = Math.min(255, ((n >> 8) & 255) * factor) | 0;
  const b = Math.min(255, (n & 255) * factor) | 0;
  return 'rgb(' + r + ',' + g + ',' + b + ')';
}

// The whole island ground, painted once into an offscreen canvas at
// quarter scale. The minimap and big map reuse this same painting,
// so the map always matches the world.
export function buildTerrainCanvas() {
  const cell = 8;
  const canvas = document.createElement('canvas');
  canvas.width = WORLD_W / 4;
  canvas.height = WORLD_H / 4;
  const g = canvas.getContext('2d');
  for (let y = 0; y < WORLD_H; y += cell) {
    for (let x = 0; x < WORLD_W; x += cell) {
      const biome = biomeAt(x + cell / 2, y + cell / 2);
      const vary = 0.94 + latticeHash(x / cell, y / cell, 7) * 0.12;
      g.fillStyle = shade(BIOME_COLORS[biome], vary);
      g.fillRect(x / 4, y / 4, cell / 4 + 1, cell / 4 + 1);
    }
  }
  // Roads baked into the ground painting for the maps.
  g.lineCap = 'round';
  for (const pass of [[7, '#b89a68'], [4.5, '#e8d5a8']]) {
    g.strokeStyle = pass[1];
    g.lineWidth = pass[0] / 4 + 1;
    for (const s of ROAD_SEGMENTS) {
      g.beginPath();
      g.moveTo(s.a.x / 4, s.a.y / 4);
      g.lineTo(s.b.x / 4, s.b.y / 4);
      g.stroke();
    }
  }
  return canvas;
}

export function drawGround(ctx, terrainCanvas, view, time) {
  ctx.imageSmoothingEnabled = true;
  // Terrain painting is quarter scale: crop the matching source rect.
  ctx.drawImage(
    terrainCanvas,
    view.x / 4, view.y / 4, view.w / 4, view.h / 4,
    view.x, view.y, view.w, view.h,
  );
  // Animated sparkle on the river and shallows near the camera.
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  for (let i = 0; i < 46; i++) {
    const px = view.x + ((i * 373 + Math.floor(time * 2) * 61) % Math.max(1, view.w));
    const py = view.y + ((i * 541) % Math.max(1, view.h));
    const biome = biomeAt(px, py);
    if (biome === 'river' || biome === 'shallows' || biome === 'deep-sea') {
      ctx.fillRect(px, py, 14, 2.5);
    }
  }
  // River banks get a soft light edge.
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  RIVER_POINTS.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.stroke();
}

// Roads drawn crisp over the ground, then the animated gold route.
export function drawRoadsAndRoute(ctx, route, waypoint, time) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const pass of [[30, 'rgba(150,118,74,0.55)'], [22, '#e8d5a8'], [3, 'rgba(160,128,80,0.5)']]) {
    ctx.strokeStyle = pass[1];
    ctx.lineWidth = pass[0];
    if (pass[0] === 3) ctx.setLineDash([26, 30]);
    for (const s of ROAD_SEGMENTS) {
      ctx.beginPath();
      ctx.moveTo(s.a.x, s.a.y);
      ctx.lineTo(s.b.x, s.b.y);
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }
  drawRouteLine(ctx, route, waypoint, time);
}

// The gold route alone, drawn again over the decor so it never hides
// behind stalls and trees — it is the traveller's guide, always visible.
export function drawRouteLine(ctx, route, waypoint, time) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (route && route.points.length > 1) {
    for (const pass of [[13, 'rgba(255,255,255,0.85)'], [8, '#ffb703']]) {
      ctx.strokeStyle = pass[1];
      ctx.lineWidth = pass[0];
      ctx.setLineDash([30, 22]);
      ctx.lineDashOffset = -time * 90;
      ctx.beginPath();
      route.points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.stroke();
    }
    ctx.setLineDash([]);
    const end = route.points[route.points.length - 1];
    drawRouteFlag(ctx, end.x, end.y, time);
  }
  if (waypoint) drawRouteFlag(ctx, waypoint.x, waypoint.y, time, '#e4572e');
}

function drawRouteFlag(ctx, x, y, time, color) {
  const bob = Math.sin(time * 4) * 6;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(x, y + 4, 20, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#5b4636';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - 64 + bob);
  ctx.stroke();
  ctx.fillStyle = color || '#ffb703';
  ctx.beginPath();
  ctx.moveTo(x, y - 64 + bob);
  ctx.lineTo(x + 42, y - 50 + bob);
  ctx.lineTo(x, y - 36 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,183,3,0.8)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(x, y, 30 + Math.sin(time * 4) * 6, 12, 0, 0, Math.PI * 2);
  ctx.stroke();
}

// --- landmark structures -------------------------------------------------
// Each landmark gets a hand-drawn structure with a soft shadow, sized to
// read at a glance when the screenshot is shrunk to a contact sheet.
export function drawLandmark(ctx, landmark, time, dayFactor) {
  const { x, y, kind } = landmark;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(10, 16, 86, 24, 0, 0, Math.PI * 2);
  ctx.fill();
  if (kind === 'lighthouse') drawLighthouse(ctx, time, dayFactor);
  else if (kind === 'temple') drawTemple(ctx, time);
  else if (kind === 'peak') drawPeak(ctx);
  else if (kind === 'fields') drawWindmills(ctx, time);
  else if (kind === 'observatory') drawObservatory(ctx);
  else if (kind === 'arch') drawSunkenArch(ctx, time);
  else if (kind === 'bridge') drawBridge(ctx);
  else if (kind === 'falls') drawWaterfall(ctx, time);
  else if (kind === 'port' || kind === 'dock') drawHarbour(ctx, time, kind === 'dock');
  else if (kind === 'town') drawMarketSquare(ctx, time);
  else if (kind === 'cove') drawCove(ctx, time);
  ctx.restore();
}

function drawLighthouse(ctx, time, dayFactor) {
  // Rotating light beam, strongest after dusk.
  const beamAlpha = 0.1 + (1 - dayFactor) * 0.4;
  ctx.save();
  ctx.rotate(time * 0.5);
  const grad = ctx.createLinearGradient(0, -150, 420, -150);
  grad.addColorStop(0, 'rgba(255,240,170,' + beamAlpha + ')');
  grad.addColorStop(1, 'rgba(255,240,170,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, -150);
  ctx.lineTo(430, -205);
  ctx.lineTo(430, -95);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  for (let i = 0; i < 5; i++) {
    const w = 64 - i * 7;
    ctx.fillStyle = i % 2 ? '#f4f1de' : '#d64541';
    ctx.fillRect(-w / 2, -34 - i * 27, w, 28);
  }
  ctx.fillStyle = '#2b2d42';
  ctx.fillRect(-24, -182, 48, 16);
  ctx.fillStyle = '#ffe66d';
  ctx.beginPath();
  ctx.arc(0, -152, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2b2d42';
  ctx.beginPath();
  ctx.moveTo(-30, -182);
  ctx.lineTo(0, -216);
  ctx.lineTo(30, -182);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#7f5539';
  ctx.fillRect(-11, -36, 22, 36);
}

function drawTemple(ctx, time) {
  ctx.fillStyle = '#b8a888';
  ctx.fillRect(-130, -6, 260, 26);
  ctx.fillStyle = '#cbb98f';
  ctx.fillRect(-108, -34, 216, 30);
  ctx.fillRect(-84, -62, 168, 30);
  ctx.fillStyle = '#8d6e63';
  for (let i = -3; i <= 3; i++) ctx.fillRect(i * 26 - 6, -128, 12, 68);
  ctx.fillStyle = '#a63d40';
  ctx.beginPath();
  ctx.moveTo(-118, -126);
  ctx.lineTo(0, -188);
  ctx.lineTo(118, -126);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#7f2d30';
  ctx.beginPath();
  ctx.moveTo(-84, -168);
  ctx.lineTo(0, -222);
  ctx.lineTo(84, -168);
  ctx.closePath();
  ctx.fill();
  // Three great bells on posts, matching the quest interactables.
  for (const bx of [-90, 0, 90]) {
    ctx.strokeStyle = '#5b4636';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(bx - 24, 30);
    ctx.lineTo(bx - 24, -58);
    ctx.moveTo(bx + 24, 30);
    ctx.lineTo(bx + 24, -58);
    ctx.moveTo(bx - 32, -58);
    ctx.lineTo(bx + 32, -58);
    ctx.stroke();
    const sway = Math.sin(time * 1.6 + bx) * 0.06;
    ctx.save();
    ctx.translate(bx, -58);
    ctx.rotate(sway);
    ctx.fillStyle = '#e9c46a';
    ctx.beginPath();
    ctx.moveTo(-20, 34);
    ctx.quadraticCurveTo(-16, 2, 0, -4);
    ctx.quadraticCurveTo(16, 2, 20, 34);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#b0892f';
    ctx.fillRect(-22, 32, 44, 7);
    ctx.restore();
  }
}

function drawPeak(ctx) {
  ctx.fillStyle = '#8d8577';
  ctx.beginPath();
  ctx.moveTo(-230, 60);
  ctx.lineTo(-40, -250);
  ctx.lineTo(60, -120);
  ctx.lineTo(150, -210);
  ctx.lineTo(240, 60);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f4f8fb';
  ctx.beginPath();
  ctx.moveTo(-92, -168);
  ctx.lineTo(-40, -250);
  ctx.lineTo(14, -170);
  ctx.lineTo(-14, -148);
  ctx.lineTo(-40, -176);
  ctx.lineTo(-66, -146);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(112, -156);
  ctx.lineTo(150, -210);
  ctx.lineTo(188, -154);
  ctx.lineTo(160, -138);
  ctx.lineTo(140, -158);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#e4572e';
  ctx.beginPath();
  ctx.moveTo(-40, -250);
  ctx.lineTo(-6, -238);
  ctx.lineTo(-40, -226);
  ctx.closePath();
  ctx.fill();
}

function drawWindmills(ctx, time) {
  const spots = [[-130, 10, 1], [30, -50, 1.2], [170, 30, 0.9]];
  for (const [mx, my, s] of spots) {
    ctx.save();
    ctx.translate(mx, my);
    ctx.scale(s, s);
    ctx.fillStyle = '#e8dcc4';
    ctx.beginPath();
    ctx.moveTo(-30, 40);
    ctx.lineTo(-16, -92);
    ctx.lineTo(16, -92);
    ctx.lineTo(30, 40);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#a63d40';
    ctx.beginPath();
    ctx.moveTo(-22, -92);
    ctx.lineTo(0, -126);
    ctx.lineTo(22, -92);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.translate(0, -96);
    ctx.rotate(time * 0.9 + mx);
    ctx.fillStyle = 'rgba(250,243,221,0.95)';
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.fillRect(-6, -86, 12, 82);
    }
    ctx.restore();
    ctx.fillStyle = '#5b4636';
    ctx.beginPath();
    ctx.arc(0, -96, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawObservatory(ctx) {
  ctx.fillStyle = '#cfd8dc';
  ctx.fillRect(-78, -70, 156, 92);
  ctx.fillStyle = '#90a4ae';
  ctx.beginPath();
  ctx.arc(0, -70, 82, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#37474f';
  ctx.fillRect(-14, -158, 28, 66);
  ctx.save();
  ctx.translate(40, -118);
  ctx.rotate(-0.7);
  ctx.fillStyle = '#eceff1';
  ctx.fillRect(-12, -78, 24, 86);
  ctx.fillStyle = '#ffb703';
  ctx.fillRect(-15, -88, 30, 14);
  ctx.restore();
  ctx.fillStyle = '#ffe66d';
  for (const [wx, wy] of [[-48, -38], [0, -38], [48, -38]]) ctx.fillRect(wx - 9, wy, 18, 24);
}

function drawSunkenArch(ctx, time) {
  ctx.strokeStyle = '#7d8597';
  ctx.lineWidth = 34;
  ctx.beginPath();
  ctx.arc(0, 30, 105, Math.PI, 0);
  ctx.stroke();
  ctx.strokeStyle = '#98a2b3';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(0, 30, 122, Math.PI, 0);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  for (let i = 0; i < 6; i++) {
    const fx = -120 + i * 48 + Math.sin(time * 2 + i) * 8;
    ctx.fillRect(fx, 34 + (i % 3) * 12, 30, 4);
  }
}

function drawBridge(ctx) {
  ctx.fillStyle = '#9a8f85';
  ctx.fillRect(-150, -26, 300, 52);
  ctx.fillStyle = '#b5aa9c';
  ctx.fillRect(-150, -26, 300, 10);
  ctx.fillRect(-150, 16, 300, 10);
  ctx.fillStyle = '#7d7468';
  for (let i = -4; i <= 4; i++) ctx.fillRect(i * 34 - 5, -30, 10, 60);
  ctx.strokeStyle = '#6d6357';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(0, 66, 62, Math.PI, 0);
  ctx.stroke();
}

function drawWaterfall(ctx, time) {
  ctx.fillStyle = '#8d8577';
  ctx.beginPath();
  ctx.moveTo(-120, 40);
  ctx.lineTo(-70, -130);
  ctx.lineTo(80, -130);
  ctx.lineTo(130, 40);
  ctx.closePath();
  ctx.fill();
  const grad = ctx.createLinearGradient(0, -130, 0, 60);
  grad.addColorStop(0, '#bfe9f7');
  grad.addColorStop(1, '#4db6d9');
  ctx.fillStyle = grad;
  ctx.fillRect(-34, -132, 68, 186);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (let i = 0; i < 5; i++) {
    const fy = -120 + ((time * 190 + i * 44) % 170);
    ctx.fillRect(-26 + i * 12, fy, 5, 34);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath();
  ctx.ellipse(0, 62, 76, 18, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawHarbour(ctx, time, isDock) {
  // Timber pier reaching into the water, moored boats bobbing.
  ctx.fillStyle = '#8a6642';
  ctx.fillRect(-26, 10, 52, 190);
  ctx.fillStyle = '#a67c52';
  for (let i = 0; i < 7; i++) ctx.fillRect(-26, 18 + i * 27, 52, 5);
  const boats = isDock ? [[-110, 150, '#f2c14e'], [105, 185, '#e4572e']] : [[-150, 130, '#2e86ab'], [140, 165, '#7fb069'], [-60, 215, '#d64541']];
  for (const [bx, by, color] of boats) {
    const bob = Math.sin(time * 1.8 + bx) * 4;
    ctx.save();
    ctx.translate(bx, by + bob);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-52, 0);
    ctx.lineTo(52, 0);
    ctx.lineTo(34, 26);
    ctx.lineTo(-34, 26);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#5b4636';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -74);
    ctx.stroke();
    ctx.fillStyle = '#faf3dd';
    ctx.beginPath();
    ctx.moveTo(3, -72);
    ctx.lineTo(3, -8);
    ctx.lineTo(40, -8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  // Festival bunting over the port square.
  if (!isDock) {
    const colors = ['#e4572e', '#ffb703', '#2e86ab', '#7fb069', '#ef476f'];
    for (let row = 0; row < 2; row++) {
      ctx.strokeStyle = 'rgba(91,70,54,0.8)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-190, -120 - row * 46);
      ctx.quadraticCurveTo(0, -70 - row * 46, 190, -120 - row * 46);
      ctx.stroke();
      for (let i = 0; i < 11; i++) {
        const t = i / 10;
        const fx = -190 + t * 380;
        const fy = -120 - row * 46 + Math.sin(t * Math.PI) * 34;
        ctx.fillStyle = colors[i % colors.length];
        ctx.beginPath();
        ctx.moveTo(fx - 11, fy);
        ctx.lineTo(fx + 11, fy);
        ctx.lineTo(fx, fy + 24);
        ctx.closePath();
        ctx.fill();
      }
    }
  }
}

function drawMarketSquare(ctx, time) {
  // Fountain at the heart of the market.
  ctx.fillStyle = '#90a4ae';
  ctx.beginPath();
  ctx.ellipse(0, 10, 74, 30, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4db6d9';
  ctx.beginPath();
  ctx.ellipse(0, 6, 62, 23, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#78909c';
  ctx.fillRect(-8, -52, 16, 56);
  ctx.fillStyle = 'rgba(191,233,247,0.9)';
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + time * 0.4;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 34, -34 + Math.abs(Math.sin(a)) * 26, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(0, -60, 9, 0, Math.PI * 2);
  ctx.fill();
}

function drawCove(ctx, time) {
  for (const [cx, cy, s, color] of [[-90, 10, 1.2, '#b388eb'], [0, -30, 1.6, '#8ecae6'], [95, 16, 1.1, '#f2a7c3']]) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(s, s);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-20, 26);
    ctx.lineTo(-8, -38);
    ctx.lineTo(10, -52);
    ctx.lineTo(22, 26);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.moveTo(-8, -38);
    ctx.lineTo(10, -52);
    ctx.lineTo(12, 26);
    ctx.lineTo(-2, 26);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = 'rgba(255,255,255,' + (0.35 + Math.sin(time * 2) * 0.15) + ')';
  ctx.fillRect(-170, 66, 340, 5);
}

// --- scattered decor ------------------------------------------------------
export function drawDecorItem(ctx, item, time, dayFactor) {
  const { x, y, kind, size, tone } = item;
  ctx.save();
  ctx.translate(x, y);
  if (kind === 'oak' || kind === 'starfruit-tree') {
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.beginPath();
    ctx.ellipse(8, 8, 40 * size, 13 * size, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7f5539';
    ctx.fillRect(-6 * size, -26 * size, 12 * size, 30 * size);
    const greens = ['#3e8914', '#55a630', '#6fbf3f'];
    for (let i = 0; i < 5; i++) {
      const a = i * 1.256 + tone * 6;
      ctx.fillStyle = greens[i % 3];
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 24 * size, -52 * size + Math.sin(a) * 15 * size, (27 - i * 2) * size, 0, Math.PI * 2);
      ctx.fill();
    }
    if (kind === 'starfruit-tree') {
      ctx.fillStyle = '#ffd60a';
      for (let i = 0; i < 7; i++) {
        const a = i * 0.9 + tone * 9;
        const fx = Math.cos(a) * 30 * size;
        const fy = -52 * size + Math.sin(a) * 20 * size;
        drawStar(ctx, fx, fy, 7, time + i);
      }
    }
  } else if (kind === 'pine') {
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.beginPath();
    ctx.ellipse(7, 8, 30 * size, 10 * size, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#6f4e37';
    ctx.fillRect(-5 * size, -18 * size, 10 * size, 22 * size);
    const layers = ['#1b4332', '#2d6a4f', '#40916c'];
    layers.forEach((color, i) => {
      const w = (44 - i * 11) * size;
      const top = (-96 + i * 26) * size;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(-w / 2, top + 44 * size);
      ctx.lineTo(0, top);
      ctx.lineTo(w / 2, top + 44 * size);
      ctx.closePath();
      ctx.fill();
    });
  } else if (kind === 'palm') {
    ctx.strokeStyle = '#9c6644';
    ctx.lineWidth = 9 * size;
    ctx.beginPath();
    ctx.moveTo(0, 6);
    ctx.quadraticCurveTo(10 * size, -40 * size, 24 * size, -72 * size);
    ctx.stroke();
    ctx.strokeStyle = '#2d9d5f';
    ctx.lineWidth = 7 * size;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + tone * 3;
      ctx.beginPath();
      ctx.moveTo(24 * size, -72 * size);
      ctx.quadraticCurveTo(
        24 * size + Math.cos(a) * 34 * size, -88 * size + Math.sin(a) * 12 * size,
        24 * size + Math.cos(a) * 54 * size, -64 * size + Math.sin(a) * 26 * size);
      ctx.stroke();
    }
  } else if (kind === 'house') {
    const w = item.w;
    const h = item.h;
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(-w / 2 + 10, -h / 2 + 14, w, h);
    ctx.fillStyle = '#f6ead2';
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.fillStyle = item.roof;
    ctx.beginPath();
    ctx.moveTo(-w / 2 - 9, -h / 2 + 8);
    ctx.lineTo(0, -h / 2 - 40);
    ctx.lineTo(w / 2 + 9, -h / 2 + 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.14)';
    ctx.beginPath();
    ctx.moveTo(0, -h / 2 - 40);
    ctx.lineTo(w / 2 + 9, -h / 2 + 8);
    ctx.lineTo(0, -h / 2 + 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#7f5539';
    ctx.fillRect(-11, h / 2 - 36, 22, 36);
    ctx.fillStyle = dayFactor < 0.55 ? '#ffe66d' : '#a8dadc';
    ctx.fillRect(-w / 2 + 13, -8, 18, 18);
    ctx.fillRect(w / 2 - 31, -8, 18, 18);
  } else if (kind === 'stall') {
    const stripes = ['#e4572e', '#faf3dd', '#2e86ab', '#faf3dd'];
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.fillRect(-38, 6, 84, 30);
    ctx.fillStyle = '#a67c52';
    ctx.fillRect(-40, -6, 80, 34);
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = stripes[(i + ((tone * 4) | 0)) % 4];
      ctx.beginPath();
      ctx.moveTo(-48 + i * 16, -16);
      ctx.lineTo(-40 + i * 16, -48);
      ctx.lineTo(-24 + i * 16, -48);
      ctx.lineTo(-32 + i * 16, -16);
      ctx.closePath();
      ctx.fill();
    }
    const goods = ['#ffd60a', '#ef476f', '#06d6a0', '#f78c6b'];
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = goods[(i + ((tone * 7) | 0)) % 4];
      ctx.beginPath();
      ctx.arc(-28 + i * 14, 6, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'lamp') {
    ctx.strokeStyle = '#37474f';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.lineTo(0, -46);
    ctx.stroke();
    const glow = 0.35 + (1 - dayFactor) * 0.65;
    ctx.fillStyle = 'rgba(255,230,109,' + glow + ')';
    ctx.beginPath();
    ctx.arc(0, -54, 10, 0, Math.PI * 2);
    ctx.fill();
    if (dayFactor < 0.7) {
      const grad = ctx.createRadialGradient(0, -54, 4, 0, -54, 74);
      grad.addColorStop(0, 'rgba(255,230,109,0.35)');
      grad.addColorStop(1, 'rgba(255,230,109,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, -54, 74, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'rock') {
    ctx.fillStyle = '#8d8577';
    ctx.beginPath();
    ctx.moveTo(-22 * size, 10 * size);
    ctx.lineTo(-12 * size, -14 * size);
    ctx.lineTo(8 * size, -20 * size);
    ctx.lineTo(24 * size, 8 * size);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#a79c8d';
    ctx.beginPath();
    ctx.moveTo(-12 * size, -14 * size);
    ctx.lineTo(8 * size, -20 * size);
    ctx.lineTo(12 * size, 8 * size);
    ctx.lineTo(-4 * size, 8 * size);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'flowers') {
    const colors = ['#ef476f', '#ffd60a', '#ffffff', '#c77dff'];
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = colors[(i + ((tone * 9) | 0)) % 4];
      ctx.beginPath();
      ctx.arc((i % 3 - 1) * 13, ((i / 3) | 0) * 11 - 5, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'tuft' || kind === 'wheat') {
    ctx.strokeStyle = kind === 'wheat' ? '#d9a441' : '#4e9a4e';
    ctx.lineWidth = 3;
    for (let i = -2; i <= 2; i++) {
      const sway = Math.sin(time * 2.2 + x * 0.01 + i) * 3;
      ctx.beginPath();
      ctx.moveTo(i * 6, 6);
      ctx.quadraticCurveTo(i * 6 + sway, -8, i * 8 + sway * 1.6, kind === 'wheat' ? -22 : -15);
      ctx.stroke();
    }
    if (kind === 'wheat') {
      ctx.fillStyle = '#e9c46a';
      ctx.beginPath();
      ctx.arc(0, -24, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'crystal') {
    ctx.fillStyle = tone > 0.5 ? '#b388eb' : '#8ecae6';
    ctx.beginPath();
    ctx.moveTo(-13 * size, 16 * size);
    ctx.lineTo(-4 * size, -30 * size);
    ctx.lineTo(9 * size, -40 * size);
    ctx.lineTo(15 * size, 16 * size);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.fillRect(-2 * size, -30 * size, 4 * size, 40 * size);
  } else if (kind === 'crate') {
    ctx.fillStyle = '#b08968';
    ctx.fillRect(-20 * size, -20 * size, 40 * size, 40 * size);
    ctx.strokeStyle = '#7f5539';
    ctx.lineWidth = 4;
    ctx.strokeRect(-20 * size, -20 * size, 40 * size, 40 * size);
    ctx.beginPath();
    ctx.moveTo(-20 * size, -20 * size);
    ctx.lineTo(20 * size, 20 * size);
    ctx.moveTo(20 * size, -20 * size);
    ctx.lineTo(-20 * size, 20 * size);
    ctx.stroke();
  } else if (kind === 'barrel') {
    ctx.fillStyle = '#9c6644';
    ctx.beginPath();
    ctx.ellipse(0, 0, 17 * size, 22 * size, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#5b4636';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.ellipse(0, -9 * size, 16 * size, 6 * size, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, 9 * size, 16 * size, 6 * size, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawStar(ctx, x, y, r, time) {
  const pulse = 1 + Math.sin(time * 3) * 0.15;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(pulse, pulse);
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const rad = i % 2 ? r * 0.45 : r;
    const px = Math.cos(a) * rad;
    const py = Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export { LANDMARKS };
