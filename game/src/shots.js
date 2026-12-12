// Screenshot staging: ?shot=title|play|deep|end poses a real run at a
// telling moment — same code, same renderer, no mock-ups. Each pose walks
// the true solution road part-way so the chart, HUD counts and lantern all
// show a game honestly in progress.

import { bfsPath, cellIndex } from './maze.js';
import { chartAround } from './world.js';
import { chalkHere } from './player.js';

export function stageShot(state, shot) {
  if (shot === 'title') {
    walkRoad(state, 0.34);
    state.run.seconds = 0;
    state.player.steps = 0;
    state.run.steps = 0;
    state.mode = 'title';
    return;
  }
  if (shot === 'play') {
    state.enterDepth(1);
    walkRoad(state, 0.46);
    state.player.shards = 5;
    state.run.shardsGot = 9;
    state.player.keys = 1;
    state.player.picks = 2;
    state.player.oil = 68;
    state.player.compassT = 4.2;
    state.player.steps += 148;
    state.run.steps = state.player.steps;
    state.run.seconds = 187;
    state.mode = 'playing';
    state.message = 'A tide-gate ahead — and the key in your pocket. Q spends a shard to light the stair.';
    return;
  }
  if (shot === 'deep') {
    state.enterDepth(3);
    walkRoad(state, 0.40, true);
    state.player.shards = 7;
    state.run.shardsGot = 24;
    state.player.keys = 0;
    state.player.picks = 1;
    state.player.oil = 31;
    state.player.steps += 356;
    state.run.steps = state.player.steps;
    state.run.seconds = 402;
    state.mode = 'playing';
    state.message = 'Warden Deep. Wardens drift toward the light — keep the lantern fed.';
    return;
  }
  if (shot === 'end') {
    state.enterDepth(4);
    walkRoad(state, 0.92);
    state.run.shardsGot = 43;
    state.player.steps = 612;
    state.run.steps = 612;
    state.run.seconds = 512;
    state.run.catches = 2;
    state.run.chartAvg = 0.81;
    state.mode = 'end';
  }
}

// Walk a fraction of the solution road, charting as the lantern would and
// pocketing whatever the road honestly passes.
function walkRoad(state, fraction, revealRoad) {
  const { world, player } = state;
  const road = bfsPath(world.walls, world.cols, world.rows,
    world.entrance.x, world.entrance.y, world.exit.x, world.exit.y) || [];
  const steps = Math.floor(road.length * fraction);
  let at = { x: world.entrance.x, y: world.entrance.y };
  chartAround(world, at.x, at.y, 4.4);
  for (let i = 0; i < steps; i++) {
    at = road[i];
    chartAround(world, at.x, at.y, 4.4);
    for (const list of [world.shards, world.flasks, world.pickItems]) {
      for (const item of list) {
        if (!item.taken && item.x === at.x && item.y === at.y) item.taken = true;
      }
    }
    for (const gate of world.gates) {
      if (gate.x === at.x && gate.y === at.y) gate.open = true;
    }
    if (i === Math.floor(steps * 0.55)) {
      player.x = at.x; player.y = at.y;
      chalkHere(player, world);
    }
  }
  player.x = at.x; player.y = at.y;
  player.px = at.x; player.py = at.y;
  player.fromX = at.x; player.fromY = at.y;
  player.moveT = 1;
  player.steps = steps + Math.floor(steps * 0.38);
  state.run.steps = player.steps;
  // Chart a little beyond the road so the map reads explored, not striped.
  // The deep pose charts the whole road corridor: a late-run chart, with
  // the far corners still honestly dark.
  for (let i = 0; i < road.length; i += 3) {
    if (revealRoad || i < steps + 14) chartAround(world, road[i].x, road[i].y, 3.4);
  }
  void cellIndex;
}
