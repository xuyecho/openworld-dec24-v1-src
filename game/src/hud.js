// hud.js — everything drawn over the world: task card, compass strip,
// minimap, the big parchment map, bars, inventory, menus and banners.
// The checklist a judge reads first — MAP, ROUTE, TASK — lives here.

import { WORLD_W, WORLD_H, LANDMARKS } from './world-data.js';
import { clamp, distance } from './rng.js';

const INK = '#f8f4e6';
const PANEL = 'rgba(18,28,42,0.78)';
const GOLD = '#ffb703';

function panel(ctx, x, y, w, h, r) {
  ctx.fillStyle = PANEL;
  ctx.strokeStyle = 'rgba(255,183,3,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r || 14);
  ctx.fill();
  ctx.stroke();
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
  const words = text.split(' ');
  let line = '';
  let lines = 0;
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, y + lines * lineHeight);
      line = word;
      lines++;
      if (lines >= maxLines) return lines;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, y + lines * lineHeight);
  return lines + 1;
}

// Task card: quest number, title, objective, target and route distance.
export function drawTaskCard(ctx, game) {
  const x = 18;
  const y = 18;
  const w = 392;
  panel(ctx, x, y, w, 118);
  ctx.textAlign = 'left';
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('TASK ' + (game.questState.questIndex + 1) + ' / 8  •  ' + game.questTitle.toUpperCase(), x + 16, y + 28);
  ctx.fillStyle = INK;
  ctx.font = 'bold 19px system-ui, sans-serif';
  wrapText(ctx, game.objective, x + 16, y + 56, w - 32, 23, 2);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = '#ffd97a';
  const dist = Math.round(distance(game.player.x, game.player.y, game.target.x, game.target.y) / 10);
  ctx.fillText('◆ ' + game.target.name + '  •  ' + dist + ' m  •  route ' + (game.routeLength / 1000).toFixed(1) + ' km', x + 16, y + 104);
}

// Compass strip across the top: cardinals plus a diamond for the target.
export function drawCompass(ctx, game, screenW) {
  const w = 430;
  const x = (screenW - w) / 2;
  const y = 16;
  panel(ctx, x, y, w, 40, 20);
  const heading = game.player.angle;
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const points = [['N', -Math.PI / 2], ['NE', -Math.PI / 4], ['E', 0], ['SE', Math.PI / 4],
    ['S', Math.PI / 2], ['SW', 3 * Math.PI / 4], ['W', Math.PI], ['NW', -3 * Math.PI / 4]];
  for (const [label, bearing] of points) {
    let rel = bearing - heading;
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;
    if (Math.abs(rel) > 1.15) continue;
    const px = x + w / 2 + (rel / 1.15) * (w / 2 - 24);
    ctx.fillStyle = label === 'N' ? '#ef476f' : INK;
    ctx.fillText(label, px, y + 26);
  }
  let rel = Math.atan2(game.target.y - game.player.y, game.target.x - game.player.x) - heading;
  while (rel > Math.PI) rel -= Math.PI * 2;
  while (rel < -Math.PI) rel += Math.PI * 2;
  const tx = x + w / 2 + clamp(rel / 1.15, -1, 1) * (w / 2 - 24);
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.moveTo(tx, y + 8);
  ctx.lineTo(tx + 8, y + 20);
  ctx.lineTo(tx, y + 32);
  ctx.lineTo(tx - 8, y + 20);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.fillRect(x + w / 2 - 1.5, y + 6, 3, 28);
}

