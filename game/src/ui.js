// The DOM around the canvas: the part and tool toolbar, the challenge panel,
// the score bar, sliders, toasts and the help overlay. One job: the page's
// chrome, kept out of the game loop.
import { PART_ORDER, PARTS, TOOLS } from './config.js';

function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}

/** Build the toolbar buttons and wire every control to the world and input. */
export function createUI(world, input, actions) {
  const toolbar = document.getElementById('toolbar');
  const challengesEl = document.getElementById('challenges');
  const scoreEl = document.getElementById('score');
  const scrapEl = document.getElementById('scrap');
  const bestEl = document.getElementById('best');
  const toastEl = document.getElementById('toast');
  const helpEl = document.getElementById('help');
  const statusEl = document.getElementById('status');

  const partButtons = {};
  for (const name of PART_ORDER) {
    const def = PARTS[name];
    const btn = el('button', 'part-btn', '');
    btn.dataset.part = name;
    btn.title = `${def.name} — ${def.desc} (cost ${def.cost} scrap)`;
    const swatch = el('span', `swatch swatch-${def.shape === 'circle' ? 'circle' : 'box'}`);
    swatch.style.background = def.mat === 'wood' ? '#b07a3f' : def.mat === 'metal' ? '#8d99ae' : def.mat === 'stone' ? '#7a7568' : def.mat === 'rubber' ? '#e4572e' : def.mat === 'wheel' ? '#2b2d42' : def.mat === 'bomb' ? '#22223b' : def.mat === 'rope' ? '#c9a227' : '#f2c14e';
    btn.append(swatch, el('span', 'btn-label', def.name), el('span', 'btn-key', def.key), el('span', 'btn-cost', `${def.cost}◈`));
    btn.addEventListener('click', () => input.selectPart(name));
    toolbar.append(btn);
    partButtons[name] = btn;
  }

  const toolButtons = {};
  for (const [name, def] of Object.entries(TOOLS)) {
    const btn = el('button', 'tool-btn', '');
    btn.dataset.tool = name;
    btn.title = `${def.name} — ${def.desc}`;
    btn.append(el('span', 'btn-label', def.name), el('span', 'btn-key', def.key));
    btn.addEventListener('click', () => input.selectTool(name));
    toolbar.append(btn);
    toolButtons[name] = btn;
  }

  const challengeRows = {};
  for (const c of world.challenges) {
    const row = el('div', 'challenge');
    row.append(el('span', 'check', '○'), el('span', 'challenge-name', c.name), el('span', 'challenge-hint', c.hint));
    challengesEl.append(row);
    challengeRows[c.id] = row;
  }

  document.getElementById('btn-pause').addEventListener('click', actions.onPause);
  document.getElementById('btn-slow').addEventListener('click', actions.onSlowmo);
  document.getElementById('btn-sound').addEventListener('click', actions.onSound);
  document.getElementById('btn-help').addEventListener('click', () => helpEl.classList.toggle('hidden'));
  document.getElementById('btn-reset').addEventListener('click', actions.onReset);
  document.getElementById('btn-clear').addEventListener('click', actions.onClear);
  document.getElementById('btn-detonate').addEventListener('click', actions.onDetonate);
  document.getElementById('help-close').addEventListener('click', () => helpEl.classList.add('hidden'));

  const gravitySlider = document.getElementById('gravity');
  const windSlider = document.getElementById('wind');
  gravitySlider.addEventListener('input', () => {
    world.gravityScale = Number(gravitySlider.value) / 100;
    document.getElementById('gravity-val').textContent = `${gravitySlider.value}%`;
  });
  windSlider.addEventListener('input', () => {
    world.wind = Number(windSlider.value);
    document.getElementById('wind-val').textContent = `${windSlider.value}`;
  });

  input.onSelect = () => refreshSelection();

  function refreshSelection() {
    for (const [name, btn] of Object.entries(partButtons)) {
      btn.classList.toggle('selected', input.tool === 'part' && input.selectedPart === name);
    }
    for (const [name, btn] of Object.entries(toolButtons)) {
      btn.classList.toggle('selected', input.tool === name);
    }
  }

  function announce(message) {
    statusEl.textContent = message;
  }

  return {
    refreshSelection,
    announce,
    /** Refresh the numbers and checkmarks; cheap enough to run each frame. */
    update() {
      scoreEl.textContent = String(world.score);
      scrapEl.textContent = String(world.scrap);
      bestEl.textContent = String(world.best);
      for (const c of world.challenges) {
        const row = challengeRows[c.id];
        if (!row) continue;
        row.classList.toggle('done', c.done);
        row.querySelector('.check').textContent = c.done ? '●' : '○';
      }
      if (world.toast && world.time < world.toastUntil) {
        toastEl.textContent = world.toast;
        toastEl.classList.remove('hidden');
      } else {
        toastEl.classList.add('hidden');
      }
      document.getElementById('btn-pause').textContent = world.paused ? 'Resume' : 'Pause';
      document.getElementById('btn-slow').classList.toggle('selected', world.slowmo);
      document.getElementById('btn-sound').textContent = actions.soundMuted() ? 'Sound off' : 'Sound on';
    },
  };
}
