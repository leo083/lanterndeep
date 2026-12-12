// The drowned wardens: slow patrols between distant corners that drift
// toward lantern-light when it comes close. A touch does not end the run —
// it washes you back to the depth's entrance and the clock keeps the
// fifteen seconds, so being caught is a cost, not a wall.

import { bfsPath, bfsDistances, cellIndex } from './maze.js';
import { cellEnterable } from './world.js';

const WARDEN_STEP_MS = 340;
const SENSE_CELLS = 5;

export function updateWardens(world, player, dt, rng, events) {
  for (const w of world.wardens) {
    w.phase += dt * 2.2;
    if (w.alert > 0) w.alert = Math.max(0, w.alert - dt);
    if (w.moveT < 1) {
      w.moveT = Math.min(1, w.moveT + (dt * 1000) / WARDEN_STEP_MS);
      const t = w.moveT;
      w.px = w.fromX + (w.x - w.fromX) * t;
      w.py = w.fromY + (w.y - w.fromY) * t;
      continue;
    }
    if (w.wait > 0) { w.wait -= dt; continue; }
    if (w.path.length === 0) chooseRoute(world, w, player, rng);
    const next = w.path.shift();
    if (next) {
      w.fromX = w.x; w.fromY = w.y;
      w.x = next.x; w.y = next.y;
      w.moveT = 0;
    } else {
      w.wait = rng.range(0.4, 1.4);
    }
  }
  // The catch: same cell, or crossing paths head-on.
  for (const w of world.wardens) {
    const sameCell = w.x === player.x && w.y === player.y;
    const crossed = w.x === player.fromX && w.y === player.fromY
      && player.x === w.fromX && player.y === w.fromY && player.moveT < 1;
    if ((sameCell || crossed) && player.stunT <= 0) {
      events.push({ kind: 'caught', x: player.x, y: player.y });
      return true;
    }
  }
  return false;
}

function chooseRoute(world, warden, player, rng) {
  const passable = (x, y) => cellEnterable(world, x, y);
  const toPlayer = bfsPath(world.walls, world.cols, world.rows,
    warden.x, warden.y, player.x, player.y, passable);
  if (toPlayer && toPlayer.length > 0 && toPlayer.length <= SENSE_CELLS) {
    warden.alert = 1.2;
    warden.path = toPlayer.slice(0, 3); // a drift toward the light, not a hunt
    return;
  }
  const dist = bfsDistances(world.walls, world.cols, world.rows,
    warden.x, warden.y, passable);
  const far = [];
  for (let y = 0; y < world.rows; y++) {
    for (let x = 0; x < world.cols; x++) {
      const d = dist[cellIndex(world.cols, x, y)];
      if (d >= 8) far.push({ x, y, d });
    }
  }
  if (far.length === 0) return;
  const target = far[Math.floor(rng.next() * far.length)];
  const route = bfsPath(world.walls, world.cols, world.rows,
    warden.x, warden.y, target.x, target.y, passable);
  if (route) warden.path = route;
}

export function scatterWardens(world, rng) {
  for (const w of world.wardens) {
    w.path = [];
    w.wait = rng.range(0.8, 2.0);
    w.alert = 0;
  }
}
