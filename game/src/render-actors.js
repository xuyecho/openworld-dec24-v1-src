// render-actors.js — everyone and everything that moves: the traveller
// with a walking cycle, fourteen villagers with name tags and speech
// bubbles, four rideable vehicles and the glowing pickups.

import { drawStar } from './render-world.js';

// A little 3/4-view person: shadow, swinging legs and arms, torso,
// head with hair or hat. `walkPhase` advances with distance travelled.
export function drawPerson(ctx, person, time) {
  const { x, y, angle, color, walkPhase, moving, isPlayer } = person;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(3, 16, 19, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  const swing = moving ? Math.sin(walkPhase) * 11 : 0;
  const bob = moving ? Math.abs(Math.sin(walkPhase)) * 3.5 : Math.sin(time * 2 + x * 0.01) * 1.2;
  const facing = Math.cos(angle) >= 0 ? 1 : -1;
  ctx.scale(facing, 1);
  ctx.translate(0, -bob);
  // Legs and boots.
  ctx.strokeStyle = '#3d405b';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -12);
  ctx.lineTo(swing, 12);
  ctx.moveTo(0, -12);
  ctx.lineTo(-swing, 12);
  ctx.stroke();
  // Backpack behind the torso (player only, sells "traveller").
  if (isPlayer) {
    ctx.fillStyle = '#bc6c25';
    ctx.beginPath();
    ctx.roundRect(-19, -44, 15, 27, 6);
    ctx.fill();
    ctx.fillStyle = '#dda15e';
    ctx.fillRect(-19, -44, 15, 8);
  }
  // Torso tunic with a belt.
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(-13, -46, 26, 36, 9);
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillRect(-13, -20, 26, 6);
  ctx.fillStyle = '#ffd60a';
  ctx.fillRect(-4, -20, 8, 6);
  // Arms swinging against the legs.
  ctx.strokeStyle = color;
  ctx.lineWidth = 7.5;
  ctx.beginPath();
  ctx.moveTo(9, -40);
  ctx.lineTo(13 - swing * 0.7, -16);
  ctx.moveTo(-9, -40);
  ctx.lineTo(-13 + swing * 0.7, -16);
  ctx.stroke();
  ctx.fillStyle = '#f2c49b';
  ctx.beginPath();
  ctx.arc(13 - swing * 0.7, -14, 5, 0, Math.PI * 2);
  ctx.arc(-13 + swing * 0.7, -14, 5, 0, Math.PI * 2);
  ctx.fill();
  // Head, hair and (for the player) a wide traveller hat.
  ctx.fillStyle = '#f2c49b';
  ctx.beginPath();
  ctx.arc(2, -58, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = person.hair || '#5b4636';
  ctx.beginPath();
  ctx.arc(0, -63, 13, Math.PI * 0.95, Math.PI * 2.05);
  ctx.fill();
  ctx.fillStyle = '#2b2d42';
  ctx.beginPath();
  ctx.arc(9, -57, 2.2, 0, Math.PI * 2);
  ctx.fill();
  if (isPlayer) {
    ctx.fillStyle = '#e9c46a';
    ctx.beginPath();
    ctx.ellipse(2, -68, 22, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(2, -68, 12, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#e4572e';
    ctx.fillRect(-10, -71, 24, 5);
  }
  ctx.restore();
}

// Villager with a floating name tag; quest givers carry a bobbing
// marker and, when close, a speech bubble with their current line.
export function drawVillager(ctx, villager, time, showBubble, marker) {
  drawPerson(ctx, villager, time);
  ctx.save();
  ctx.translate(villager.x, villager.y);
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const label = villager.name;
  const w = ctx.measureText(label).width + 18;
  ctx.fillStyle = 'rgba(20,26,38,0.72)';
  ctx.beginPath();
  ctx.roundRect(-w / 2, -104, w, 24, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillText(label, 0, -87);
  if (marker) {
    const bob = Math.sin(time * 4) * 5;
    ctx.fillStyle = marker === '!' ? '#ffb703' : '#8ecae6';
    ctx.beginPath();
    ctx.arc(26, -118 + bob, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1d3557';
    ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.fillText(marker, 26, -111 + bob);
  }
  if (showBubble && villager.line) {
    ctx.font = '16px system-ui, sans-serif';
    const text = villager.line;
    const bw = Math.min(330, ctx.measureText(text).width + 28);
    ctx.fillStyle = 'rgba(255,251,235,0.96)';
    ctx.strokeStyle = 'rgba(91,70,54,0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-bw / 2, -168, bw, 40, 12);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-8, -128);
    ctx.lineTo(0, -112);
    ctx.lineTo(10, -128);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#33302a';
    ctx.fillText(text, 0, -143);
  }
  ctx.restore();
}

// Vehicles: bicycle, buggy and sailboats, each drawn nose-first along
// its heading, with the rider seated when occupied.
export function drawVehicle(ctx, vehicle, time, rider) {
  const { x, y, angle, id, color, speedNow } = vehicle;
  ctx.save();
  ctx.translate(x, y);
  if (id === 'sailboat' || id === 'skiff') {
    const bob = Math.sin(time * 2 + x * 0.01) * 3;
    ctx.translate(0, bob);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.ellipse(0, 18, 78, 17, 0, 0, Math.PI * 2);
    ctx.fill();
    if (Math.abs(speedNow) > 30) {
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 4;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(-70 - i * 34, 12 - i * 7);
        ctx.lineTo(-30 - i * 34, 12 - i * 7);
        ctx.stroke();
      }
    }
    ctx.rotate(Math.sin(angle) * 0.12);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-72, 2);
    ctx.lineTo(76, 2);
    ctx.lineTo(48, 34);
    ctx.lineTo(-46, 34);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(-72, 2, 148, 8);
    ctx.strokeStyle = '#5b4636';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(0, 2);
    ctx.lineTo(0, -108);
    ctx.stroke();
    const billow = Math.sin(time * 2.4) * 8;
    ctx.fillStyle = '#faf3dd';
    ctx.beginPath();
    ctx.moveTo(4, -104);
    ctx.quadraticCurveTo(52 + billow, -58, 46, -6);
    ctx.lineTo(4, -6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#e4572e';
    ctx.beginPath();
    ctx.moveTo(0, -108);
    ctx.lineTo(34, -98);
    ctx.lineTo(0, -88);
    ctx.closePath();
    ctx.fill();
    if (rider) drawSeatedRider(ctx, rider, time, -34, -14);
  } else if (id === 'bicycle') {
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(4, 20, 52, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    const lean = Math.cos(angle) >= 0 ? 1 : -1;
    ctx.scale(lean, 1);
    const spin = time * Math.abs(speedNow) * 0.05;
    for (const wx of [-36, 38]) {
      ctx.strokeStyle = '#2b2d42';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(wx, 6, 19, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 2.5;
      for (let i = 0; i < 3; i++) {
        const a = spin + i * 2.09;
        ctx.beginPath();
        ctx.moveTo(wx - Math.cos(a) * 17, 6 - Math.sin(a) * 17);
        ctx.lineTo(wx + Math.cos(a) * 17, 6 + Math.sin(a) * 17);
        ctx.stroke();
      }
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-36, 6);
    ctx.lineTo(-6, -26);
    ctx.lineTo(30, -24);
    ctx.lineTo(38, 6);
    ctx.moveTo(-6, -26);
    ctx.lineTo(2, 6);
    ctx.lineTo(38, 6);
    ctx.stroke();
    ctx.fillStyle = '#5b4636';
    ctx.fillRect(-18, -34, 24, 7);
    ctx.strokeStyle = '#2b2d42';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(30, -24);
    ctx.lineTo(36, -42);
    ctx.moveTo(26, -44);
    ctx.lineTo(46, -44);
    ctx.stroke();
    if (rider) drawSeatedRider(ctx, rider, time, -2, -38);
  } else {
    // Port buggy: chunky little open-top car.
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(6, 26, 74, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    const lean = Math.cos(angle) >= 0 ? 1 : -1;
    ctx.scale(lean, 1);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(-66, -26, 132, 44, 16);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.roundRect(-66, -26, 132, 15, 8);
    ctx.fill();
    ctx.fillStyle = '#1d3557';
    ctx.beginPath();
    ctx.roundRect(-30, -52, 58, 32, 10);
    ctx.fill();
    ctx.fillStyle = '#a8dadc';
    ctx.fillRect(14, -48, 10, 24);
    for (const wx of [-42, 44]) {
      ctx.fillStyle = '#22223b';
      ctx.beginPath();
      ctx.arc(wx, 20, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ced4da';
      ctx.beginPath();
      ctx.arc(wx, 20, 7.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ffe66d';
    ctx.beginPath();
    ctx.arc(64, -10, 7, 0, Math.PI * 2);
    ctx.fill();
    if (rider) drawSeatedRider(ctx, rider, time, -4, -46);
  }
  ctx.restore();
}

function drawSeatedRider(ctx, rider, time, dx, dy) {
  ctx.save();
  ctx.translate(dx, dy);
  ctx.fillStyle = rider.color;
  ctx.beginPath();
  ctx.roundRect(-13, -30, 26, 34, 9);
  ctx.fill();
  ctx.fillStyle = '#f2c49b';
  ctx.beginPath();
  ctx.arc(2, -42, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e9c46a';
  ctx.beginPath();
  ctx.ellipse(2, -52, 22, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(2, -52, 12, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#e4572e';
  ctx.fillRect(-10, -55, 24, 5);
  ctx.restore();
}

// Glowing pickups: sun shards, shells and starfruit, each with a halo
// and a gentle bob so they read as "collect me" from far away.
export function drawPickup(ctx, pickup, time) {
  const bob = Math.sin(time * 3 + pickup.x * 0.02) * 5;
  ctx.save();
  ctx.translate(pickup.x, pickup.y + bob);
  const halo = ctx.createRadialGradient(0, 0, 2, 0, 0, 34);
  const tint = pickup.kind === 'shell' ? '255,183,197' : '255,214,10';
  halo.addColorStop(0, 'rgba(' + tint + ',0.55)');
  halo.addColorStop(1, 'rgba(' + tint + ',0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, Math.PI * 2);
  ctx.fill();
  if (pickup.kind === 'shard') {
    ctx.fillStyle = '#ffd60a';
    drawStar(ctx, 0, 0, 16, time);
    ctx.fillStyle = '#fff3b0';
    drawStar(ctx, 0, 0, 8, time);
  } else if (pickup.kind === 'shell') {
    ctx.fillStyle = '#ffb7c5';
    ctx.beginPath();
    ctx.arc(0, 4, 15, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#e56b8c';
    ctx.lineWidth = 2.5;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(0, 6);
      ctx.lineTo(i * 7, -9 + Math.abs(i) * 2);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = '#ffd60a';
    drawStar(ctx, 0, 0, 15, time);
    ctx.fillStyle = '#55a630';
    ctx.beginPath();
    ctx.ellipse(6, -13, 8, 4, 0.7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// Burst of sparks for pickups, bells and the festival finale.
export function drawParticles(ctx, particles) {
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}
