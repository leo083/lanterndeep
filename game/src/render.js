// Drawing the deep: raised stone walls with lit edges, wet floors, a
// lantern that pushes the dark back, and the stair's green beacon so the
// way out is always worth finding. Only charted water is drawn in full —
// the rest is honest darkness, and the chart fills as you go.

import { TILE, VIEW_W, VIEW_H, PALETTE, DEPTH_TINTS } from './config.js';
import { cellIndex, DIR_LIST } from './maze.js';
import { isCracked } from './world.js';
import { lanternRadius } from './player.js';

const particles = [];
let shake = 0;

export function burst(x, y, colour, count, speed) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const v = (speed || 1.6) * (0.35 + Math.random() * 0.85);
    particles.push({
      x, y,
      vx: Math.cos(angle) * v,
      vy: Math.sin(angle) * v - 0.7,
      life: 0.55 + Math.random() * 0.6,
      age: 0,
      colour,
      size: 1.6 + Math.random() * 2.6,
    });
  }
}

export function addShake(amount) { shake = Math.min(9, shake + amount); }

export function cameraFor(player, world) {
  const focusX = (player.px + 0.5) * TILE;
  const focusY = (player.py + 0.5) * TILE;
  const worldW = world.cols * TILE;
  const worldH = world.rows * TILE;
  // Bias the view left so the chart panel on the right never hides the
  // cartographer, and clamp so small depths sit centred in the frame.
  let camX = focusX - (VIEW_W - 320) / 2;
  let camY = focusY - VIEW_H / 2;
  camX = worldW <= VIEW_W ? (worldW - VIEW_W) / 2
    : Math.max(-40, Math.min(worldW - VIEW_W + 40, camX));
  camY = worldH <= VIEW_H ? (worldH - VIEW_H) / 2
    : Math.max(-40, Math.min(worldH - VIEW_H + 40, camY));
  return { camX, camY };
}

export function screenToCell(px, py, cam) {
  return {
    x: Math.floor((px + cam.camX) / TILE),
    y: Math.floor((py + cam.camY) / TILE),
  };
}

export function drawScene(ctx, state, dt) {
  const { world, player, time } = state;
  const cam = cameraFor(player, world);
  if (shake > 0.1) {
    cam.camX += (Math.random() - 0.5) * shake;
    cam.camY += (Math.random() - 0.5) * shake;
    shake *= Math.pow(0.0015, dt);
  } else shake = 0;

  ctx.fillStyle = DEPTH_TINTS[world.index] || PALETTE.deep;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawBackdrop(ctx, world, cam, time);

  const x0 = Math.max(0, Math.floor(cam.camX / TILE) - 1);
  const y0 = Math.max(0, Math.floor(cam.camY / TILE) - 1);
  const x1 = Math.min(world.cols - 1, Math.ceil((cam.camX + VIEW_W) / TILE) + 1);
  const y1 = Math.min(world.rows - 1, Math.ceil((cam.camY + VIEW_H) / TILE) + 1);
  const radius = lanternRadius(player);

  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) drawFloor(ctx, world, x, y, cam, time);
  }
  drawChalk(ctx, world, cam);
  drawRoute(ctx, player, cam, time);
  drawItems(ctx, world, cam, time);
  drawExit(ctx, world, cam, time);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) drawWalls(ctx, world, x, y, cam);
  }
  drawGates(ctx, world, cam, time);
  for (const warden of world.wardens) drawWarden(ctx, world, warden, cam, time);
  drawPlayer(ctx, player, cam, time);
  drawDarkness(ctx, world, player, cam, radius, x0, y0, x1, y1);
  drawParticles(ctx, cam, dt);
  if (player.compassT > 0) drawCompass(ctx, world, player, cam, time);
  return cam;
}

function cellLight(world, player, x, y, radius) {
  const dx = x - player.px;
  const dy = y - player.py;
  const d = Math.sqrt(dx * dx + dy * dy);
  return Math.max(0, 1 - d / (radius + 1.6));
}

