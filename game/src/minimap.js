// The chart: a parchment-dark map in the side panel that fills in cell by
// cell as the lantern passes. Walls are inked only where charted, the stair
// glows once found, and the cartographer's dot never leaves the page.

import { PALETTE } from './config.js';
import { cellIndex, DIR_LIST } from './maze.js';

export function drawChart(canvas, world, player, time) {
  const ctx = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;
  ctx.fillStyle = '#0a1f28';
  ctx.fillRect(0, 0, W, H);

  const pad = 12;
  const cell = Math.min((W - pad * 2) / world.cols, (H - pad * 2) / world.rows);
  const ox = (W - cell * world.cols) / 2;
  const oy = (H - cell * world.rows) / 2;

  for (let y = 0; y < world.rows; y++) {
    for (let x = 0; x < world.cols; x++) {
      const i = cellIndex(world.cols, x, y);
      if (!world.charted[i]) continue;
      const sx = ox + x * cell;
      const sy = oy + y * cell;
      ctx.fillStyle = (x + y) % 2 === 0 ? '#1d4552' : '#214e5c';
      ctx.fillRect(sx, sy, cell, cell);
      const w = world.walls[i];
      ctx.strokeStyle = '#7fc4c9';
      ctx.lineWidth = Math.max(1, cell * 0.16);
      ctx.beginPath();
      for (const d of DIR_LIST) {
        if ((w & d.bit) === 0) continue;
        if (d.bit === 1) { ctx.moveTo(sx, sy); ctx.lineTo(sx + cell, sy); }
        if (d.bit === 4) { ctx.moveTo(sx, sy + cell); ctx.lineTo(sx + cell, sy + cell); }
        if (d.bit === 8) { ctx.moveTo(sx, sy); ctx.lineTo(sx, sy + cell); }
        if (d.bit === 2) { ctx.moveTo(sx + cell, sy); ctx.lineTo(sx + cell, sy + cell); }
      }
      ctx.stroke();
    }
  }

  const mark = (x, y, colour, r) => {
    if (!world.charted[cellIndex(world.cols, x, y)]) return;
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(ox + (x + 0.5) * cell, oy + (y + 0.5) * cell, r, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const shard of world.shards) if (!shard.taken) mark(shard.x, shard.y, PALETTE.shard, cell * 0.2);
  for (const key of world.keys) if (!key.taken) mark(key.x, key.y, PALETTE.key, cell * 0.3);
  for (const flask of world.flasks) if (!flask.taken) mark(flask.x, flask.y, PALETTE.flask, cell * 0.24);
  for (const gate of world.gates) {
    if (!gate.open) mark(gate.x, gate.y, PALETTE.gate, cell * 0.38);
  }
  for (const warden of world.wardens) mark(warden.x, warden.y, PALETTE.warden, cell * 0.3);
  for (const i of world.chalk.keys()) {
    mark(i % world.cols, Math.floor(i / world.cols), PALETTE.chalk, cell * 0.18);
  }

  // The stair, once charted, pulses so the eye finds the way out.
  const exitI = cellIndex(world.cols, world.exit.x, world.exit.y);
  if (world.charted[exitI]) {
    const ex = ox + (world.exit.x + 0.5) * cell;
    const ey = oy + (world.exit.y + 0.5) * cell;
    const pulse = 0.6 + 0.4 * Math.sin(time * 3.2);
    ctx.save();
    ctx.globalAlpha = 0.45 * pulse;
    ctx.fillStyle = PALETTE.exit;
    ctx.beginPath();
    ctx.arc(ex, ey, cell * 0.95, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = PALETTE.exit;
    ctx.fillRect(ex - cell * 0.32, ey - cell * 0.32, cell * 0.64, cell * 0.64);
  }

  // Entrance anchor and the cartographer.
  mark(world.entrance.x, world.entrance.y, '#c9a166', cell * 0.26);
  const px = ox + (player.px + 0.5) * cell;
  const py = oy + (player.py + 0.5) * cell;
  ctx.save();
  ctx.globalAlpha = 0.4;
  ctx.fillStyle = PALETTE.lantern;
  ctx.beginPath();
  ctx.arc(px, py, cell * 0.85, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = PALETTE.lanternCore;
  ctx.beginPath();
  ctx.arc(px, py, Math.max(2.4, cell * 0.34), 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#8a5a16';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.strokeStyle = 'rgba(125, 240, 200, 0.28)';
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, W - 1, H - 1);
}
