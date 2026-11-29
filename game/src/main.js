// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/120 s steps, and the renderer paints what is there. The game moves
// between three screens: title, play and paused.
//
// ?seed=N fixes the random pattern. ?shot=cover|collapse|vehicle|build (with
// &seed=N) stages that scene instead of running the loop, paints it twice and
// sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, detonateAll, resetWorld, stepWorld } from './world.js';
import { createInput } from './input.js';
import { createRenderer, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createSound } from './sound.js';
import { createUI } from './ui.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const world = createWorld(createRandom(seed));
window.__world = world;
const renderer = createRenderer(canvas);
const sound = createSound();
const input = createInput(canvas, world);
world.onSound = (name) => sound.play(name);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

world.best = readBest();

function resize() {
  canvas.width = canvas.clientWidth;
  canvas.height = canvas.clientHeight;
}
window.addEventListener('resize', resize);
resize();

let screen = SCREEN_TITLE;
input.canAct = () => screen === SCREEN_PLAY;
const ui = createUI(world, input, {
  onPause: () => {
    if (screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      world.paused = true;
      ui.announce('Paused.');
    } else if (screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      world.paused = false;
      ui.announce('Playing.');
    }
  },
  onSlowmo: () => {
    world.slowmo = !world.slowmo;
    ui.announce(world.slowmo ? 'Slow motion on.' : 'Slow motion off.');
  },
  onSound: () => {
    sound.setMuted(!sound.isMuted());
  },
  onReset: () => {
    resetWorld(world);
    world.best = readBest();
    screen = SCREEN_PLAY;
    ui.announce('Fresh yard. Build something new.');
  },
  onClear: () => {
    for (const body of world.bodies) {
      if (!body.static && !body.towerBlock) body.dead = true;
    }
    world.constraints = world.constraints.filter((c) => !c.a.dead && !c.b.dead);
    ui.announce('Yard cleared.');
  },
  onDetonate: () => {
    detonateAll(world);
  },
  soundMuted: () => sound.isMuted(),
});
ui.refreshSelection();

function runShot(name) {
  const scene = stageShot(name, world);
  world.best = Math.max(world.best, world.score);
  ui.update();
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen, world.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let accumulator = 0;
  let last = performance.now();

  function startGame() {
    screen = SCREEN_PLAY;
    ui.announce('Playing. Build with the toolbar, drag with Grab.');
  }

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') {
      e.preventDefault();
      sound.unlock();
      if (screen === SCREEN_TITLE) startGame();
      else if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        world.paused = true;
        ui.announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        world.paused = false;
        ui.announce('Playing.');
      }
    }
    if ((e.key === 'd' || e.key === 'D') && screen === SCREEN_PLAY) detonateAll(world);
    if ((e.key === 'l' || e.key === 'L') && screen === SCREEN_PLAY) {
      world.slowmo = !world.slowmo;
      ui.announce(world.slowmo ? 'Slow motion on.' : 'Slow motion off.');
    }
  });

  canvas.addEventListener('pointerdown', () => {
    sound.unlock();
    if (screen === SCREEN_TITLE) startGame();
  }, { once: false });

  // Leaving the tab pauses a running game rather than letting bombs blow unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      world.paused = true;
      ui.announce('Paused.');
    }
  });

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const dt = world.slowmo ? STEP / 2 : STEP;
    if (screen === SCREEN_PLAY && !world.paused) {
      input.applyGrab();
      while (accumulator >= STEP) {
        stepWorld(world, dt);
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
      if (screen === SCREEN_TITLE) {
        // The title screen idles the world behind the overlay.
        stepWorld(world, STEP);
      }
    }
    if (world.score > world.best) {
      world.best = world.score;
      saveBest(world.best);
    }
    renderer.draw(world, screen, world.best);
    ui.update();
  }

  ui.announce('Toppleworks. Press Space or click to start building.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