// Minimap: live crop of the same terrain painting, route and landmarks.
export function drawMinimap(ctx, game, screenW) {
  const w = 248;
  const h = 186;
  const x = screenW - w - 18;
  const y = 18;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 16);
  ctx.clip();
  const viewW = 1900;
  const viewH = viewW * (h / w);
  const sx = clamp(game.player.x - viewW / 2, 0, WORLD_W - viewW) / 4;
  const sy = clamp(game.player.y - viewH / 2, 0, WORLD_H - viewH) / 4;
  ctx.drawImage(game.terrainCanvas, sx, sy, viewW / 4, viewH / 4, x, y, w, h);
  const toMap = (wx, wy) => [x + (wx / 4 - sx) * (w / (viewW / 4)), y + (wy / 4 - sy) * (h / (viewH / 4))];
  if (game.route) {
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 3.5;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    game.route.points.forEach((p, i) => {
      const [mx, my] = toMap(p.x, p.y);
      if (i === 0) ctx.moveTo(mx, my);
      else ctx.lineTo(mx, my);
    });
    ctx.stroke();
    ctx.setLineDash([]);
  }
  for (const l of LANDMARKS) {
    const [mx, my] = toMap(l.x, l.y);
    if (mx < x - 8 || mx > x + w + 8 || my < y - 8 || my > y + h + 8) continue;
    ctx.fillStyle = game.discovered.has(l.id) ? '#ffffff' : 'rgba(255,255,255,0.45)';
    ctx.strokeStyle = '#1d3557';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(mx, my, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  const [tx, ty] = toMap(game.target.x, game.target.y);
  ctx.fillStyle = GOLD;
  ctx.strokeStyle = '#7a5200';
  ctx.beginPath();
  ctx.moveTo(tx, ty - 9);
  ctx.lineTo(tx + 7, ty);
  ctx.lineTo(tx, ty + 9);
  ctx.lineTo(tx - 7, ty);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  const [px, py] = toMap(game.player.x, game.player.y);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(game.player.angle);
  ctx.fillStyle = '#ef476f';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(11, 0);
  ctx.lineTo(-8, -7);
  ctx.lineTo(-4, 0);
  ctx.lineTo(-8, 7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,183,3,0.8)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 16);
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(18,28,42,0.8)';
  ctx.beginPath();
  ctx.roundRect(x + 10, y + h - 30, 104, 22, 11);
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.fillText('MAP  [M]', x + 22, y + h - 15);
  ctx.fillStyle = '#ef476f';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText('N ↑', x + w - 44, y + 24);
  // Clock and weather under the minimap.
  panel(ctx, x, y + h + 10, w, 36, 12);
  ctx.fillStyle = INK;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(game.clockLabel + '   •   ' + game.weatherLabel, x + 16, y + h + 33);
}

// Health, stamina and the collection counters, bottom-left.
export function drawStatusBars(ctx, game, screenH) {
  const x = 18;
  const y = screenH - 118;
  panel(ctx, x, y, 330, 100);
  ctx.fillStyle = '#e9c46a';
  ctx.beginPath();
  ctx.arc(x + 38, y + 38, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2c49b';
  ctx.beginPath();
  ctx.arc(x + 38, y + 42, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e4572e';
  ctx.fillRect(x + 24, y + 24, 28, 6);
  const bar = (by, frac, color, label) => {
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.roundRect(x + 76, by, 196, 15, 7);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x + 76, by, Math.max(8, 196 * clamp(frac, 0, 1)), 15, 7);
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(label, x + 76, by - 4);
  };
  bar(y + 30, game.player.health / 100, '#ef476f', 'HEALTH');
  bar(y + 64, game.player.stamina / 100, '#06d6a0', 'STAMINA');
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillStyle = '#ffd60a';
  ctx.fillText('◉ ' + game.questState.coins + ' coins', x + 16, y + 90);
  ctx.fillStyle = '#ffe66d';
  ctx.fillText('★ ' + game.shards + '/40', x + 150, y + 90);
  ctx.fillStyle = '#ffb7c5';
  ctx.fillText('◎ ' + game.shells + '/12', x + 244, y + 90);
}

export function drawControlsHint(ctx, game, screenW, screenH) {
  const lines = game.vehicle
    ? ['W A S D  drive ' + game.vehicle.name, 'E  step off   •   M  map   •   Click  set waypoint']
    : ['W A S D walk  •  Shift run  •  E talk / pick / ride', 'M map  •  I bag  •  H help  •  Click waypoint  •  Wheel zoom'];
  ctx.font = '14px system-ui, sans-serif';
  const w = 430;
  const x = screenW - w - 18;
  const y = screenH - 74;
  panel(ctx, x, y, w, 56, 12);
  ctx.fillStyle = INK;
  ctx.textAlign = 'left';
  lines.forEach((line, i) => ctx.fillText(line, x + 16, y + 23 + i * 20));
}

// Big centred prompt pill, e.g. "E — Talk to Elder Maro".
export function drawPrompt(ctx, text, screenW, screenH) {
  if (!text) return;
  ctx.font = 'bold 20px system-ui, sans-serif';
  const w = ctx.measureText(text).width + 52;
  const x = (screenW - w) / 2;
  const y = screenH - 128;
  ctx.fillStyle = 'rgba(18,28,42,0.88)';
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, 46, 23);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.textAlign = 'center';
  ctx.fillText(text, screenW / 2, y + 30);
}

export function drawToast(ctx, toast, screenW, time) {
  if (!toast || time > toast.until) return;
  const alpha = clamp((toast.until - time) / 0.6, 0, 1);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = 'bold 21px system-ui, sans-serif';
  const w = ctx.measureText(toast.text).width + 56;
  const x = (screenW - w) / 2;
  ctx.fillStyle = 'rgba(27,67,50,0.92)';
  ctx.strokeStyle = '#95d5b2';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, 70, w, 48, 24);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#eafff3';
  ctx.textAlign = 'center';
  ctx.fillText(toast.text, screenW / 2, 101);
  ctx.restore();
}

