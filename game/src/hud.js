// The heads-up display and the paper screens: title, depth card, pause and
// the final reckoning. The run is timed and counted where the player can
// always see it — clock, steps, shards, chart and lantern oil.

import { formatClock, gradeForRun, OIL_MAX } from './config.js';

const el = (id) => document.getElementById(id);
let messageTimer = 0;

export function showMessage(text, seconds) {
  const node = el('message');
  node.textContent = text;
  node.classList.add('show');
  messageTimer = seconds || 3.2;
}

export function tickMessage(dt) {
  if (messageTimer > 0) {
    messageTimer -= dt;
    if (messageTimer <= 0) el('message').classList.remove('show');
  }
}

export function updateHud(state) {
  const { world, player, run } = state;
  el('hud-depth').textContent = world.spec.name;
  el('hud-clock').textContent = formatClock(run.seconds);
  el('hud-steps').textContent = String(player.steps);
  el('hud-shards').textContent = run.shardsGot + ' / ' + run.shardsTotal;
  el('hud-chart').textContent = Math.round(state.chartPct * 100) + '% charted';
  el('hud-keys').textContent = 'Keys ' + player.keys;
  el('hud-picks').textContent = 'Picks ' + player.picks;
  const oilPct = Math.max(0, Math.min(100, (player.oil / OIL_MAX) * 100));
  const bar = el('oil-fill');
  bar.style.width = oilPct.toFixed(1) + '%';
  bar.className = oilPct < 22 ? 'low' : oilPct < 45 ? 'mid' : '';
  el('oil-label').textContent = oilPct < 1 ? 'LANTERN DRY' : 'LANTERN OIL';
  const gateNote = world.gates.some((g) => !g.open)
    ? world.gates.filter((g) => !g.open).length + ' tide-gate(s) shut'
    : 'all tide-gates open';
  el('hud-gates').textContent = gateNote;
}

export function showScreen(name) {
  for (const id of ['screen-title', 'screen-depth', 'screen-pause', 'screen-end']) {
    el(id).classList.toggle('show', id === 'screen-' + name);
  }
  el('hud').classList.toggle('dim', name === 'title' || name === 'end');
}

export function hideScreens() {
  for (const id of ['screen-title', 'screen-depth', 'screen-pause', 'screen-end']) {
    el(id).classList.remove('show');
  }
  el('hud').classList.remove('dim');
}

export function fillDepthCard(state, nextName) {
  const { run } = state;
  el('depth-title').textContent = nextName ? 'The stair sighs open' : 'The Heart Door';
  el('depth-body').textContent = nextName
    ? 'You descend to ' + nextName + '. The water is colder here, the '
      + 'lantern thirstier, and something below has heard your steps.'
    : 'One last door of green glass. Beyond it, the tide keeps its ledger.';
  el('depth-stats').innerHTML =
    statRow('Time so far', formatClock(run.seconds))
    + statRow('Steps', run.steps)
    + statRow('Tideglass shards', run.shardsGot + ' / ' + run.shardsTotal)
    + statRow('Depths charted', Math.round(run.chartAvg * 100) + '%');
}

export function fillEndCard(state) {
  const { run } = state;
  const grade = gradeForRun(run.seconds, run.steps, run.shardsGot,
    run.shardsTotal, run.chartAvg);
  el('end-grade').textContent = grade;
  el('end-stats').innerHTML =
    statRow('Final time', formatClock(run.seconds))
    + statRow('Steps taken', run.steps)
    + statRow('Tideglass shards', run.shardsGot + ' / ' + run.shardsTotal)
    + statRow('Labyrinth charted', Math.round(run.chartAvg * 100) + '%')
    + statRow('Warden catches', run.catches)
    + statRow('Seed', run.seed);
}

function statRow(label, value) {
  return '<div class="stat"><span>' + label + '</span><strong>'
    + value + '</strong></div>';
}
