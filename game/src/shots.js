// The staged screenshot scenes behind ?shot=cover|collapse|vehicle|build.
// Each one plays the real rules forward from a fresh world for a fixed number
// of fixed steps, so the frame is what a short game really looks like — the
// same seed always gives the same frame. The toolbar and challenge panel are
// ordinary DOM, so they show in every shot exactly as a player sees them.
import { GROUND_Y, START_SCRAP, STEP } from './config.js';
import { placePart, stepWorld } from './world.js';
import { nailBodies, nailToWorld } from './parts.js';
import { SCREEN_PLAY } from './render.js';

function run(world, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) stepWorld(world, STEP);
}

/** A deck of nailed boxes across the chasm, with approach ramps the ball can
 * roll up and down, and a small stack beside it. */
function buildBridge(world) {
  const deck = [];
  for (const x of [545, 593, 641, 689, 737]) {
    deck.push(placePart(world, 'box', x, GROUND_Y - 24, 0));
  }
  for (let i = 0; i < deck.length - 1; i += 1) {
    const midX = (deck[i].x + deck[i + 1].x) / 2;
    world.constraints.push(...nailBodies(deck[i], deck[i + 1], midX, GROUND_Y - 24));
  }
  // Left ramp up onto the deck, nailed in place. Its angle (0.20 rad) is
  // chosen so the plank's vertical span matches the 48px rise: the low
  // corner rests exactly on the ground and the high corner meets the deck
  // top, so the ground never has to pop the ramp out of a sink and the ball
  // rolls up a smooth face instead of slamming into a proud end face. A
  // steeper plank cannot meet both levels at once. There is deliberately
  // NO right ramp: the level's own launch ramp stands at (880,600), and a
  // staged right ramp overlaps it and blows the bridge apart. The ball
  // drops off the deck's right end onto the ground instead.
  const rampL = placePart(world, 'plank', 445, GROUND_Y - 24, -0.20);
  world.constraints.push(...nailBodies(rampL, deck[0], 519, GROUND_Y - 47));
  const anchorL = nailToWorld(rampL, 400, GROUND_Y - 15);
  world.bodies.push(...anchorL.bodies);
  world.constraints.push(...anchorL.constraints);
  placePart(world, 'crate', 1010, GROUND_Y - 24, 0);
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * The caller paints twice and sets window.__shotReady.
 */
export function stageShot(name, world) {
  world.scrap = 10000;
  let scene;
  if (name === 'cover') {
    buildBridge(world);
    // Ball starts resting on the ramp's top face, clear of the demo ball
    // that drops at x=330, and rolls up the ramp and across the deck.
    const ball = placePart(world, 'ball', 371, GROUND_Y - 35, 0);
    ball.vx = 520;
    placePart(world, 'wheel', 950, GROUND_Y - 27, 0);
    placePart(world, 'rope', 1050, 120, 0);
    run(world, 2.6);
    scene = { screen: SCREEN_PLAY };
  } else if (name === 'collapse') {
    // A taller tower, then a bomb at its foot: the frame catches the blast.
    for (let row = 0; row < 4; row += 1) {
      const count = 3 - Math.min(row, 2);
      for (let i = 0; i < count; i += 1) {
        placePart(world, 'box', 150 + i * 52 + row * 8, GROUND_Y - 24 - row * 49, 0);
      }
    }
    placePart(world, 'crate', 200, GROUND_Y - 24 - 4 * 49 - 5, 0);
    placePart(world, 'bomb', 300, GROUND_Y - 18, 0);
    run(world, 3.1);
    scene = { screen: SCREEN_PLAY };
  } else if (name === 'vehicle') {
    // A plank chassis on two nailed wheels, launched off the ramp.
    buildBridge(world);
    const chassis = placePart(world, 'plank', 875, 567, -0.42);
    const wheelA = placePart(world, 'wheel', 830, 587, 0);
    const wheelB = placePart(world, 'wheel', 920, 547, 0);
    world.constraints.push(
      ...nailBodies(chassis, wheelA, 830, 577),
      ...nailBodies(chassis, wheelB, 920, 537),
    );
    for (const body of [chassis, wheelA, wheelB]) {
      body.vx = 430;
      body.vy = -260;
    }
    chassis.av = 0.6;
    placePart(world, 'ball', 420, GROUND_Y - 120, 0);
    run(world, 0.42);
    scene = { screen: SCREEN_PLAY };
  } else {
    // 'build': a half-finished tower, clear of the demo tower, with the next
    // plank ghosted above it; a ball bounces on a spring pad beside it.
    placePart(world, 'box', 360, GROUND_Y - 24, 0);
    placePart(world, 'box', 412, GROUND_Y - 24, 0);
    placePart(world, 'box', 386, GROUND_Y - 72, 0);
    placePart(world, 'box', 386, GROUND_Y - 120, 0);
    placePart(world, 'spring', 520, GROUND_Y - 8, 0);
    const ball = placePart(world, 'ball', 520, GROUND_Y - 200, 0);
    ball.vy = 60;
    placePart(world, 'rope', 980, 100, 0);
    world.ghost = { type: 'plank', x: 386, y: GROUND_Y - 165, angle: 0, valid: true };
    run(world, 1.4);
    world.ghost = { type: 'plank', x: 386, y: GROUND_Y - 165, angle: 0, valid: true };
    scene = { screen: SCREEN_PLAY };
  }
  // Show the honest starting scrap (plus any challenge rewards the scene
  // earned) instead of the staging budget.
  world.scrap = START_SCRAP + world.challenges.filter((c) => c.done).reduce((sum, c) => sum + c.scrap, 0);
  return scene;
}
