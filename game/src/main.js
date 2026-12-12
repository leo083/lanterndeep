// Lanterndeep — main loop and state machine. Five depths of flooded maze
// under a lighthouse: chart the water, pocket the tideglass, mind the
// lantern oil, and find each stair down before the wardens find you.

import { DEPTHS, TILE, STEP_MS, CLICK_STEP_MS, WARDEN_PENALTY_SEC,
  ROPE_PENALTY_SEC, PALETTE } from './config.js';
import { makeRng, seedFromQuery, shotFromQuery } from './random.js';
import { bfsPath, cellIndex } from './maze.js';
import { buildDepth, chartAround, chartPercent, cellEnterable } from './world.js';
import { makePlayer, resetForDepth, tryStep, updatePlayer, usePick,
  chalkHere, ropeBack, compassPulse, drinkFlask, lanternRadius } from './player.js';
import { updateWardens, scatterWardens } from './wardens.js';
import { drawScene, screenToCell, burst, addShake } from './render.js';
import { drawChart } from './minimap.js';
import { ensureAudio, toggleMute, sfx } from './audio.js';
import { makeInput } from './input.js';
import { updateHud, showMessage, tickMessage, showScreen, hideScreens,
  fillDepthCard, fillEndCard } from './hud.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const chartCanvas = document.getElementById('chart');
const seed = seedFromQuery(window.location.search);
const shot = shotFromQuery(window.location.search);

const state = {
  mode: 'title', // title | playing | depth-card | pause | end
  time: 0,
  depthIndex: 0,
  world: null,
  player: null,
  cam: { camX: 0, camY: 0 },
  chartPct: 0,
  message: '',
  run: freshRun(),
  enterDepth,
};

function freshRun() {
  return {
    seed,
    seconds: 0,
    steps: 0,
    shardsGot: 0,
    shardsTotal: DEPTHS.reduce((sum, d) => sum + d.shards, 0),
    catches: 0,
    chartSum: 0,
    chartAvg: 0,
    depthsDone: 0,
  };
}

function enterDepth(index) {
  state.depthIndex = index;
  const rng = makeRng(seed * 31 + index * 1013 + 7);
  state.world = buildDepth(DEPTHS[index], index, rng);
  state.rng = rng;
  if (!state.player) state.player = makePlayer(state.world.entrance);
  resetForDepth(state.player, state.world.entrance);
  chartAround(state.world, state.player.x, state.player.y, lanternRadius(state.player) + 0.8);
  state.chartPct = chartPercent(state.world);
}

function startRun() {
  state.run = freshRun();
  state.player = makePlayer({ x: 0, y: 0 });
  enterDepth(0);
  state.mode = 'playing';
  hideScreens();
  showMessage(DEPTHS[0].name + ' — find the stair down. WASD or click to walk.', 4.5);
}

const events = [];
let dripTimer = 2.5;

function handleEvents() {
  for (const event of events) {
    const { world, player } = state;
    if (event.kind === 'gate-open') {
      sfx.gateOpen();
      burst(event.x, event.y, PALETTE.gate, 22, 2.2);
      showMessage('The tide-gate grinds open.', 2.6);
    } else if (event.kind === 'gate-shut') {
      sfx.gateShut();
      showMessage('A tide-gate, shut fast. It wants a brass key.', 3);
    } else if (event.kind === 'cracked-near') {
      showMessage(player.picks > 0
        ? 'Cracked stone. Space swings the pick.'
        : 'Cracked stone — a pick would open this wall.', 3);
    } else if (event.kind === 'wall-broke') {
      sfx.wallBroke();
      addShake(5);
      burst(event.x, event.y, PALETTE.cracked, 30, 2.6);
      chartAround(world, player.x, player.y, lanternRadius(player) + 0.8);
      showMessage('The wall gives way. A new road, of your making.', 3);
    } else if (event.kind === 'compass') {
      sfx.compass();
      burst(player.x, player.y, PALETTE.exit, 16, 1.8);
    } else if (event.kind === 'rope') {
      sfx.rope();
      burst(event.fromX, event.fromY, PALETTE.chalk, 18, 2);
    } else if (event.kind === 'caught') {
      onCaught();
    }
  }
  events.length = 0;
}

function onCaught() {
  const { world, player, run } = state;
  sfx.caught();
  addShake(7);
  burst(player.x, player.y, PALETTE.warden, 34, 2.8);
  run.catches++;
  run.seconds += WARDEN_PENALTY_SEC;
  player.x = world.entrance.x;
  player.y = world.entrance.y;
  player.px = player.x;
  player.py = player.y;
  player.fromX = player.x;
  player.fromY = player.y;
  player.moveT = 1;
  player.queue = [];
  player.stunT = 0.8;
  scatterWardens(world, state.rng);
  showMessage('A warden washes you back to the entrance. +'
    + WARDEN_PENALTY_SEC + 's on the clock.', 3.6);
}