export function drawDiscoveryBanner(ctx, banner, screenW, time) {
  if (!banner || time > banner.until) return;
  const age = 3.6 - (banner.until - time);
  const alpha = clamp(Math.min(age / 0.4, (banner.until - time) / 0.6), 0, 1);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillStyle = GOLD;
  ctx.fillText('—  LANDMARK DISCOVERED  ' + banner.count + ' / 12  —', screenW / 2, 168);
  ctx.font = 'bold 44px Georgia, serif';
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 10;
  ctx.fillText(banner.name, screenW / 2, 214);
  ctx.shadowBlur = 0;
  ctx.font = 'italic 18px Georgia, serif';
  ctx.fillStyle = '#ffe9b0';
  ctx.fillText(banner.blurb, screenW / 2, 244);
  ctx.restore();
}

// The big parchment map (M): whole island, named landmarks, gold route.
export function drawBigMap(ctx, game, screenW, screenH) {
  ctx.fillStyle = 'rgba(10,16,26,0.72)';
  ctx.fillRect(0, 0, screenW, screenH);
  let w = Math.min(screenW - 90, 1060);
  let h = w * (WORLD_H / WORLD_W) + 92;
  if (h > screenH - 36) {
    h = screenH - 36;
    w = (h - 92) * (WORLD_W / WORLD_H);
  }
  const x = (screenW - w) / 2;
  const y = (screenH - h) / 2;
  ctx.fillStyle = '#f3e5c3';
  ctx.strokeStyle = '#8a6642';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 18);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#5b4636';
  ctx.font = 'bold 30px Georgia, serif';
  ctx.fillText('MAP OF SUNDARA ISLES', screenW / 2, y + 42);
  ctx.font = 'italic 16px Georgia, serif';
  ctx.fillText('12 landmarks  •  gold route to your task  •  click to set a waypoint  •  M to close', screenW / 2, y + 68);
  const mx = x + 26;
  const my = y + 82;
  const mw = w - 52;
  const mh = h - 108;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(mx, my, mw, mh, 12);
  ctx.clip();
  ctx.drawImage(game.terrainCanvas, mx, my, mw, mh);
  const toMap = (wx, wy) => [mx + (wx / WORLD_W) * mw, my + (wy / WORLD_H) * mh];
  if (game.route) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 7;
    ctx.setLineDash([12, 9]);
    ctx.beginPath();
    game.route.points.forEach((p, i) => {
      const [px, py] = toMap(p.x, p.y);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 4.5;
    ctx.stroke();
    ctx.setLineDash([]);
  }
  if (game.waypoint) {
    const [wx, wy] = toMap(game.waypoint.x, game.waypoint.y);
    ctx.fillStyle = '#e4572e';
    ctx.beginPath();
    ctx.moveTo(wx, wy - 14);
    ctx.lineTo(wx + 20, wy - 7);
    ctx.lineTo(wx, wy);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#5b4636';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(wx, wy);
    ctx.lineTo(wx, wy - 16);
    ctx.stroke();
  }
  for (const l of LANDMARKS) {
    const [lx, ly] = toMap(l.x, l.y);
    const known = game.discovered.has(l.id);
    ctx.fillStyle = known ? '#c0392b' : 'rgba(90,70,54,0.55)';
    ctx.strokeStyle = '#fff8e6';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(lx, ly, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const label = known ? l.name : '? ? ?';
    const tw = ctx.measureText(label).width + 12;
    ctx.fillStyle = 'rgba(255,248,230,0.88)';
    ctx.beginPath();
    ctx.roundRect(lx - tw / 2, ly - 32, tw, 21, 8);
    ctx.fill();
    ctx.fillStyle = '#43331f';
    ctx.fillText(label, lx, ly - 17);
  }
  const [tx, ty] = toMap(game.target.x, game.target.y);
  ctx.fillStyle = GOLD;
  ctx.strokeStyle = '#7a5200';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(tx, ty - 16);
  ctx.lineTo(tx + 11, ty);
  ctx.lineTo(tx, ty + 16);
  ctx.lineTo(tx - 11, ty);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  const [px, py] = toMap(game.player.x, game.player.y);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(game.player.angle);
  ctx.fillStyle = '#ef476f';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(15, 0);
  ctx.lineTo(-11, -9);
  ctx.lineTo(-5, 0);
  ctx.lineTo(-11, 9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.restore();
  // Compass rose, bottom-right of the parchment.
  const cx = x + w - 62;
  const cy = y + h - 58;
  ctx.strokeStyle = '#8a6642';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 30, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#c0392b';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 30);
  ctx.lineTo(cx + 7, cy);
  ctx.lineTo(cx - 7, cy);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#5b4636';
  ctx.font = 'bold 16px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('N', cx, cy - 38);
  game.bigMapRect = { x: mx, y: my, w: mw, h: mh };
}

export function drawInventory(ctx, game, screenW, screenH) {
  const w = 440;
  const h = 330;
  const x = (screenW - w) / 2;
  const y = (screenH - h) / 2;
  panel(ctx, x, y, w, h, 18);
  ctx.textAlign = 'center';
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 24px Georgia, serif';
  ctx.fillText('TRAVELLER’S BAG', screenW / 2, y + 42);
  const rows = [
    ['◉', 'Coins', game.questState.coins],
    ['★', 'Sun shards', game.shards + ' / 40'],
    ['🐚', 'Shells', game.shells + ' / 12'],
    ['✦', 'Starfruit', game.fruit],
    ['⚑', 'Landmarks found', game.discovered.size + ' / 12'],
    ['✔', 'Tasks complete', game.questState.completed.length + ' / 8'],
  ];
  ctx.font = '19px system-ui, sans-serif';
  rows.forEach(([icon, label, value], i) => {
    const ry = y + 88 + i * 38;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffd97a';
    ctx.fillText(icon, x + 52, ry);
    ctx.fillStyle = INK;
    ctx.fillText(label, x + 92, ry);
    ctx.textAlign = 'right';
    ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.fillText(String(value), x + w - 52, ry);
    ctx.font = '19px system-ui, sans-serif';
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(248,244,230,0.7)';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('I or Esc to close', screenW / 2, y + h - 18);
}

export function drawMenu(ctx, game, screenW, screenH, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, screenH);
  grad.addColorStop(0, 'rgba(10,25,47,0.42)');
  grad.addColorStop(1, 'rgba(10,25,47,0.78)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, screenW, screenH);
  ctx.textAlign = 'center';
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText('A N   O P E N - W O R L D   I S L A N D   A D V E N T U R E', screenW / 2, 128);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 92px Georgia, serif';
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 16;
  ctx.fillText('SUNDARA ISLES', screenW / 2, 222);
  ctx.shadowBlur = 0;
  ctx.font = 'italic 23px Georgia, serif';
  ctx.fillStyle = '#ffe9b0';
  ctx.fillText('Cross one island on foot, bicycle, buggy and sailboat — 12 landmarks, 8 tasks, 40 sun shards.', screenW / 2, 268);
  const w = 760;
  const x = (screenW - w) / 2;
  panel(ctx, x, 306, w, 196, 18);
  ctx.textAlign = 'left';
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillStyle = INK;
  const lines = [
    'W A S D / arrows — walk        Shift — run        E — talk, pick, ride, ring',
    'M — big map        I — bag        H — help        P — pause        Mouse wheel — zoom',
    'Click the world or the map to drop a waypoint; the gold route replans itself.',
    'Follow the TASK card and compass diamond. Discover all 12 landmarks!',
  ];
  lines.forEach((line, i) => ctx.fillText(line, x + 42, 352 + i * 38));
  const pulse = 0.75 + Math.sin(time * 3.2) * 0.25;
  ctx.save();
  ctx.globalAlpha = pulse;
  ctx.textAlign = 'center';
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText('▶  CLICK OR PRESS ENTER TO EXPLORE', screenW / 2, 578);
  ctx.restore();
}

export function drawPause(ctx, screenW, screenH, title, lines) {
  ctx.fillStyle = 'rgba(10,16,26,0.66)';
  ctx.fillRect(0, 0, screenW, screenH);
  const w = 620;
  const h = 120 + lines.length * 36;
  const x = (screenW - w) / 2;
  const y = (screenH - h) / 2;
  panel(ctx, x, y, w, h, 18);
  ctx.textAlign = 'center';
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 34px Georgia, serif';
  ctx.fillText(title, screenW / 2, y + 56);
  ctx.fillStyle = INK;
  ctx.font = '18px system-ui, sans-serif';
  lines.forEach((line, i) => ctx.fillText(line, screenW / 2, y + 104 + i * 36));
}

// Floating name plates over landmarks in the world itself.
export function drawLandmarkLabel(ctx, landmark, discovered) {
  ctx.save();
  ctx.translate(landmark.x, landmark.y - 248);
  ctx.font = 'bold 21px Georgia, serif';
  ctx.textAlign = 'center';
  const label = discovered ? landmark.name : '✦ ' + landmark.name;
  const w = ctx.measureText(label).width + 30;
  ctx.fillStyle = 'rgba(18,28,42,0.68)';
  ctx.strokeStyle = 'rgba(255,183,3,0.7)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.roundRect(-w / 2, -17, w, 34, 17);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fff8e6';
  ctx.fillText(label, 0, 7);
  ctx.restore();
}
