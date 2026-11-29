// The part factory: turns a palette entry from config.js into live bodies
// (and, for a rope, a chain of small links plus its constraints). One job:
// knowing what each named part is made of, nothing about the game around it.
import { MATERIALS, PARTS } from './config.js';
import { createBody, createPin, createRopeLink } from './physics.js';

const ROPE_LINKS = 7;
const ROPE_LINK_SPACING = 16;

/**
 * Spawn a part at (x, y) with an angle. Returns { bodies, constraints } to
 * add to the world. A rope hangs from a fixed anchor at the click point.
 */
export function spawnPart(type, x, y, angle = 0) {
  const def = PARTS[type];
  const mat = MATERIALS[def.mat];
  if (type === 'rope') return spawnRope(x, y);
  if (type === 'spring') {
    const pad = createBody({
      shape: 'box',
      x,
      y,
      angle,
      w: def.w,
      h: def.h,
      mat,
      material: 'spring',
      static: true,
      springPad: true,
      label: 'Spring pad',
    });
    return { bodies: [pad], constraints: [] };
  }
  const body = createBody({
    shape: def.shape,
    x,
    y,
    angle,
    w: def.w,
    h: def.h,
    r: def.r,
    mat,
    material: def.mat,
    label: def.name,
  });
  return { bodies: [body], constraints: [] };
}

function spawnRope(x, y) {
  const bodies = [];
  const constraints = [];
  const mat = MATERIALS.rope;
  const anchor = createBody({
    shape: 'circle',
    x,
    y,
    r: 2,
    mat,
    material: 'rope',
    static: true,
    noCollide: true,
    label: 'Rope anchor',
  });
  bodies.push(anchor);
  let prev = anchor;
  for (let i = 0; i < ROPE_LINKS; i += 1) {
    const link = createBody({
      shape: 'circle',
      x,
      y: y + (i + 1) * ROPE_LINK_SPACING,
      r: i === ROPE_LINKS - 1 ? 14 : 6,
      mat: i === ROPE_LINKS - 1 ? MATERIALS.rubber : mat,
      material: i === ROPE_LINKS - 1 ? 'rubber' : 'rope',
      label: i === ROPE_LINKS - 1 ? 'Rope weight' : 'Rope link',
    });
    bodies.push(link);
    constraints.push(createRopeLink(prev, link, ROPE_LINK_SPACING));
    prev = link;
  }
  return { bodies, constraints };
}

/**
 * Pin two bodies together at a world point (the nail tool). Two pins, offset
 * along the contact direction, so the joint holds its angle like a weld.
 * Returns the constraints created.
 */
export function nailBodies(a, b, x, y) {
  const constraints = [];
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const px = -dy / len;
  const py = dx / len;
  for (const off of [-14, 14]) {
    const wx = x + px * off;
    const wy = y + py * off;
    constraints.push(
      createPin(a, b, toLocal(a, wx, wy).x, toLocal(a, wx, wy).y, toLocal(b, wx, wy).x, toLocal(b, wx, wy).y),
    );
  }
  return constraints;
}

/** Pin one body to the world at a point (nail tool with nothing to join to). */
export function nailToWorld(body, x, y) {
  const anchor = createBody({
    shape: 'circle',
    x,
    y,
    r: 2,
    mat: MATERIALS.rope,
    material: 'rope',
    static: true,
    // A constraint point only: it must never collide with the body it pins.
    noCollide: true,
    label: 'Nail anchor',
  });
  const local = toLocal(body, x, y);
  return { bodies: [anchor], constraints: [createPin(body, anchor, local.x, local.y, 0, 0)] };
}

function toLocal(body, wx, wy) {
  const c = Math.cos(-body.angle);
  const s = Math.sin(-body.angle);
  const dx = wx - body.x;
  const dy = wy - body.y;
  return { x: dx * c - dy * s, y: dx * s + dy * c };
}
