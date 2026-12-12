// One depth of the labyrinth: its maze, stair, tide-gates and their keys,
// tideglass shards, oil flasks, picks, cracked walls and wardens.
// Stocking rule that keeps every depth solvable: keys always sit in water
// the player can reach with every gate still shut, and gates stand on the
// long road to the stair, so a key is a detour with a purpose.

import {
  carveMaze, bfsDistances, bfsPath, farthestCell, deadEnds,
  cellsByDistance, cellIndex, DIR_LIST, inBounds,
} from './maze.js';

export function edgeKey(x, y, bit) { return x + ',' + y + ',' + bit; }

export function buildDepth(spec, depthIndex, rng) {
  const { cols, rows } = spec;
  const walls = carveMaze(cols, rows, spec.braid, rng);
  const entrance = { x: 0, y: rows - 1 };
  const fromEntrance = bfsDistances(walls, cols, rows, entrance.x, entrance.y);
  const exitCell = farthestCell(fromEntrance, cols, rows);
  const exit = { x: exitCell.x, y: exitCell.y };
  const solution = bfsPath(walls, cols, rows, entrance.x, entrance.y, exit.x, exit.y) || [];

  const taken = new Set([cellIndex(cols, entrance.x, entrance.y),
    cellIndex(cols, exit.x, exit.y)]);
  const claim = (x, y) => taken.add(cellIndex(cols, x, y));
  const free = (x, y) => !taken.has(cellIndex(cols, x, y));

  // Tide-gates on the solution road, spread along its length.
  const gates = [];
  for (let g = 0; g < spec.gates; g++) {
    const at = Math.floor(solution.length * (0.38 + 0.2 * g));
    for (let probe = 0; probe < solution.length; probe++) {
      const cell = solution[(at + probe) % solution.length];
      if (cell && free(cell.x, cell.y)
        && !(cell.x === exit.x && cell.y === exit.y)) {
        gates.push({ x: cell.x, y: cell.y, open: false, rattle: 0 });
        claim(cell.x, cell.y);
        break;
      }
    }
  }
  const gateAt = (x, y) => gates.find((g) => g.x === x && g.y === y) || null;
  const shutGatesBlock = (x, y) => {
    const g = gateAt(x, y);
    return !g || g.open;
  };
  const reachableShut = bfsDistances(walls, cols, rows,
    entrance.x, entrance.y, shutGatesBlock);

  // Keys: far corners of the reachable-before-gates water, dead ends first.
  const keys = [];
  const keySpots = deadEnds(walls, cols, rows)
    .filter((c) => free(c.x, c.y)
      && reachableShut[cellIndex(cols, c.x, c.y)] >= 6)
    .sort((a, b) => reachableShut[cellIndex(cols, b.x, b.y)]
      - reachableShut[cellIndex(cols, a.x, a.y)]);
  const farSpots = cellsByDistance(reachableShut, cols, rows, 8)
    .filter((c) => free(c.x, c.y));
  for (let k = 0; k < gates.length; k++) {
    const spot = keySpots.find((c) => free(c.x, c.y))
      || farSpots.find((c) => free(c.x, c.y));
    if (spot) {
      keys.push({ x: spot.x, y: spot.y, taken: false, bob: rng.range(0, 6.28) });
      claim(spot.x, spot.y);
    }
  }

  // Shards reward the long way round: dead ends and distant cells anywhere
  // in the depth, including beyond the gates.
  const shards = [];
  const shardSpots = rng.shuffle(deadEnds(walls, cols, rows).filter((c) => free(c.x, c.y)))
    .concat(cellsByDistance(fromEntrance, cols, rows, 10).filter((c) => free(c.x, c.y)));
  for (const spot of shardSpots) {
    if (shards.length >= spec.shards) break;
    if (!free(spot.x, spot.y)) continue;
    shards.push({ x: spot.x, y: spot.y, taken: false, bob: rng.range(0, 6.28) });
    claim(spot.x, spot.y);
  }

  const scatter = (count, minDist) => {
    const spots = rng.shuffle(cellsByDistance(fromEntrance, cols, rows, minDist)
      .filter((c) => free(c.x, c.y)));
    const out = [];
    for (const spot of spots) {
      if (out.length >= count) break;
      if (!free(spot.x, spot.y)) continue;
      out.push({ x: spot.x, y: spot.y, taken: false, bob: rng.range(0, 6.28) });
      claim(spot.x, spot.y);
    }
    return out;
  };
  const flasks = scatter(spec.flasks, 7);
  const pickItems = scatter(spec.picks, 5);

  // Cracked walls: segments whose removal shortens a real route. A pick
  // turns one into a doorway — a tool that redraws the map.
  const cracked = new Set();
  const wallEdges = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      for (const d of DIR_LIST) {
        if (d.bit !== 2 && d.bit !== 4) continue; // E and S only, each edge once
        const nx = x + d.dx;
        const ny = y + d.dy;
        if (!inBounds(cols, rows, nx, ny)) continue;
        if ((walls[cellIndex(cols, x, y)] & d.bit) === 0) continue;
        const saving = Math.abs(fromEntrance[cellIndex(cols, x, y)]
          - fromEntrance[cellIndex(cols, nx, ny)]);
        if (saving >= 5) wallEdges.push({ x, y, bit: d.bit, nx, ny, saving });
      }
    }
  }
  wallEdges.sort((a, b) => b.saving - a.saving);
  for (const edge of wallEdges.slice(0, spec.cracked * 3)) {
    if (cracked.size >= spec.cracked) break;
    if (rng.chance(0.75)) cracked.add(edgeKey(edge.x, edge.y, edge.bit));
  }

  // Wardens wake in distant water and patrol between far corners.
  const wardenSpawns = cellsByDistance(fromEntrance, cols, rows, 14)
    .filter((c) => free(c.x, c.y));
  const wardens = [];
  for (let i = 0; i < spec.wardens && wardenSpawns.length > 0; i++) {
    const spot = wardenSpawns[Math.floor(wardenSpawns.length * (i + 0.5) / spec.wardens)];
    if (spot) {
      wardens.push({
        x: spot.x, y: spot.y, px: spot.x, py: spot.y,
        fromX: spot.x, fromY: spot.y, moveT: 1, path: [], wait: rng.range(0, 1.2),
        phase: rng.range(0, 6.28), alert: 0,
      });
      claim(spot.x, spot.y);
    }
  }

  return {
    index: depthIndex,
    spec,
    cols,
    rows,
    walls,
    entrance,
    exit,
    solutionLength: solution.length,
    gates,
    keys,
    shards,
    flasks,
    pickItems,
    cracked,
    wardens,
    charted: new Uint8Array(cols * rows),
    chalk: new Map(), // cellIndex -> true, the player's own marks
    gateAt,
  };
}

