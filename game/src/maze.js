// Maze carving and route-finding. A depth is a grid of cells; each cell
// keeps four wall flags (N, E, S, W). Carving knocks walls down in pairs,
// braiding removes a few more so loops exist and a wrong turn is a choice,
// not a trap with one answer.

export const DIR = {
  N: { dx: 0, dy: -1, bit: 1, opposite: 4 },
  E: { dx: 1, dy: 0, bit: 2, opposite: 8 },
  S: { dx: 0, dy: 1, bit: 4, opposite: 1 },
  W: { dx: -1, dy: 0, bit: 8, opposite: 2 },
};
export const DIR_LIST = [DIR.N, DIR.E, DIR.S, DIR.W];

export function cellIndex(cols, x, y) { return y * cols + x; }
export function inBounds(cols, rows, x, y) {
  return x >= 0 && y >= 0 && x < cols && y < rows;
}

export function carveMaze(cols, rows, braid, rng) {
  const walls = new Uint8Array(cols * rows).fill(15);
  const visited = new Uint8Array(cols * rows);
  const stack = [{ x: 0, y: 0 }];
  visited[0] = 1;
  while (stack.length > 0) {
    const cur = stack[stack.length - 1];
    const options = [];
    for (const d of DIR_LIST) {
      const nx = cur.x + d.dx;
      const ny = cur.y + d.dy;
      if (inBounds(cols, rows, nx, ny) && !visited[cellIndex(cols, nx, ny)]) {
        options.push({ d, nx, ny });
      }
    }
    if (options.length === 0) { stack.pop(); continue; }
    const step = options[Math.floor(rng.next() * options.length)];
    walls[cellIndex(cols, cur.x, cur.y)] &= ~step.d.bit;
    walls[cellIndex(cols, step.nx, step.ny)] &= ~step.d.opposite;
    visited[cellIndex(cols, step.nx, step.ny)] = 1;
    stack.push({ x: step.nx, y: step.ny });
  }
  // Braid: knock extra walls out of dead ends so the labyrinth loops.
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const i = cellIndex(cols, x, y);
      const open = 4 - countBits(walls[i]);
      if (open === 1 && rng.chance(braid * 4)) {
        const closed = DIR_LIST.filter((d) => (walls[i] & d.bit) !== 0
          && inBounds(cols, rows, x + d.dx, y + d.dy));
        if (closed.length > 0) {
          const d = closed[Math.floor(rng.next() * closed.length)];
          walls[i] &= ~d.bit;
          walls[cellIndex(cols, x + d.dx, y + d.dy)] &= ~d.opposite;
        }
      }
    }
  }
  return walls;
}

export function countBits(n) {
  let c = 0;
  while (n) { c += n & 1; n >>= 1; }
  return c;
}

export function openNeighbours(walls, cols, rows, x, y, passable) {
  const out = [];
  const w = walls[cellIndex(cols, x, y)];
  for (const d of DIR_LIST) {
    if ((w & d.bit) !== 0) continue;
    const nx = x + d.dx;
    const ny = y + d.dy;
    if (!inBounds(cols, rows, nx, ny)) continue;
    if (passable && !passable(nx, ny, x, y)) continue;
    out.push({ x: nx, y: ny, dir: d });
  }
  return out;
}

// Breadth-first distances from one cell; -1 means unreachable. The optional
// passable(x, y, fromX, fromY) veto lets gates and cracked walls count as
// closed while the world is being stocked.
export function bfsDistances(walls, cols, rows, sx, sy, passable) {
  const dist = new Int32Array(cols * rows).fill(-1);
  const queue = [{ x: sx, y: sy }];
  dist[cellIndex(cols, sx, sy)] = 0;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    const d0 = dist[cellIndex(cols, cur.x, cur.y)];
    for (const n of openNeighbours(walls, cols, rows, cur.x, cur.y, passable)) {
      const i = cellIndex(cols, n.x, n.y);
      if (dist[i] === -1) {
        dist[i] = d0 + 1;
        queue.push({ x: n.x, y: n.y });
      }
    }
  }
  return dist;
}

export function bfsPath(walls, cols, rows, sx, sy, tx, ty, passable) {
  if (sx === tx && sy === ty) return [];
  const prev = new Int32Array(cols * rows).fill(-2);
  const queue = [{ x: sx, y: sy }];
  prev[cellIndex(cols, sx, sy)] = -1;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    if (cur.x === tx && cur.y === ty) break;
    for (const n of openNeighbours(walls, cols, rows, cur.x, cur.y, passable)) {
      const i = cellIndex(cols, n.x, n.y);
      if (prev[i] === -2) {
        prev[i] = cellIndex(cols, cur.x, cur.y);
        queue.push({ x: n.x, y: n.y });
      }
    }
  }
  const target = cellIndex(cols, tx, ty);
  if (prev[target] === -2) return null;
  const path = [];
  let at = target;
  while (at !== -1) {
    path.push({ x: at % cols, y: Math.floor(at / cols) });
    at = prev[at];
  }
  path.reverse();
  path.shift(); // drop the start cell; the rest is the walk
  return path;
}

export function farthestCell(dist, cols, rows) {
  let best = { x: 0, y: 0, d: -1 };
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const d = dist[cellIndex(cols, x, y)];
      if (d > best.d) best = { x, y, d };
    }
  }
  return best;
}

export function deadEnds(walls, cols, rows) {
  const out = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (countBits(walls[cellIndex(cols, x, y)]) === 3) out.push({ x, y });
    }
  }
  return out;
}

// Cells sorted far-to-near by route distance, for stocking the interesting
// corners first (keys and shards belong where the walk is long).
export function cellsByDistance(dist, cols, rows, minDist) {
  const out = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const d = dist[cellIndex(cols, x, y)];
      if (d >= minDist) out.push({ x, y, d });
    }
  }
  out.sort((a, b) => b.d - a.d);
  return out;
}
