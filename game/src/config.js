// World constants, the part catalog and the challenge list for Toppleworks.
// One job: every number the game tunes lives here, so the rest of the code
// reads names instead of literals.
export const WORLD_WIDTH = 1280;
export const WORLD_HEIGHT = 720;
export const GROUND_Y = 640;
export const CHASM_LEFT = 560;
export const CHASM_RIGHT = 720;
export const PIT_Y = 700;
export const STEP = 1 / 120;
export const MAX_BODIES = 140;
export const START_SCRAP = 60;
export const GRAVITY = 1400;

/** The tower zone: stacking above this line wins the Sky Tower challenge. */
export const TOWER_ZONE = { x0: 90, x1: 330, topY: 300 };
/** The bullseye board the player must hit hard. */
export const TARGET = { x: 1120, y: 300, r: 34 };
/** The ramp a vehicle launches off. */
export const RAMP = { x: 880, y: 600, w: 150, h: 16, angle: -0.42 };

/**
 * The build palette. cost is scrap, keys are the keyboard shortcut, and the
 * shape fields are what the part factory turns into a body.
 */
export const PARTS = {
  plank: { name: 'Plank', key: '1', cost: 4, shape: 'box', w: 150, h: 18, mat: 'wood', desc: 'Long wooden beam' },
  beam: { name: 'Beam', key: '2', cost: 6, shape: 'box', w: 190, h: 14, mat: 'metal', desc: 'Heavy steel girder' },
  box: { name: 'Box', key: '3', cost: 3, shape: 'box', w: 48, h: 48, mat: 'wood', desc: 'Wooden crate' },
  crate: { name: 'Crate', key: '4', cost: 4, shape: 'box', w: 58, h: 58, mat: 'stone', desc: 'Dense stone block' },
  ball: { name: 'Ball', key: '5', cost: 3, shape: 'circle', r: 22, mat: 'rubber', desc: 'Bouncy rubber ball' },
  wheel: { name: 'Wheel', key: '6', cost: 5, shape: 'circle', r: 27, mat: 'wheel', desc: 'Rolls freely, low grip' },
  rope: { name: 'Rope', key: '7', cost: 4, shape: 'rope', mat: 'rope', desc: 'Hangs from where you click' },
  spring: { name: 'Spring pad', key: '8', cost: 5, shape: 'spring', w: 90, h: 16, mat: 'spring', desc: 'Launches anything that lands on it' },
  bomb: { name: 'Bomb', key: '9', cost: 8, shape: 'circle', r: 18, mat: 'bomb', desc: 'Explodes 2.5 s after you place it' },
};
export const PART_ORDER = ['plank', 'beam', 'box', 'crate', 'ball', 'wheel', 'rope', 'spring', 'bomb'];

export const TOOLS = {
  grab: { name: 'Grab', key: 'G', desc: 'Drag bodies around, throw them' },
  nail: { name: 'Nail', key: 'N', desc: 'Click two overlapping parts to pin them together, or pin one to the world' },
  delete: { name: 'Delete', key: 'X', desc: 'Click a part to remove it (refunds half its cost)' },
  freeze: { name: 'Freeze', key: 'F', desc: 'Click a part to freeze it in mid-air, click again to thaw' },
};

/**
 * Goals beyond free play. Each has an id, a label for the panel, a reward
 * in points and scrap, and a check the world runs every step.
 */
export const CHALLENGES = [
  { id: 'bridge', name: 'Bridge the Gap', hint: 'Roll a ball across the chasm', points: 500, scrap: 15 },
  { id: 'tower', name: 'Sky Tower', hint: 'Stack parts above the dashed line', points: 400, scrap: 12 },
  { id: 'target', name: 'Bullseye', hint: 'Smash the target board hard', points: 300, scrap: 10 },
  { id: 'demolition', name: 'Demolition', hint: 'Knock 6 tower blocks off their perch', points: 300, scrap: 10 },
];

/** Materials: density, bounce, grip and the colours the renderer uses. */
export const MATERIALS = {
  wood: { density: 0.0016, restitution: 0.15, friction: 0.55, fill: '#b07a3f', edge: '#7d5527' },
  metal: { density: 0.0032, restitution: 0.1, friction: 0.35, fill: '#8d99ae', edge: '#5c6675' },
  stone: { density: 0.0042, restitution: 0.05, friction: 0.7, fill: '#7a7568', edge: '#55524a' },
  rubber: { density: 0.0012, restitution: 0.82, friction: 0.8, fill: '#e4572e', edge: '#a83a1c' },
  wheel: { density: 0.0014, restitution: 0.35, friction: 0.06, fill: '#2b2d42', edge: '#14151f' },
  bomb: { density: 0.002, restitution: 0.2, friction: 0.5, fill: '#22223b', edge: '#0e0e1a' },
  rope: { density: 0.001, restitution: 0.1, friction: 0.4, fill: '#c9a227', edge: '#8a6d1a' },
  spring: { density: 0, restitution: 1.55, friction: 0.4, fill: '#f2c14e', edge: '#a67c00' },
};

export const BEST_KEY = 'toppleworks-best';