function onLand() {
  const { world, player, run } = state;
  chartAround(world, player.x, player.y, lanternRadius(player) + 0.8);
  state.chartPct = chartPercent(world);
  for (const shard of world.shards) {
    if (!shard.taken && shard.x === player.x && shard.y === player.y) {
      shard.taken = true;
      player.shards++;
      run.shardsGot++;
      sfx.shard();
      burst(player.x, player.y, PALETTE.shard, 18, 2);
      showMessage('Tideglass shard ' + run.shardsGot + ' of ' + run.shardsTotal
        + '. Q spends one on a compass pulse.', 2.8);
    }
  }
  for (const key of world.keys) {
    if (!key.taken && key.x === player.x && key.y === player.y) {
      key.taken = true;
      player.keys++;
      sfx.key();
      burst(player.x, player.y, PALETTE.key, 20, 2);
      showMessage('A brass key, still warm. Tide-gates will know it.', 3);
    }
  }
  for (const flask of world.flasks) {
    if (!flask.taken && flask.x === player.x && flask.y === player.y) {
      flask.taken = true;
      drinkFlask(player);
      sfx.flask();
      burst(player.x, player.y, PALETTE.flask, 18, 1.8);
      showMessage('Lantern oil. The dark steps back.', 2.6);
    }
  }
  for (const pick of world.pickItems) {
    if (!pick.taken && pick.x === player.x && pick.y === player.y) {
      pick.taken = true;
      player.picks++;
      sfx.pick();
      burst(player.x, player.y, PALETTE.pick, 16, 2);
      showMessage('A pick. Cracked walls fear you now — Space to swing.', 3);
    }
  }
  if (player.x === world.exit.x && player.y === world.exit.y) onStair();
}

function onStair() {
  const { run } = state;
  run.chartSum += state.chartPct;
  run.depthsDone++;
  run.chartAvg = run.chartSum / run.depthsDone;
  run.steps = state.player.steps;
  if (state.depthIndex >= DEPTHS.length - 1) {
    state.mode = 'end';
    sfx.victory();
    fillEndCard(state);
    showScreen('end');
    return;
  }
  sfx.stair();
  burst(state.player.x, state.player.y, PALETTE.exit, 42, 3);
  fillDepthCard(state, DEPTHS[state.depthIndex + 1].name);
  state.mode = 'depth-card';
  showScreen('depth');
}

function descend() {
  enterDepth(state.depthIndex + 1);
  state.mode = 'playing';
  hideScreens();
  showMessage(DEPTHS[state.depthIndex].name + ' — chart it, mind the oil.', 3.6);
}

function doAction(action) {
  ensureAudio();
  if (state.mode === 'title') {
    if (action === 'confirm' || action === 'pick') startRun();
    return;
  }
  if (state.mode === 'depth-card') {
    if (action === 'confirm' || action === 'pick') descend();
    return;
  }
  if (state.mode === 'end') {
    if (action === 'confirm') startRun();
    return;
  }
  if (action === 'mute') {
    showMessage(toggleMute() ? 'Sound off.' : 'Sound on.', 1.6);
    return;
  }
  if (action === 'pause') {
    if (state.mode === 'playing') {
      state.mode = 'pause';
      showScreen('pause');
    } else if (state.mode === 'pause') {
      state.mode = 'playing';
      hideScreens();
    }
    return;
  }
  if (state.mode !== 'playing') return;
  const { world, player } = state;
  if (action === 'pick') {
    const result = usePick(player, world, events);
    if (result === 'no-pick') { sfx.denied(); showMessage('No pick in your satchel.', 2.4); }
    else if (result === 'nothing') showMessage('Nothing cracked within reach.', 2);
  } else if (action === 'chalk') {
    chalkHere(player, world);
    sfx.chalk();
    showMessage('Chalk mark set. R hauls you back here (+' + ROPE_PENALTY_SEC + 's).', 2.8);
  } else if (action === 'rope') {
    const result = ropeBack(player, world, events);
    if (result === 'hauled') {
      state.run.seconds += ROPE_PENALTY_SEC;
      chartAround(world, player.x, player.y, lanternRadius(player) + 0.8);
      showMessage('The rope hauls you back to your chalk. +' + ROPE_PENALTY_SEC + 's.', 2.8);
    } else if (result === 'no-mark') {
      sfx.denied();
      showMessage('No chalk mark yet — C sets one.', 2.4);
    }
  } else if (action === 'compass') {
    const result = compassPulse(player, events);
    if (result === 'no-shard') {
      sfx.denied();
      showMessage('A compass pulse costs one tideglass shard.', 2.6);
    } else {
      showMessage('The stair bears that way. Follow the green thread.', 3);
    }
  }
  handleEvents();
}

function doDirection(dir) {
  ensureAudio();
  if (state.mode === 'title') { startRun(); return; }
  if (state.mode !== 'playing') return;
  state.player.queue = [];
  const word = tryStep(state.player, state.world, dir.dx, dir.dy, events);
  if (word === 'step' || word === 'gate-open') sfx.step();
  else if (word === 'bump' || word === 'cracked' || word === 'gate-shut') sfx.bump();
  handleEvents();
}

