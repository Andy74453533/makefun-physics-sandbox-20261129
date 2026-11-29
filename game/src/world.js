// The world: the level's static geometry, the demo tower, scrap and score,
// the four challenges, bombs, and the particles the renderer draws. It owns
// the physics state and steps it; input and rendering live elsewhere.
import {
  CHALLENGES,
  CHASM_LEFT,
  CHASM_RIGHT,
  GROUND_Y,
  MATERIALS,
  MAX_BODIES,
  PARTS,
  PIT_Y,
  RAMP,
  START_SCRAP,
  STEP,
  TARGET,
  TOWER_ZONE,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './config.js';
import { createBody, stepPhysics, wakeBody } from './physics.js';
import { spawnPart } from './parts.js';

const BOMB_FUSE = 2.5;
const BOMB_RADIUS = 230;
const BOMB_POWER = 1500;

export function createWorld(random) {
  const world = {
    random,
    bodies: [],
    constraints: [],
    events: [],
    particles: [],
    score: 0,
    scrap: START_SCRAP,
    best: 0,
    placed: 0,
    knocked: 0,
    gravityScale: 1,
    wind: 0,
    paused: false,
    slowmo: false,
    shake: 0,
    time: 0,
    towerHold: 0,
    towerBlocks: [],
    challenges: CHALLENGES.map((c) => ({ ...c, done: false })),
    toast: null,
    toastUntil: 0,
    ghost: null,
    targetBody: null,
    /** Sound and UI hooks the main loop wires up. */
    onSound: null,
    onChallenge: null,
  };
  buildLevel(world);
  return world;
}

function addStatic(world, def) {
  const body = createBody({ ...def, mat: MATERIALS[def.material] ?? MATERIALS.stone, static: true });
  world.bodies.push(body);
  return body;
}

function buildLevel(world) {
  // Ground left and right of the chasm, the pit floor, and side walls.
  addStatic(world, { shape: 'box', x: CHASM_LEFT / 2, y: GROUND_Y + 40, w: CHASM_LEFT, h: 80, material: 'stone', label: 'Ground' });
  addStatic(world, { shape: 'box', x: (CHASM_RIGHT + WORLD_WIDTH) / 2, y: GROUND_Y + 40, w: WORLD_WIDTH - CHASM_RIGHT, h: 80, material: 'stone', label: 'Ground' });
  addStatic(world, { shape: 'box', x: (CHASM_LEFT + CHASM_RIGHT) / 2, y: PIT_Y + 20, w: CHASM_RIGHT - CHASM_LEFT, h: 40, material: 'stone', label: 'Pit floor' });
  addStatic(world, { shape: 'box', x: -30, y: WORLD_HEIGHT / 2, w: 60, h: WORLD_HEIGHT * 2, material: 'stone', label: 'Wall' });
  addStatic(world, { shape: 'box', x: WORLD_WIDTH + 30, y: WORLD_HEIGHT / 2, w: 60, h: WORLD_HEIGHT * 2, material: 'stone', label: 'Wall' });
  // The launch ramp on the right.
  addStatic(world, { shape: 'box', x: RAMP.x, y: RAMP.y, w: RAMP.w, h: RAMP.h, angle: RAMP.angle, material: 'wood', label: 'Ramp' });
  // The bullseye board on its post.
  addStatic(world, { shape: 'box', x: TARGET.x, y: TARGET.y + 110, w: 14, h: 220, material: 'wood', label: 'Target post' });
  const board = addStatic(world, { shape: 'circle', x: TARGET.x, y: TARGET.y, r: TARGET.r, material: 'rubber', label: 'Target' });
  world.targetBody = board;
  buildDemoTower(world);
  // A spring pad on the right, under the rope, so the yard is alive.
  const pad = spawnPart('spring', 1080, GROUND_Y - 8, 0);
  world.bodies.push(...pad.bodies);
  const ball = spawnPart('ball', 330, GROUND_Y - 60, 0);
  world.bodies.push(...ball.bodies);
}

function buildDemoTower(world) {
  // A little tower of boxes on the left platform for the demolition challenge.
  const rows = [
    [150, 200, 250],
    [175, 225],
    [200],
  ];
  rows.forEach((row, ri) => {
    row.forEach((x) => {
      const body = createBody({
        shape: 'box',
        x,
        y: GROUND_Y - 24 - ri * 49,
        w: 48,
        h: 48,
        mat: MATERIALS.wood,
        material: 'wood',
        label: 'Tower block',
      });
      body.towerBlock = true;
      world.bodies.push(body);
      world.towerBlocks.push(body);
    });
  });
  const top = createBody({
    shape: 'box',
    x: 200,
    y: GROUND_Y - 24 - 3 * 49,
    w: 48,
    h: 48,
    mat: MATERIALS.wood,
    material: 'wood',
    label: 'Tower block',
  });
  top.towerBlock = true;
  world.bodies.push(top);
  world.towerBlocks.push(top);
}

/** Reset to a fresh level, keeping the best score and the sound hooks. */
export function resetWorld(world) {
  const best = world.best;
  const onSound = world.onSound;
  const onChallenge = world.onChallenge;
  const fresh = createWorld(world.random);
  fresh.best = best;
  fresh.onSound = onSound;
  fresh.onChallenge = onChallenge;
  Object.assign(world, fresh);
}

// ---- particles ----------------------------------------------------------

function addParticle(world, p) {
  if (world.particles.length > 400) world.particles.shift();
  world.particles.push({ life: 0, maxLife: 0.7, grav: 500, size: 4, color: '#fff', ...p });
}

export function spawnDust(world, x, y, count, speed = 120) {
  for (let i = 0; i < count; i += 1) {
    const a = world.random() * Math.PI * 2;
    const v = speed * (0.3 + world.random() * 0.7);
    addParticle(world, {
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v - 40,
      maxLife: 0.5 + world.random() * 0.4,
      size: 3 + world.random() * 4,
      color: '#cbb28a',
    });
  }
}

function spawnSparks(world, x, y, count) {
  for (let i = 0; i < count; i += 1) {
    const a = world.random() * Math.PI * 2;
    const v = 200 + world.random() * 300;
    addParticle(world, {
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      maxLife: 0.25 + world.random() * 0.3,
      size: 2 + world.random() * 2,
      color: '#ffd166',
      grav: 200,
    });
  }
}

function spawnConfetti(world, x, y) {
  const colors = ['#e4572e', '#f2c14e', '#2a9d8f', '#e63946', '#4361ee'];
  for (let i = 0; i < 60; i += 1) {
    const a = -Math.PI / 2 + (world.random() - 0.5) * 1.8;
    const v = 250 + world.random() * 350;
    addParticle(world, {
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      maxLife: 1.2 + world.random() * 0.8,
      size: 3 + world.random() * 3,
      color: colors[Math.floor(world.random() * colors.length)],
      grav: 700,
    });
  }
}

function stepParticles(world, dt) {
  for (const p of world.particles) {
    p.life += dt;
    p.vy += p.grav * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.99;
  }
  world.particles = world.particles.filter((p) => p.life < p.maxLife);
}

// ---- building -----------------------------------------------------------

/** Place a part if the player can afford it and the body cap allows it. */
export function placePart(world, type, x, y, angle = 0) {
  const def = PARTS[type];
  if (!def) return null;
  if (world.scrap < def.cost) {
    world.toast = 'Not enough scrap — knock things down or finish a challenge!';
    world.toastUntil = world.time + 2.5;
    return null;
  }
  if (world.bodies.filter((b) => !b.dead).length + 8 > MAX_BODIES) {
    world.toast = 'The yard is full — delete something first.';
    world.toastUntil = world.time + 2.5;
    return null;
  }
  const { bodies, constraints } = spawnPart(type, x, y, angle);
  if (type === 'bomb') bodies[0].fuse = BOMB_FUSE;
  world.bodies.push(...bodies);
  world.constraints.push(...constraints);
  world.scrap -= def.cost;
  world.placed += 1;
  return bodies[0];
}

export function removeBody(world, body) {
  if (body.static || body.dead) return false;
  body.dead = true;
  world.constraints = world.constraints.filter((c) => c.a !== body && c.b !== body);
  world.scrap += 2;
  return true;
}

// ---- bombs --------------------------------------------------------------

export function explodeBomb(world, bomb) {
  if (bomb.dead) return;
  bomb.dead = true;
  world.shake = 16;
  world.events.push({ type: 'explosion', x: bomb.x, y: bomb.y });
  spawnSparks(world, bomb.x, bomb.y, 40);
  spawnDust(world, bomb.x, bomb.y, 26, 260);
  for (const body of world.bodies) {
    if (body.dead || body.static || body.frozen) continue;
    const dx = body.x - bomb.x;
    const dy = body.y - bomb.y;
    const dist = Math.hypot(dx, dy);
    if (dist > BOMB_RADIUS || dist === 0) continue;
    const force = BOMB_POWER * (1 - dist / BOMB_RADIUS);
    const nx = dx / dist;
    const ny = dy / dist;
    body.vx += nx * force * body.invMass * 60;
    body.vy += (ny * force - 500) * body.invMass * 60;
    body.av += (world.random() - 0.5) * 12;
    wakeBody(body);
  }
  if (world.onSound) world.onSound('boom');
}

export function detonateAll(world) {
  for (const body of [...world.bodies]) {
    if (body.isBomb && !body.dead) explodeBomb(world, body);
  }
}

// ---- challenges ---------------------------------------------------------

function challengeById(world, id) {
  return world.challenges.find((c) => c.id === id);
}

function completeChallenge(world, id) {
  const c = challengeById(world, id);
  if (!c || c.done) return;
  c.done = true;
  world.score += c.points;
  world.scrap += c.scrap;
  world.toast = `${c.name} complete! +${c.points} pts, +${c.scrap} scrap`;
  world.toastUntil = world.time + 3;
  spawnConfetti(world, WORLD_WIDTH / 2, 200);
  if (world.onSound) world.onSound('challenge');
  if (world.onChallenge) world.onChallenge(c);
}

function checkChallenges(world) {
  // Bridge: a ball resting on the right side of the chasm.
  if (!challengeById(world, 'bridge').done) {
    for (const b of world.bodies) {
      if (b.dead || b.material !== 'rubber' || b.label !== 'Ball') continue;
      if (b.x > CHASM_RIGHT + 40 && b.y > GROUND_Y - 160 && b.y < GROUND_Y + 10) {
        completeChallenge(world, 'bridge');
        break;
      }
    }
  }
  // Sky Tower: a part held above the line inside the zone for 2 seconds.
  if (!challengeById(world, 'tower').done) {
    let held = false;
    for (const b of world.bodies) {
      if (b.dead || b.static || b.frozen) continue;
      const top = b.y - (b.shape === 'circle' ? b.r : Math.hypot(b.w, b.h) / 2);
      if (b.x > TOWER_ZONE.x0 && b.x < TOWER_ZONE.x1 && top < TOWER_ZONE.topY) {
        held = true;
        break;
      }
    }
    world.towerHold = held ? world.towerHold + STEP : 0;
    if (world.towerHold > 2) completeChallenge(world, 'tower');
  }
  // Demolition: tower blocks knocked far from where they started.
  if (!challengeById(world, 'demolition').done) {
    let moved = 0;
    for (const b of world.towerBlocks) {
      if (b.dead) continue;
      if (Math.hypot(b.x - b.spawnX, b.y - b.spawnY) > 120) moved += 1;
    }
    if (moved >= 6) {
      world.knocked = moved;
      completeChallenge(world, 'demolition');
    }
  }
}

// ---- the step -----------------------------------------------------------

/** Advance the world by dt seconds (already fixed-stepped by the caller). */
export function stepWorld(world, dt) {
  world.time += dt;
  world.events.length = 0;
  const phys = {
    bodies: world.bodies,
    constraints: world.constraints,
    gravityScale: world.gravityScale,
    wind: world.wind,
    events: world.events,
  };
  stepPhysics(phys, dt);
  world.bodies = world.bodies.filter((b) => !b.dead);

  let lastThud = 0;
  for (const ev of world.events) {
    if (ev.type === 'impact') {
      spawnDust(world, ev.x, ev.y, ev.speed > 400 ? 6 : 3, ev.speed * 0.25);
      if (ev.speed > 500) spawnSparks(world, ev.x, ev.y, 4);
      if (world.onSound && world.time - lastThud > 0.08) {
        world.onSound(ev.speed > 500 ? 'thudHard' : 'thud');
        lastThud = world.time;
      }
      // Bullseye: the target board took a hard hit.
      if ((ev.a === world.targetBody || ev.b === world.targetBody) && ev.speed > 250) {
        completeChallenge(world, 'target');
      }
    }
  }

  // Bomb fuses tick down, then blow.
  for (const body of [...world.bodies]) {
    if (!body.isBomb || body.dead) continue;
    body.fuse -= dt;
    if (body.fuse <= 0) explodeBomb(world, body);
  }

  stepParticles(world, dt);
  world.shake = Math.max(0, world.shake - dt * 30);
  checkChallenges(world);
  if (world.score > world.best) world.best = world.score;
}
