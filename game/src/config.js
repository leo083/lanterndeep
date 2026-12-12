// Lanterndeep — tuning table: the five depths, palette and rule constants.
// Each depth is bigger, thirstier for lantern oil, and better guarded than
// the last, so a run gets harder for reasons the player can feel.

export const TILE = 34;               // world pixels per maze cell
export const VIEW_W = 1280;           // logical canvas width
export const VIEW_H = 800;            // logical canvas height
export const STEP_MS = 118;           // one cell of travel, keyboard pace
export const CLICK_STEP_MS = 96;      // click-to-walk is a touch brisker

export const DEPTHS = [
  { name: 'Depth I — The Shallows',   cols: 17, rows: 13, gates: 1, wardens: 0,
    shards: 6,  flasks: 2, picks: 1, cracked: 3, oilDrain: 0.55, braid: 0.10 },
  { name: 'Depth II — Kelp Halls',    cols: 21, rows: 15, gates: 1, wardens: 1,
    shards: 8,  flasks: 2, picks: 1, cracked: 5, oilDrain: 0.68, braid: 0.09 },
  { name: 'Depth III — The Sluices',  cols: 25, rows: 17, gates: 2, wardens: 2,
    shards: 10, flasks: 3, picks: 2, cracked: 7, oilDrain: 0.80, braid: 0.08 },
  { name: 'Depth IV — Warden Deep',   cols: 29, rows: 19, gates: 2, wardens: 3,
    shards: 12, flasks: 3, picks: 2, cracked: 9, oilDrain: 0.92, braid: 0.07 },
  { name: 'Depth V — The Heart Door', cols: 33, rows: 21, gates: 3, wardens: 4,
    shards: 14, flasks: 4, picks: 3, cracked: 11, oilDrain: 1.05, braid: 0.06 },
];

export const OIL_MAX = 100;
export const OIL_FLASK = 42;          // oil restored by one flask
export const WARDEN_PENALTY_SEC = 15; // seconds added when a warden catches you
export const ROPE_PENALTY_SEC = 5;    // seconds added when the rope hauls you back
export const SIGHT_CELLS = 4.6;       // charted radius around the lantern at full oil

export const PALETTE = {
  deep: '#07131d',
  floorA: '#14303c',
  floorB: '#173845',
  floorWet: '#1b4250',
  wallFace: '#2c5a66',
  wallTop: '#3d7a84',
  wallEdge: '#57a3a8',
  cracked: '#8a6b46',
  gate: '#b08a3e',
  gateDark: '#6e5322',
  lantern: '#ffd98a',
  lanternCore: '#fff3cf',
  exit: '#7df0c8',
  shard: '#8fe8ff',
  key: '#ffcf5c',
  flask: '#ffb35c',
  pick: '#d9d9e2',
  chalk: '#f4f1e6',
  warden: '#c65b7c',
  wardenEye: '#ffe3ec',
  ink: '#eaf6f4',
  inkDim: '#9fc4c2',
  panel: 'rgba(8, 26, 34, 0.88)',
  panelEdge: 'rgba(125, 240, 200, 0.35)',
  danger: '#ff7d6b',
};

export const DEPTH_TINTS = ['#0d2b38', '#0c2f33', '#0b2a3a', '#0a2438', '#0d2036'];

export function formatClock(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return m + ':' + String(r).padStart(2, '0');
}

export function gradeForRun(seconds, steps, shardsGot, shardsTotal, chartPct) {
  const shardPct = shardsTotal === 0 ? 1 : shardsGot / shardsTotal;
  let score = 100;
  score -= Math.max(0, (seconds - 420) / 18);        // par time seven minutes
  score -= Math.max(0, (steps - 900) / 26);          // par nine hundred steps
  score -= (1 - shardPct) * 34;
  score -= Math.max(0, 0.72 - chartPct) * 30;
  if (score >= 88) return 'S — Master Cartographer';
  if (score >= 74) return 'A — Lantern Keeper';
  if (score >= 58) return 'B — Tide Walker';
  if (score >= 40) return 'C — Still Dripping';
  return 'D — The Deep Kept Its Secrets';
}
