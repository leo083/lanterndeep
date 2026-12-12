// The cartographer: smooth cell-to-cell travel, a lantern that drinks oil,
// and the tools that change a route — pick, chalk, rope and compass pulse.

import { OIL_MAX, OIL_FLASK, STEP_MS } from './config.js';
import { cellIndex } from './maze.js';
import { isCracked, breakCracked, cellEnterable } from './world.js';

export function makePlayer(entrance) {
  return {
    x: entrance.x, y: entrance.y,       // logical cell
    px: entrance.x, py: entrance.y,     // drawn position, in cells
    fromX: entrance.x, fromY: entrance.y,
    moveT: 1,                            // 1 = arrived
    facing: { dx: 1, dy: 0 },
    queue: [],                           // click-to-walk route
    oil: OIL_MAX,
    keys: 0,
    picks: 0,
    shards: 0,
    steps: 0,
    bumpT: 0,
    bumpDir: { dx: 0, dy: 0 },
    stunT: 0,
    compassT: 0,                         // seconds the exit pulse stays lit
    ropeMark: null,                      // last chalk cell, for the rope
  };
}

export function resetForDepth(player, entrance) {
  player.x = entrance.x; player.y = entrance.y;
  player.px = entrance.x; player.py = entrance.y;
  player.fromX = entrance.x; player.fromY = entrance.y;
  player.moveT = 1;
  player.queue = [];
  player.keys = 0;
  player.ropeMark = null;
  player.stunT = 0;
  // Oil, picks and shards carry down with you; the deep does not refill
  // your lantern out of kindness.
}

// Try one step. Returns a small event word the main loop turns into sound
// and messages: 'step', 'bump', 'cracked', 'gate-shut', 'gate-open', 'stun'.
export function tryStep(player, world, dx, dy, events) {
  if (player.moveT < 1 || player.stunT > 0) return 'busy';
  player.facing = { dx, dy };
  const bit = dy === -1 ? 1 : dx === 1 ? 2 : dy === 1 ? 4 : 8;
  const nx = player.x + dx;
  const ny = player.y + dy;
  const wallHere = (world.walls[cellIndex(world.cols, player.x, player.y)] & bit) !== 0;
  if (wallHere) {
    if (isCracked(world, player.x, player.y, bit)) {
      events.push({ kind: 'cracked-near', x: nx, y: ny, bit });
      return bump(player, dx, dy, 'cracked');
    }
    return bump(player, dx, dy, 'bump');
  }
  const gate = world.gateAt(nx, ny);
  if (gate && !gate.open) {
    if (player.keys > 0) {
      player.keys--;
      gate.open = true;
      events.push({ kind: 'gate-open', x: nx, y: ny });
      return beginStep(player, nx, ny, 'gate-open');
    }
    gate.rattle = 1;
    events.push({ kind: 'gate-shut', x: nx, y: ny });
    return bump(player, dx, dy, 'gate-shut');
  }
  if (!cellEnterable(world, nx, ny)) return bump(player, dx, dy, 'bump');
  return beginStep(player, nx, ny, 'step');
}

function bump(player, dx, dy, word) {
  player.bumpT = 1;
  player.bumpDir = { dx, dy };
  player.queue = [];
  return word;
}

function beginStep(player, nx, ny, word) {
  player.fromX = player.x;
  player.fromY = player.y;
  player.x = nx;
  player.y = ny;
  player.moveT = 0;
  player.steps++;
  return word;
}

// Advance the drawn position; returns true on the frame a step lands.
export function updatePlayer(player, dt, stepMs) {
  let landed = false;
  if (player.moveT < 1) {
    player.moveT = Math.min(1, player.moveT + (dt * 1000) / (stepMs || STEP_MS));
    const t = easeOut(player.moveT);
    player.px = player.fromX + (player.x - player.fromX) * t;
    player.py = player.fromY + (player.y - player.fromY) * t;
    if (player.moveT >= 1) {
      player.px = player.x;
      player.py = player.y;
      landed = true;
    }
  }
  if (player.bumpT > 0) player.bumpT = Math.max(0, player.bumpT - dt * 5.5);
  if (player.stunT > 0) player.stunT = Math.max(0, player.stunT - dt);
  if (player.compassT > 0) player.compassT = Math.max(0, player.compassT - dt);
  return landed;
}

function easeOut(t) { return 1 - (1 - t) * (1 - t); }

// Space / the pick button: break the cracked wall you face, if you carry a
// pick. Returns 'broke', 'no-pick' or 'nothing'.
export function usePick(player, world, events) {
  const { dx, dy } = player.facing;
  const bit = dy === -1 ? 1 : dx === 1 ? 2 : dy === 1 ? 4 : 8;
  if (!isCracked(world, player.x, player.y, bit)) return 'nothing';
  if (player.picks <= 0) return 'no-pick';
  player.picks--;
  breakCracked(world, player.x, player.y, bit);
  events.push({ kind: 'wall-broke', x: player.x + dx, y: player.y + dy });
  return 'broke';
}

// Chalk: mark this cell and tie the rope to it. Rope: haul yourself back
// to the mark at a cost in seconds — the price of a wrong turning, paid
// honestly instead of walked twice.
export function chalkHere(player, world) {
  const i = cellIndex(world.cols, player.x, player.y);
  world.chalk.set(i, true);
  player.ropeMark = { x: player.x, y: player.y };
  return player.ropeMark;
}

export function ropeBack(player, world, events) {
  if (!player.ropeMark) return 'no-mark';
  if (player.ropeMark.x === player.x && player.ropeMark.y === player.y) return 'here';
  events.push({ kind: 'rope', fromX: player.x, fromY: player.y });
  player.x = player.ropeMark.x;
  player.y = player.ropeMark.y;
  player.px = player.x;
  player.py = player.y;
  player.fromX = player.x;
  player.fromY = player.y;
  player.moveT = 1;
  player.queue = [];
  player.stunT = Math.max(player.stunT, 0.35);
  return 'hauled';
}

// Compass pulse: spend one tideglass shard to light the stair's bearing
// for a few seconds. Knowledge, bought with treasure.
export function compassPulse(player, events) {
  if (player.shards <= 0) return 'no-shard';
  player.shards--;
  player.compassT = 4.5;
  events.push({ kind: 'compass' });
  return 'lit';
}

export function drinkFlask(player) {
  player.oil = Math.min(OIL_MAX, player.oil + OIL_FLASK);
}

export function lanternRadius(player) {
  const frac = Math.max(0, player.oil) / OIL_MAX;
  return 1.7 + frac * 3.1; // cells of clear sight; a dry lantern still glows a little
}