function doClick(px, py) {
  ensureAudio();
  if (state.mode === 'title') { startRun(); return; }
  if (state.mode === 'depth-card') { descend(); return; }
  if (state.mode === 'end') { startRun(); return; }
  if (state.mode !== 'playing') return;
  const { world, player } = state;
  const cell = screenToCell(px, py, state.cam);
  if (cell.x < 0 || cell.y < 0 || cell.x >= world.cols || cell.y >= world.rows) return;
  // Clicking a neighbouring cracked wall swings the pick at it.
  const dx = cell.x - player.x;
  const dy = cell.y - player.y;
  if (Math.abs(dx) + Math.abs(dy) === 1) {
    player.facing = { dx, dy };
    const word = tryStep(player, world, dx, dy, events);
    if (word === 'cracked') doAction('pick');
    else if (word === 'step' || word === 'gate-open') sfx.step();
    else if (word === 'bump' || word === 'gate-shut') sfx.bump();
    handleEvents();
    return;
  }
  const passable = (x, y) => cellEnterable(world, x, y)
    || (world.gateAt(x, y) && player.keys > 0);
  const path = bfsPath(world.walls, world.cols, world.rows,
    player.x, player.y, cell.x, cell.y, passable);
  if (path && path.length > 0) {
    player.queue = path;
    showMessage('Route charted — ' + path.length + ' steps. Any key takes the helm.', 2);
  } else if (path === null) {
    sfx.denied();
    showMessage(world.charted[cellIndex(world.cols, cell.x, cell.y)]
      ? 'No road there that the lantern knows — a gate or wall says no.'
      : 'Uncharted water. Walk closer and the chart will fill.', 2.8);
  }
}

const input = makeInput(canvas, {
  onDirection: doDirection,
  onAction: doAction,
  onClick: doClick,
  onRightClick: () => doAction('chalk'),
});

for (const [id, action] of [['btn-start', 'confirm'], ['btn-descend', 'confirm'],
  ['btn-again', 'confirm'], ['btn-resume', 'pause']]) {
  const node = document.getElementById(id);
  if (node) node.addEventListener('click', () => doAction(action));
}
for (const [id, action] of [['tool-pick', 'pick'], ['tool-chalk', 'chalk'],
  ['tool-rope', 'rope'], ['tool-compass', 'compass'], ['tool-mute', 'mute']]) {
  const node = document.getElementById(id);
  if (node) node.addEventListener('click', () => doAction(action));
}

function update(dt) {
  state.time += dt;
  tickMessage(dt);
  if (state.mode !== 'playing') return;
  const { world, player, run } = state;
  run.seconds += dt;
  player.oil = Math.max(0, player.oil - world.spec.oilDrain * dt);
  if (player.oil <= 0 && Math.random() < dt * 0.25) {
    showMessage('The lantern is dry. Find an oil flask — the chart still remembers.', 3);
  }
  dripTimer -= dt;
  if (dripTimer <= 0) {
    dripTimer = 2 + Math.random() * 5;
    sfx.drip();
  }
  const stepMs = player.queue.length > 0 ? CLICK_STEP_MS : STEP_MS;
  if (updatePlayer(player, dt, stepMs)) onLand();
  if (state.mode !== 'playing') return; // the stair may have taken us
  if (player.moveT >= 1 && player.stunT <= 0) {
    const held = input.heldDirection();
    if (held) {
      player.queue = [];
      const word = tryStep(player, world, held.dx, held.dy, events);
      if (word === 'step' || word === 'gate-open') sfx.step();
    } else if (player.queue.length > 0) {
      const next = player.queue[0];
      const word = tryStep(player, world, next.x - player.x, next.y - player.y, events);
      if (word === 'step' || word === 'gate-open') {
        player.queue.shift();
        sfx.step();
      } else if (word !== 'busy') {
        player.queue = [];
      }
    }
  }
  updateWardens(world, player, dt, state.rng, events);
  handleEvents();
  run.steps = player.steps;
  state.chartPct = chartPercent(world);
}

let lastStamp = performance.now();
function frame(stamp) {
  const dt = Math.min(0.05, (stamp - lastStamp) / 1000);
  lastStamp = stamp;
  update(dt);
  state.cam = drawScene(ctx, state, dt);
  drawChart(chartCanvas, state.world, state.player, state.time);
  updateHud(state);
  requestAnimationFrame(frame);
}

// Boot: build Depth I behind the title so the cover is the game itself.
enterDepth(0);
if (shot) {
  stageShot(state, shot);
  state.chartPct = chartPercent(state.world);
  if (state.mode === 'title') showScreen('title');
  else if (state.mode === 'end') { fillEndCard(state); showScreen('end'); }
  else hideScreens();
  if (state.message) showMessage(state.message, 30);
} else {
  showScreen('title');
}
void TILE;
requestAnimationFrame(frame);