export function isCracked(world, x, y, bit) {
  if (world.cracked.has(edgeKey(x, y, bit))) return true;
  const d = DIR_LIST.find((dir) => dir.bit === bit);
  if (!d) return false;
  return world.cracked.has(edgeKey(x + d.dx, y + d.dy, d.opposite));
}

export function breakCracked(world, x, y, bit) {
  const d = DIR_LIST.find((dir) => dir.bit === bit);
  if (!d) return false;
  const nx = x + d.dx;
  const ny = y + d.dy;
  world.cracked.delete(edgeKey(x, y, bit));
  world.cracked.delete(edgeKey(nx, ny, d.opposite));
  world.walls[cellIndex(world.cols, x, y)] &= ~bit;
  if (inBounds(world.cols, world.rows, nx, ny)) {
    world.walls[cellIndex(world.cols, nx, ny)] &= ~d.opposite;
  }
  return true;
}

// Can the player step into (x, y)? Shut gates refuse; walls are checked by
// the caller against the direction of travel.
export function cellEnterable(world, x, y) {
  if (!inBounds(world.cols, world.rows, x, y)) return false;
  const gate = world.gateAt(x, y);
  return !gate || gate.open;
}

export function chartAround(world, cx, cy, radius) {
  const r = Math.ceil(radius);
  let newly = 0;
  for (let y = cy - r; y <= cy + r; y++) {
    for (let x = cx - r; x <= cx + r; x++) {
      if (!inBounds(world.cols, world.rows, x, y)) continue;
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy > radius * radius + 0.6) continue;
      const i = cellIndex(world.cols, x, y);
      if (!world.charted[i]) { world.charted[i] = 1; newly++; }
    }
  }
  return newly;
}

export function chartPercent(world) {
  let seen = 0;
  for (let i = 0; i < world.charted.length; i++) seen += world.charted[i];
  return seen / world.charted.length;
}