function drawBackdrop(ctx, world, cam, time) {
  // Faint caustic shimmer far below the maze floor.
  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.fillStyle = '#2e7d8c';
  for (let i = 0; i < 26; i++) {
    const bx = ((i * 373.7 - cam.camX * 0.35) % (VIEW_W + 240)) - 120;
    const by = ((i * 211.3 - cam.camY * 0.35) % (VIEW_H + 240)) - 120
      + Math.sin(time * 0.6 + i) * 9;
    ctx.beginPath();
    ctx.ellipse(bx, by, 90 + (i % 5) * 26, 16 + (i % 3) * 7, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawFloor(ctx, world, x, y, cam, time) {
  const sx = x * TILE - cam.camX;
  const sy = y * TILE - cam.camY;
  const charted = world.charted[cellIndex(world.cols, x, y)];
  if (!charted) {
    ctx.fillStyle = '#050d14';
    ctx.fillRect(sx, sy, TILE, TILE);
    return;
  }
  const checker = (x + y) % 2 === 0;
  ctx.fillStyle = checker ? PALETTE.floorA : PALETTE.floorB;
  ctx.fillRect(sx, sy, TILE, TILE);
  // Wet sheen and the odd puddle glint, fixed per cell so it never swims.
  const hash = ((x * 73856093) ^ (y * 19349663)) >>> 0;
  if (hash % 5 === 0) {
    ctx.save();
    ctx.globalAlpha = 0.20 + 0.08 * Math.sin(time * 1.7 + hash % 7);
    ctx.fillStyle = PALETTE.floorWet;
    ctx.beginPath();
    ctx.ellipse(sx + TILE / 2, sy + TILE * 0.62, TILE * 0.34, TILE * 0.15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.strokeStyle = 'rgba(6, 20, 26, 0.55)';
  ctx.lineWidth = 1;
  ctx.strokeRect(sx + 0.5, sy + 0.5, TILE - 1, TILE - 1);
}

function drawWalls(ctx, world, x, y, cam) {
  if (!world.charted[cellIndex(world.cols, x, y)]) return;
  const sx = x * TILE - cam.camX;
  const sy = y * TILE - cam.camY;
  const w = world.walls[cellIndex(world.cols, x, y)];
  const thick = 9;
  for (const d of DIR_LIST) {
    if ((w & d.bit) === 0) continue;
    const cracked = isCracked(world, x, y, d.bit);
    ctx.fillStyle = cracked ? PALETTE.cracked : PALETTE.wallFace;
    if (d.bit === 1) ctx.fillRect(sx - 2, sy - thick / 2, TILE + 4, thick);
    if (d.bit === 4) ctx.fillRect(sx - 2, sy + TILE - thick / 2, TILE + 4, thick);
    if (d.bit === 8) ctx.fillRect(sx - thick / 2, sy - 2, thick, TILE + 4);
    if (d.bit === 2) ctx.fillRect(sx + TILE - thick / 2, sy - 2, thick, TILE + 4);
    // Lit top edge so corridors read at a glance.
    ctx.fillStyle = cracked ? '#c9a166' : PALETTE.wallTop;
    if (d.bit === 1) ctx.fillRect(sx - 2, sy - thick / 2, TILE + 4, 3);
    if (d.bit === 4) ctx.fillRect(sx - 2, sy + TILE - thick / 2, TILE + 4, 3);
    if (d.bit === 8) ctx.fillRect(sx - thick / 2, sy - 2, 3, TILE + 4);
    if (d.bit === 2) ctx.fillRect(sx + TILE - thick / 2, sy - 2, 3, TILE + 4);
    if (cracked) drawCracks(ctx, sx, sy, d.bit);
  }
}

function drawCracks(ctx, sx, sy, bit) {
  ctx.save();
  ctx.strokeStyle = 'rgba(40, 26, 12, 0.85)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  if (bit === 1 || bit === 4) {
    const cy = bit === 1 ? sy : sy + TILE;
    ctx.moveTo(sx + 6, cy - 3);
    ctx.lineTo(sx + 13, cy + 2);
    ctx.lineTo(sx + 19, cy - 3);
    ctx.lineTo(sx + 27, cy + 3);
  } else {
    const cx = bit === 8 ? sx : sx + TILE;
    ctx.moveTo(cx - 3, sy + 6);
    ctx.lineTo(cx + 2, sy + 13);
    ctx.lineTo(cx - 3, sy + 20);
    ctx.lineTo(cx + 3, sy + 28);
  }
  ctx.stroke();
  ctx.restore();
}

function drawChalk(ctx, world, cam) {
  ctx.save();
  ctx.strokeStyle = PALETTE.chalk;
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  for (const i of world.chalk.keys()) {
    const x = i % world.cols;
    const y = Math.floor(i / world.cols);
    if (!world.charted[i]) continue;
    const cx = (x + 0.5) * TILE - cam.camX;
    const cy = (y + 0.5) * TILE - cam.camY;
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.moveTo(cx - 7, cy - 7); ctx.lineTo(cx + 7, cy + 7);
    ctx.moveTo(cx + 7, cy - 7); ctx.lineTo(cx - 7, cy + 7);
    ctx.stroke();
    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    ctx.arc(cx, cy, 12, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawRoute(ctx, player, cam, time) {
  if (!player.queue || player.queue.length === 0) return;
  ctx.save();
  player.queue.forEach((cell, i) => {
    const cx = (cell.x + 0.5) * TILE - cam.camX;
    const cy = (cell.y + 0.5) * TILE - cam.camY;
    ctx.globalAlpha = 0.35 + 0.4 * Math.abs(Math.sin(time * 4 - i * 0.55));
    ctx.fillStyle = PALETTE.lantern;
    ctx.beginPath();
    ctx.arc(cx, cy, 3.2, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.restore();
}

function glowDot(ctx, cx, cy, r, colour, alpha) {
  const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
  grad.addColorStop(0, colour);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawItems(ctx, world, cam, time) {
  const visible = (item) => world.charted[cellIndex(world.cols, item.x, item.y)];
  for (const shard of world.shards) {
    if (shard.taken || !visible(shard)) continue;
    const cx = (shard.x + 0.5) * TILE - cam.camX;
    const cy = (shard.y + 0.5) * TILE - cam.camY + Math.sin(time * 2.4 + shard.bob) * 2.5;
    glowDot(ctx, cx, cy, 22, PALETTE.shard, 0.35);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.sin(time * 1.8 + shard.bob) * 0.35);
    ctx.fillStyle = PALETTE.shard;
    ctx.beginPath();
    ctx.moveTo(0, -10); ctx.lineTo(6, 0); ctx.lineTo(0, 10); ctx.lineTo(-6, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.moveTo(0, -10); ctx.lineTo(6, 0); ctx.lineTo(0, 0); ctx.lineTo(-6, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  for (const key of world.keys) {
    if (key.taken || !visible(key)) continue;
    const cx = (key.x + 0.5) * TILE - cam.camX;
    const cy = (key.y + 0.5) * TILE - cam.camY + Math.sin(time * 2.1 + key.bob) * 2;
    glowDot(ctx, cx, cy, 26, PALETTE.key, 0.4);
    ctx.save();
    ctx.strokeStyle = PALETTE.key;
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.arc(cx - 6, cy, 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx, cy); ctx.lineTo(cx + 13, cy);
    ctx.moveTo(cx + 9, cy); ctx.lineTo(cx + 9, cy + 6);
    ctx.moveTo(cx + 13, cy); ctx.lineTo(cx + 13, cy + 7);
    ctx.stroke();
    ctx.restore();
  }
  for (const flask of world.flasks) {
    if (flask.taken || !visible(flask)) continue;
    const cx = (flask.x + 0.5) * TILE - cam.camX;
    const cy = (flask.y + 0.5) * TILE - cam.camY + Math.sin(time * 2.2 + flask.bob) * 2;
    glowDot(ctx, cx, cy, 24, PALETTE.flask, 0.38);
    ctx.save();
    ctx.fillStyle = PALETTE.flask;
    ctx.beginPath();
    ctx.moveTo(cx - 3, cy - 11);
    ctx.lineTo(cx + 3, cy - 11);
    ctx.lineTo(cx + 3, cy - 5);
    ctx.quadraticCurveTo(cx + 9, cy - 1, cx + 8, cy + 6);
    ctx.quadraticCurveTo(cx + 7, cy + 11, cx, cy + 11);
    ctx.quadraticCurveTo(cx - 7, cy + 11, cx - 8, cy + 6);
    ctx.quadraticCurveTo(cx - 9, cy - 1, cx - 3, cy - 5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 243, 207, 0.9)';
    ctx.beginPath();
    ctx.arc(cx, cy + 3, 3.4 + Math.sin(time * 5 + flask.bob) * 0.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  for (const pick of world.pickItems) {
    if (pick.taken || !visible(pick)) continue;
    const cx = (pick.x + 0.5) * TILE - cam.camX;
    const cy = (pick.y + 0.5) * TILE - cam.camY + Math.sin(time * 2 + pick.bob) * 2;
    glowDot(ctx, cx, cy, 22, PALETTE.pick, 0.3);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.6);
    ctx.strokeStyle = '#a9743f';
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.moveTo(0, -4); ctx.lineTo(0, 12);
    ctx.stroke();
    ctx.strokeStyle = PALETTE.pick;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(-11, -9);
    ctx.quadraticCurveTo(0, -15, 11, -9);
    ctx.stroke();
    ctx.restore();
  }
}

function drawExit(ctx, world, cam, time) {
  const { exit } = world;
  if (!world.charted[cellIndex(world.cols, exit.x, exit.y)]) return;
  const sx = exit.x * TILE - cam.camX;
  const sy = exit.y * TILE - cam.camY;
  const cx = sx + TILE / 2;
  const cy = sy + TILE / 2;
  const pulse = 0.5 + 0.5 * Math.sin(time * 2.6);
  glowDot(ctx, cx, cy, 58 + pulse * 16, PALETTE.exit, 0.5);
  // Beacon shaft so the stair reads from across the charted water.
  const grad = ctx.createLinearGradient(cx, cy - 120, cx, cy);
  grad.addColorStop(0, 'rgba(125, 240, 200, 0)');
  grad.addColorStop(1, 'rgba(125, 240, 200, 0.35)');
  ctx.fillStyle = grad;
  ctx.fillRect(cx - 7, cy - 120, 14, 120);
  // Descending steps.
  for (let i = 0; i < 4; i++) {
    const inset = 3 + i * 3.4;
    ctx.fillStyle = i % 2 === 0 ? '#1d5c4c' : '#27755f';
    ctx.fillRect(sx + inset, sy + 5 + i * 6.4, TILE - inset * 2, 5.4);
  }
  ctx.strokeStyle = PALETTE.exit;
  ctx.lineWidth = 2.2;
  ctx.strokeRect(sx + 2.5, sy + 2.5, TILE - 5, TILE - 5);
  ctx.fillStyle = PALETTE.exit;
  ctx.font = '700 11px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(world.index >= 4 ? 'HEART DOOR' : 'STAIR DOWN', cx, sy - 8);
}

function drawGates(ctx, world, cam, time) {
  for (const gate of world.gates) {
    if (!world.charted[cellIndex(world.cols, gate.x, gate.y)]) continue;
    const sx = gate.x * TILE - cam.camX;
    const sy = gate.y * TILE - cam.camY;
    if (gate.rattle > 0) gate.rattle = Math.max(0, gate.rattle - 0.04);
    const jiggle = gate.rattle > 0 ? Math.sin(time * 70) * 1.6 * gate.rattle : 0;
    ctx.save();
    ctx.translate(jiggle, 0);
    if (gate.open) {
      ctx.fillStyle = 'rgba(176, 138, 62, 0.30)';
      ctx.fillRect(sx + 2, sy + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = PALETTE.gateDark;
      ctx.lineWidth = 2;
      ctx.strokeRect(sx + 3, sy + 3, TILE - 6, TILE - 6);
    } else {
      ctx.fillStyle = '#3a2c12';
      ctx.fillRect(sx + 1, sy + 1, TILE - 2, TILE - 2);
      ctx.strokeStyle = PALETTE.gate;
      ctx.lineWidth = 3;
      for (let i = 0; i < 4; i++) {
        const bx = sx + 6 + i * 7.4;
        ctx.beginPath();
        ctx.moveTo(bx, sy + 3);
        ctx.lineTo(bx, sy + TILE - 3);
        ctx.stroke();
      }
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(sx + 2, sy + TILE / 2);
      ctx.lineTo(sx + TILE - 2, sy + TILE / 2);
      ctx.stroke();
      // The lock: a brass ring waiting for its key.
      ctx.fillStyle = PALETTE.key;
      ctx.beginPath();
      ctx.arc(sx + TILE / 2, sy + TILE / 2, 6.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3a2c12';
      ctx.beginPath();
      ctx.arc(sx + TILE / 2, sy + TILE / 2 - 1, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(sx + TILE / 2 - 1.2, sy + TILE / 2, 2.4, 4.4);
    }
    ctx.restore();
  }
}

function drawWarden(ctx, world, warden, cam, time) {
  if (!world.charted[cellIndex(world.cols, warden.x, warden.y)]) return;
  const cx = (warden.px + 0.5) * TILE - cam.camX;
  const cy = (warden.py + 0.5) * TILE - cam.camY + Math.sin(warden.phase) * 3;
  glowDot(ctx, cx, cy, 40, PALETTE.warden, warden.alert > 0 ? 0.5 : 0.3);
  ctx.save();
  ctx.translate(cx, cy);
  // Tattered cloak.
  ctx.fillStyle = '#4a2438';
  ctx.beginPath();
  ctx.moveTo(0, -15);
  ctx.quadraticCurveTo(13, -12, 12, 4);
  for (let i = 0; i < 5; i++) {
    const px = 12 - i * 6;
    ctx.lineTo(px - 3, 13 + Math.sin(time * 3.4 + i * 1.7 + warden.phase) * 3);
    ctx.lineTo(px - 6, 5);
  }
  ctx.quadraticCurveTo(-13, -12, 0, -15);
  ctx.fill();
  ctx.fillStyle = '#5d2d46';
  ctx.beginPath();
  ctx.arc(0, -8, 8.5, Math.PI, 0);
  ctx.fill();
  // Eyes: two pale points that brighten when the lantern is near.
  ctx.fillStyle = PALETTE.wardenEye;
  const eyeR = warden.alert > 0 ? 2.5 : 1.8;
  ctx.beginPath();
  ctx.arc(-3.4, -7, eyeR, 0, Math.PI * 2);
  ctx.arc(3.4, -7, eyeR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPlayer(ctx, player, cam, time) {
  let cx = (player.px + 0.5) * TILE - cam.camX;
  let cy = (player.py + 0.5) * TILE - cam.camY;
  if (player.bumpT > 0) {
    const k = Math.sin(player.bumpT * Math.PI) * 5;
    cx += player.bumpDir.dx * k;
    cy += player.bumpDir.dy * k;
  }
  const walking = player.moveT < 1;
  const bob = walking ? Math.abs(Math.sin(time * 13)) * 2.2 : Math.sin(time * 2.2) * 0.8;
  // Shadow.
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 13, 11, 4.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.translate(cx, cy - bob);
  // Oilskin coat.
  ctx.fillStyle = '#c98a2d';
  ctx.beginPath();
  ctx.moveTo(0, -13);
  ctx.quadraticCurveTo(10, -10, 9, 6);
  ctx.lineTo(6, 14);
  ctx.lineTo(-6, 14);
  ctx.lineTo(-9, 6);
  ctx.quadraticCurveTo(-10, -10, 0, -13);
  ctx.fill();
  ctx.fillStyle = '#a96f1f';
  ctx.fillRect(-7, 3, 14, 3);
  // Head and sou'wester hat.
  ctx.fillStyle = '#e8b98d';
  ctx.beginPath();
  ctx.arc(0, -12, 6.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8a5a16';
  ctx.beginPath();
  ctx.ellipse(0, -15.5, 10.5, 3.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, -15.5, 6.2, Math.PI, 0);
  ctx.fill();
  // The lantern, held toward the facing side.
  const lx = player.facing.dx * 13 + (player.facing.dx === 0 ? 11 : 0);
  const ly = 2 + player.facing.dy * 7;
  ctx.strokeStyle = '#5c431a';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(player.facing.dx * 6, -2);
  ctx.lineTo(lx, ly - 6);
  ctx.stroke();
  glowDot(ctx, lx, ly, 34, PALETTE.lantern, 0.75);
  ctx.fillStyle = '#3a2c12';
  ctx.fillRect(lx - 4.6, ly - 6.4, 9.2, 12);
  ctx.fillStyle = PALETTE.lanternCore;
  const flicker = 0.85 + 0.15 * Math.sin(time * 11) * Math.sin(time * 5.3);
  ctx.globalAlpha = flicker;
  ctx.fillRect(lx - 3, ly - 4.4, 6, 8.4);
  ctx.globalAlpha = 1;
  ctx.restore();
}

function drawDarkness(ctx, world, player, cam, radius, x0, y0, x1, y1) {
  // Charted-but-far water dims; uncharted water is already near-black.
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (!world.charted[cellIndex(world.cols, x, y)]) continue;
      const light = cellLight(world, player, x, y, radius);
      const alpha = 0.62 * (1 - light);
      if (alpha <= 0.02) continue;
      ctx.fillStyle = 'rgba(3, 10, 16, ' + alpha.toFixed(3) + ')';
      ctx.fillRect(x * TILE - cam.camX - 1, y * TILE - cam.camY - 1, TILE + 2, TILE + 2);
    }
  }
  // Warm lantern halo over everything.
  const cx = (player.px + 0.5) * TILE - cam.camX;
  const cy = (player.py + 0.5) * TILE - cam.camY;
  const haloR = radius * TILE * 1.25;
  const grad = ctx.createRadialGradient(cx, cy, TILE * 0.4, cx, cy, haloR);
  grad.addColorStop(0, 'rgba(255, 217, 138, 0.20)');
  grad.addColorStop(0.55, 'rgba(255, 190, 110, 0.07)');
  grad.addColorStop(1, 'rgba(255, 190, 110, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(cx - haloR, cy - haloR, haloR * 2, haloR * 2);
  // Vignette.
  const vig = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.42,
    VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.95);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(2, 8, 12, 0.55)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

function drawParticles(ctx, cam, dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.age += dt;
    if (p.age >= p.life) { particles.splice(i, 1); continue; }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 2.6 * dt;
    const sx = (p.x + 0.5) * TILE - cam.camX;
    const sy = (p.y + 0.5) * TILE - cam.camY;
    ctx.save();
    ctx.globalAlpha = 1 - p.age / p.life;
    ctx.fillStyle = p.colour;
    ctx.beginPath();
    ctx.arc(sx, sy, p.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawCompass(ctx, world, player, cam, time) {
  const px = (player.px + 0.5) * TILE - cam.camX;
  const py = (player.py + 0.5) * TILE - cam.camY;
  const ex = (world.exit.x + 0.5) * TILE - cam.camX;
  const ey = (world.exit.y + 0.5) * TILE - cam.camY;
  const angle = Math.atan2(ey - py, ex - px);
  const fade = Math.min(1, player.compassT);
  ctx.save();
  ctx.globalAlpha = 0.85 * fade;
  ctx.strokeStyle = PALETTE.exit;
  ctx.setLineDash([7, 9]);
  ctx.lineDashOffset = -time * 46;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(px, py);
  ctx.lineTo(px + Math.cos(angle) * 150, py + Math.sin(angle) * 150);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.translate(px + Math.cos(angle) * 168, py + Math.sin(angle) * 168);
  ctx.rotate(angle);
  ctx.fillStyle = PALETTE.exit;
  ctx.beginPath();
  ctx.moveTo(14, 0); ctx.lineTo(-8, -8); ctx.lineTo(-3, 0); ctx.lineTo(-8, 8);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
