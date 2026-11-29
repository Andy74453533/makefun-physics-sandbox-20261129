// A small 2D rigid-body engine written for this game: circles and boxes,
// gravity and wind, impulse collisions with friction and bounce, pin joints
// (nails and wheel axles), rope links that only pull, and sleep so a settled
// tower costs nothing. Fixed-step, deterministic for a given input sequence.
//
// Bodies carry: shape, x, y, vx, vy, angle, av (angular velocity), w, h, r,
// mass, invMass, inertia, invInertia, restitution, friction, static, frozen,
// sleep (seconds still), and material for the renderer.
import { GRAVITY } from './config.js';

const SLEEP_SPEED = 4;
const SLEEP_ANGULAR = 0.06;
const SLEEP_TIME = 0.9;
const WAKE_SPEED = 70;
const RESTITUTION_SPEED = 45;

let nextBodyId = 1;

/** Make a body from a part definition. Static bodies have infinite mass. */
export function createBody(def) {
  const mat = def.mat;
  const area = def.shape === 'circle' ? Math.PI * def.r * def.r : def.w * def.h;
  const mass = def.static ? 0 : Math.max(0.05, area * mat.density);
  const inertia =
    def.shape === 'circle'
      ? 0.5 * mass * def.r * def.r
      : (mass * (def.w * def.w + def.h * def.h)) / 12;
  return {
    id: nextBodyId++,
    shape: def.shape,
    x: def.x,
    y: def.y,
    vx: def.vx ?? 0,
    vy: def.vy ?? 0,
    angle: def.angle ?? 0,
    av: def.av ?? 0,
    w: def.w ?? 0,
    h: def.h ?? 0,
    r: def.r ?? 0,
    mass,
    invMass: mass === 0 ? 0 : 1 / mass,
    inertia,
    invInertia: inertia === 0 ? 0 : 1 / inertia,
    restitution: mat.restitution,
    friction: mat.friction,
    material: def.material,
    static: !!def.static,
    frozen: !!def.frozen,
    noCollide: !!def.noCollide,
    sleep: 0,
    sleeping: false,
    springPad: !!def.springPad,
    isBomb: def.material === 'bomb',
    fuse: def.fuse ?? 0,
    dead: false,
    spawnX: def.x,
    spawnY: def.y,
    label: def.label ?? '',
  };
}

export function wakeBody(body) {
  body.sleeping = false;
  body.sleep = 0;
}

/** Velocity of a point on a body (its centre plus the spin around it). */
export function pointVelocity(body, px, py) {
  const rx = px - body.x;
  const ry = py - body.y;
  return { x: body.vx - body.av * ry, y: body.vy + body.av * rx };
}

/** Apply an impulse at a point, changing linear and angular velocity. */
export function applyImpulse(body, px, py, ix, iy) {
  if (body.invMass === 0 || body.frozen) return;
  body.vx += ix * body.invMass;
  body.vy += iy * body.invMass;
  const rx = px - body.x;
  const ry = py - body.y;
  body.av += body.invInertia * (rx * iy - ry * ix);
  wakeBody(body);
}

// ---- narrow phase -------------------------------------------------------

function corners(body) {
  const c = Math.cos(body.angle);
  const s = Math.sin(body.angle);
  const hw = body.w / 2;
  const hh = body.h / 2;
  const pts = [
    [-hw, -hh],
    [hw, -hh],
    [hw, hh],
    [-hw, hh],
  ];
  return pts.map(([lx, ly]) => ({ x: body.x + lx * c - ly * s, y: body.y + lx * s + ly * c }));
}

function support(body, nx, ny) {
  let best = null;
  let bestD = -Infinity;
  for (const p of corners(body)) {
    const d = p.x * nx + p.y * ny;
    if (d > bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

/** Circle against circle. Returns a contact or null. */
function circleCircle(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const distSq = dx * dx + dy * dy;
  const radii = a.r + b.r;
  if (distSq >= radii * radii || distSq === 0) return null;
  const dist = Math.sqrt(distSq);
  const nx = dx / dist;
  const ny = dy / dist;
  return {
    a,
    b,
    nx,
    ny,
    pen: radii - dist,
    px: a.x + nx * (a.r - (radii - dist) / 2),
    py: a.y + ny * (a.r - (radii - dist) / 2),
  };
}

/** Circle against box. `circle` first, `box` second. */
function circleBox(circle, box) {
  const c = Math.cos(-box.angle);
  const s = Math.sin(-box.angle);
  const dx = circle.x - box.x;
  const dy = circle.y - box.y;
  const lx = dx * c - dy * s;
  const ly = dx * s + dy * c;
  const hw = box.w / 2;
  const hh = box.h / 2;
  const cx = Math.max(-hw, Math.min(hw, lx));
  const cy = Math.max(-hh, Math.min(hh, ly));
  let nx;
  let ny;
  let pen;
  let px;
  let py;
  if (cx === lx && cy === ly) {
    // Centre inside the box: push out along the shallowest axis.
    const pushX = hw - Math.abs(lx);
    const pushY = hh - Math.abs(ly);
    if (pushX < pushY) {
      nx = lx >= 0 ? 1 : -1;
      ny = 0;
      pen = pushX + circle.r;
    } else {
      nx = 0;
      ny = ly >= 0 ? 1 : -1;
      pen = pushY + circle.r;
    }
    px = circle.x;
    py = circle.y;
  } else {
    const ddx = lx - cx;
    const ddy = ly - cy;
    const distSq = ddx * ddx + ddy * ddy;
    if (distSq >= circle.r * circle.r) return null;
    const dist = Math.sqrt(distSq);
    const ux = ddx / dist;
    const uy = ddy / dist;
    // Back to world space; normal points from the box toward the circle.
    const wc = Math.cos(box.angle);
    const ws = Math.sin(box.angle);
    nx = ux * wc - uy * ws;
    ny = ux * ws + uy * wc;
    pen = circle.r - dist;
    const cc = Math.cos(box.angle);
    const ss = Math.sin(box.angle);
    px = box.x + cx * cc - cy * ss;
    py = box.y + cx * ss + cy * cc;
  }
  // The engine's contacts always point from a to b; here a is the circle.
  return { a: circle, b: box, nx: -nx, ny: -ny, pen, px, py };
}

/** The two vertices of the face whose outward normal best matches `normal`. */
function faceVertices(body, normal) {
  const c = Math.cos(body.angle);
  const s = Math.sin(body.angle);
  const axes = [
    { x: c, y: s, half: body.w / 2, other: body.h / 2 },
    { x: -s, y: c, half: body.h / 2, other: body.w / 2 },
  ];
  let best = axes[0];
  let bestD = -1;
  for (const ax of axes) {
    const d = Math.abs(ax.x * normal.x + ax.y * normal.y);
    if (d > bestD) {
      bestD = d;
      best = ax;
    }
  }
  const sign = best.x * normal.x + best.y * normal.y >= 0 ? 1 : -1;
  const fx = body.x + best.x * best.half * sign;
  const fy = body.y + best.y * best.half * sign;
  const tx = -best.y;
  const ty = best.x;
  return {
    center: { x: fx, y: fy },
    tangent: { x: tx, y: ty },
    half: best.other,
    points: [
      { x: fx + tx * best.other, y: fy + ty * best.other },
      { x: fx - tx * best.other, y: fy - ty * best.other },
    ],
  };
}

/** Clip the segment against the half-plane dot(p - origin, dir) <= 0. */
function clipSegment(points, origin, dir) {
  const out = [];
  const d0 = (points[0].x - origin.x) * dir.x + (points[0].y - origin.y) * dir.y;
  const d1 = (points[1].x - origin.x) * dir.x + (points[1].y - origin.y) * dir.y;
  if (d0 <= 0) out.push(points[0]);
  if (d1 <= 0) out.push(points[1]);
  if ((d0 <= 0) !== (d1 <= 0)) {
    const t = d0 / (d0 - d1);
    out.push({
      x: points[0].x + (points[1].x - points[0].x) * t,
      y: points[0].y + (points[1].y - points[0].y) * t,
    });
  }
  return out;
}

/**
 * Box against box by the separating axis theorem, with a clipped face
 * manifold: the incident face is clipped against the reference face, so a
 * box resting on another gets two contacts spanning the overlap and no
 * spurious torque. Returns an array of contacts (empty when separated).
 */
function boxBox(a, b) {
  const axes = [];
  for (const body of [a, b]) {
    const c = Math.cos(body.angle);
    const s = Math.sin(body.angle);
    axes.push({ x: c, y: s, owner: body });
    axes.push({ x: -s, y: c, owner: body });
  }
  let minOverlap = Infinity;
  let bestAxis = null;
  let refBody = null;
  for (const axis of axes) {
    let minA = Infinity;
    let maxA = -Infinity;
    let minB = Infinity;
    let maxB = -Infinity;
    for (const p of corners(a)) {
      const d = p.x * axis.x + p.y * axis.y;
      if (d < minA) minA = d;
      if (d > maxA) maxA = d;
    }
    for (const p of corners(b)) {
      const d = p.x * axis.x + p.y * axis.y;
      if (d < minB) minB = d;
      if (d > maxB) maxB = d;
    }
    const overlap = Math.min(maxA, maxB) - Math.max(minA, minB);
    if (overlap <= 0) return [];
    if (overlap < minOverlap) {
      minOverlap = overlap;
      bestAxis = axis;
      refBody = axis.owner;
    }
  }
  // The normal points from a toward b. Pick the min-axis sign from the
  // incident body's closest vertex to the reference centre: the
  // centre-to-centre vector lies when one body is huge and offset (a ground
  // slab's centre is far left of a ramp sitting on it), which picks the
  // wrong reference face and invents a huge penetration.
  const incBody = refBody === a ? b : a;
  let closest = null;
  let closestD = Infinity;
  for (const p of corners(incBody)) {
    const d = (p.x - refBody.x) ** 2 + (p.y - refBody.y) ** 2;
    if (d < closestD) {
      closestD = d;
      closest = p;
    }
  }
  // refNormal points from the reference body toward the incident body.
  let refNormal = { x: bestAxis.x, y: bestAxis.y };
  if ((closest.x - refBody.x) * refNormal.x + (closest.y - refBody.y) * refNormal.y < 0) {
    refNormal = { x: -refNormal.x, y: -refNormal.y };
  }
  const normal = refBody === a ? refNormal : { x: -refNormal.x, y: -refNormal.y };
  const nx = normal.x;
  const ny = normal.y;
  // Clip the incident face against the reference face's side planes and
  // keep the points that have penetrated the reference body. If that
  // orientation finds nothing (the reference body is the one doing the
  // penetrating, e.g. a ramp corner sunk into the ground), swap the roles:
  // the other body's face is the one being penetrated.
  const buildManifold = (ref, inc, refN) => {
    const refFace = faceVertices(ref, refN);
    const incFace = faceVertices(inc, { x: -refN.x, y: -refN.y });
    const t = refFace.tangent;
    const side1 = { x: refFace.center.x + t.x * refFace.half, y: refFace.center.y + t.y * refFace.half };
    const side2 = { x: refFace.center.x - t.x * refFace.half, y: refFace.center.y - t.y * refFace.half };
    let clipped = clipSegment(incFace.points, side1, t);
    if (clipped.length < 2) return [];
    clipped = clipSegment(clipped, side2, { x: -t.x, y: -t.y });
    const out = [];
    for (const p of clipped) {
      const separation = (p.x - refFace.center.x) * refN.x + (p.y - refFace.center.y) * refN.y;
      if (separation <= 0.5) {
        out.push({ a, b, nx, ny, pen: Math.max(0.5, -separation), px: p.x, py: p.y });
      }
    }
    return out;
  };
  let contacts = buildManifold(refBody, incBody, refNormal);
  if (contacts.length === 0) {
    contacts = buildManifold(incBody, refBody, { x: -refNormal.x, y: -refNormal.y });
  }
  if (contacts.length === 0) {
    // A graze with no point past the reference plane: one contact at the
    // midpoint of the deepest points toward each other.
    const pA = support(a, nx, ny);
    const pB = support(b, -nx, -ny);
    contacts.push({ a, b, nx, ny, pen: minOverlap, px: (pA.x + pB.x) / 2, py: (pA.y + pB.y) / 2 });
  }
  return contacts;
}

function collide(a, b) {
  if (a.shape === 'circle' && b.shape === 'circle') {
    const hit = circleCircle(a, b);
    return hit ? [hit] : [];
  }
  if (a.shape === 'circle' && b.shape === 'box') {
    const hit = circleBox(a, b);
    return hit ? [hit] : [];
  }
  if (a.shape === 'box' && b.shape === 'circle') {
    const hit = circleBox(b, a);
    if (!hit) return [];
    return [{ a, b, nx: -hit.nx, ny: -hit.ny, pen: hit.pen, px: hit.px, py: hit.py }];
  }
  return boxBox(a, b);
}

// ---- solver -------------------------------------------------------------

/** One contact's normal + friction impulse, with angular effects. */
function solveContact(contact) {
  const { a, b, nx, ny, px, py } = contact;
  const invMass = a.invMass + b.invMass;
  if (invMass === 0) return 0;
  const rAx = px - a.x;
  const rAy = py - a.y;
  const rBx = px - b.x;
  const rBy = py - b.y;
  const vAx = a.vx - a.av * rAy;
  const vAy = a.vy + a.av * rAx;
  const vBx = b.vx - b.av * rBy;
  const vBy = b.vy + b.av * rBx;
  const rvx = vBx - vAx;
  const rvy = vBy - vAy;
  const vn = rvx * nx + rvy * ny;
  const rnA = rAx * ny - rAy * nx;
  const rnB = rBx * ny - rBy * nx;
  const denom = invMass + a.invInertia * rnA * rnA + b.invInertia * rnB * rnB;
  let applied = 0;
  if (vn < 0) {
    const restitution = vn < -RESTITUTION_SPEED ? Math.max(a.restitution, b.restitution) : 0;
    const jn = (-(1 + restitution) * vn) / denom;
    applyImpulse(a, px, py, -jn * nx, -jn * ny);
    applyImpulse(b, px, py, jn * nx, jn * ny);
    applied = jn;
    // Friction along the tangent, from the velocities after the normal
    // impulse, capped by Coulomb's law.
    const tx = -ny;
    const ty = nx;
    const vAx2 = a.vx - a.av * rAy;
    const vAy2 = a.vy + a.av * rAx;
    const vBx2 = b.vx - b.av * rBy;
    const vBy2 = b.vy + b.av * rBx;
    const vt = (vBx2 - vAx2) * tx + (vBy2 - vAy2) * ty;
    const rtA = rAx * ty - rAy * tx;
    const rtB = rBx * ty - rBy * tx;
    const denomT = invMass + a.invInertia * rtA * rtA + b.invInertia * rtB * rtB;
    const mu = Math.sqrt(a.friction * b.friction);
    let jt = -vt / denomT;
    jt = Math.max(-mu * jn, Math.min(mu * jn, jt));
    applyImpulse(a, px, py, -jt * tx, -jt * ty);
    applyImpulse(b, px, py, jt * tx, jt * ty);
  }
  return applied;
}

/** Push overlapping bodies apart along the contact normal. */
function correctContact(contact) {
  const { a, b, nx, ny, pen } = contact;
  const invMass = a.invMass + b.invMass;
  if (invMass === 0 || pen <= 0.5) return;
  // A face pair has two contacts for one overlap: split the correction
  // between them, or the pair is pushed apart twice as far as it overlaps.
  const share = contact.share ?? 1;
  const push = ((pen - 0.5) * 0.7 * share) / invMass;
  a.x -= nx * push * a.invMass;
  a.y -= ny * push * a.invMass;
  b.x += nx * push * b.invMass;
  b.y += ny * push * b.invMass;
}

// ---- constraints --------------------------------------------------------

/**
 * A pin holds two anchor points together: a nail between two parts, or a
 * wheel axle on a chassis. Anchors are local offsets on each body.
 */
export function createPin(a, b, ax, ay, bx, by) {
  return { kind: 'pin', a, b, ax, ay, bx, by };
}

/** A rope link only pulls: two bodies may come closer, never further apart. */
export function createRopeLink(a, b, rest) {
  return { kind: 'rope', a, b, rest };
}

function worldAnchor(body, lx, ly) {
  const c = Math.cos(body.angle);
  const s = Math.sin(body.angle);
  return { x: body.x + lx * c - ly * s, y: body.y + lx * s + ly * c };
}

/**
 * A pin as a velocity constraint: the two anchor points must stop moving
 * apart, and a slice of their position error is fed back as velocity
 * (Baumgarte bias), so a nailed joint holds a hanging body instead of
 * letting it accelerate through the joint. Solved as a 2x2 system over the
 * anchor velocities, with angular effects, like a contact.
 */
function solvePinVelocity(con, dt) {
  const pA = worldAnchor(con.a, con.ax, con.ay);
  const pB = worldAnchor(con.b, con.bx, con.by);
  const ex = pB.x - pA.x;
  const ey = pB.y - pA.y;
  const vA = pointVelocity(con.a, pA.x, pA.y);
  const vB = pointVelocity(con.b, pB.x, pB.y);
  const rvx = vB.x - vA.x;
  const rvy = vB.y - vA.y;
  // Correct a fifth of the position error per step as velocity.
  const bias = 0.2 / dt;
  const tx = -(rvx + bias * ex);
  const ty = -(rvy + bias * ey);
  const rAx = pA.x - con.a.x;
  const rAy = pA.y - con.a.y;
  const rBx = pB.x - con.b.x;
  const rBy = pB.y - con.b.y;
  const invMass = con.a.invMass + con.b.invMass;
  const kxx = invMass + con.a.invInertia * rAy * rAy + con.b.invInertia * rBy * rBy;
  const kyy = invMass + con.a.invInertia * rAx * rAx + con.b.invInertia * rBx * rBx;
  const kxy = -(con.a.invInertia * rAx * rAy + con.b.invInertia * rBx * rBy);
  // K is [[kxx, kxy], [-kxy, kyy]]: its determinant is kxx*kyy + kxy^2, and
  // its inverse is [[kyy, -kxy], [kxy, kxx]] / det. Getting either sign
  // wrong pumps energy into the joint instead of removing it.
  const det = kxx * kyy + kxy * kxy;
  if (det === 0) return;
  const jx = (kyy * tx - kxy * ty) / det;
  const jy = (kxy * tx + kxx * ty) / det;
  applyImpulse(con.a, pA.x, pA.y, -jx, -jy);
  applyImpulse(con.b, pB.x, pB.y, jx, jy);
}

/**
 * A rope link as a velocity constraint: when two links move apart faster
 * than the rope allows, cancel the separating velocity. A slack rope
 * (links moving together) is left alone. Impulses go through the centres,
 * so a rope never spins a link.
 */
function solveRopeVelocity(con) {
  const dx = con.b.x - con.a.x;
  const dy = con.b.y - con.a.y;
  const dist = Math.hypot(dx, dy);
  if (dist === 0) return;
  const nx = dx / dist;
  const ny = dy / dist;
  const vn = (con.b.vx - con.a.vx) * nx + (con.b.vy - con.a.vy) * ny;
  if (vn <= 0) return;
  const invMass = con.a.invMass + con.b.invMass;
  if (invMass === 0) return;
  const j = -vn / invMass;
  applyImpulse(con.a, con.a.x, con.a.y, -j * nx, -j * ny);
  applyImpulse(con.b, con.b.x, con.b.y, j * nx, j * ny);
}

function solveConstraint(con) {
  if (con.kind === 'pin') return; // Pins are solved as velocity constraints.
  const dx = con.b.x - con.a.x;
  const dy = con.b.y - con.a.y;
  const dist = Math.hypot(dx, dy);
  if (dist <= con.rest || dist === 0) return;
  const invMass = con.a.invMass + con.b.invMass;
  if (invMass === 0) return;
  const diff = (dist - con.rest) / dist;
  const k = 0.7 / invMass;
  con.a.x += dx * diff * k * con.a.invMass;
  con.a.y += dy * diff * k * con.a.invMass;
  con.b.x -= dx * diff * k * con.b.invMass;
  con.b.y -= dy * diff * k * con.b.invMass;
}

// ---- the step -----------------------------------------------------------

/**
 * Advance the physics state by dt. `state` holds bodies, constraints,
 * gravityScale, wind and an events array the caller reads for impacts.
 * Returns nothing; impacts are pushed as {a, b, speed, x, y}.
 */
export function stepPhysics(state, dt) {
  const gravity = GRAVITY * (state.gravityScale ?? 1);
  const wind = state.wind ?? 0;
  for (const body of state.bodies) {
    if (body.static || body.frozen || body.sleeping || body.dead) continue;
    body.vy += gravity * dt;
    body.vx += wind * dt;
    body.vx *= 0.999;
    body.vy *= 0.999;
    body.av *= 0.995;
    body.x += body.vx * dt;
    body.y += body.vy * dt;
    body.angle += body.av * dt;
  }

  // Broad phase: naive pairs, the body count is capped low.
  const bodies = state.bodies;
  const contacts = [];
  for (let i = 0; i < bodies.length; i += 1) {
    const a = bodies[i];
    if (a.dead || a.noCollide) continue;
    for (let j = i + 1; j < bodies.length; j += 1) {
      const b = bodies[j];
      if (b.dead || b.noCollide) continue;
      if (a.static && b.static) continue;
      if (a.frozen && b.frozen) continue;
      // A rough circle around each body, cheap enough to skip far pairs.
      const ra = a.shape === 'circle' ? a.r : Math.hypot(a.w, a.h) / 2;
      const rb = b.shape === 'circle' ? b.r : Math.hypot(b.w, b.h) / 2;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      if (dx * dx + dy * dy > (ra + rb) * (ra + rb)) continue;
      const hits = collide(a, b);
      for (const hit of hits) {
        // A hard hit wakes a sleeping body so towers really topple.
        const rvx = b.vx - a.vx;
        const rvy = b.vy - a.vy;
        if (Math.hypot(rvx, rvy) > WAKE_SPEED) {
          wakeBody(a);
          wakeBody(b);
        }
        if ((a.sleeping && b.sleeping) || (a.frozen && b.static) || (b.frozen && a.static)) continue;
        contacts.push(hit);
      }
    }
  }

  // Split each pair's positional correction across its contacts (a face pair
  // has two): without this, two contacts push the pair apart twice as far.
  const pairCounts = new Map();
  for (const contact of contacts) {
    const key = contact.a.id < contact.b.id ? `${contact.a.id}:${contact.b.id}` : `${contact.b.id}:${contact.a.id}`;
    pairCounts.set(key, (pairCounts.get(key) ?? 0) + 1);
  }
  for (const contact of contacts) {
    const key = contact.a.id < contact.b.id ? `${contact.a.id}:${contact.b.id}` : `${contact.b.id}:${contact.a.id}`;
    contact.share = 1 / pairCounts.get(key);
  }

  const pins = state.constraints.filter((c) => c.kind === 'pin');
  const ropes = state.constraints.filter((c) => c.kind === 'rope');
  for (let iter = 0; iter < 8; iter += 1) {
    for (const contact of contacts) {
      const jn = solveContact(contact);
      if (iter === 0 && jn > 0) {
        const rvx = contact.b.vx - contact.a.vx;
        const rvy = contact.b.vy - contact.a.vy;
        const speed = Math.abs(rvx * contact.nx + rvy * contact.ny);
        if (speed > 120) {
          state.events.push({ type: 'impact', a: contact.a, b: contact.b, speed, x: contact.px, y: contact.py });
        }
      }
    }
    // Pins and ropes as velocity constraints, so a nailed joint or a rope
    // holds a body that gravity keeps pulling at.
    for (const pin of pins) solvePinVelocity(pin, dt);
    for (const rope of ropes) solveRopeVelocity(rope);
  }
  for (const contact of contacts) correctContact(contact);
  for (let iter = 0; iter < 4; iter += 1) {
    for (const con of ropes) solveConstraint(con);
  }
  // No second positional pass: the contacts above were measured before the
  // first pass moved the bodies, so correcting them again with the same
  // penetration over-separates by 40% — a ramp sunk 19px into the ground
  // pops 27px up and its end face stands proud, blocking the ball.
  state.contactCount = contacts.length;
  state.maxPen = contacts.reduce((m, c) => Math.max(m, c.pen), 0);
  state.contacts = contacts;
  // Sleep last, on the settled velocities: a body at rest stops costing steps.
  for (const body of state.bodies) {
    if (body.static || body.frozen || body.dead) continue;
    if (Math.abs(body.vx) < SLEEP_SPEED && Math.abs(body.vy) < SLEEP_SPEED && Math.abs(body.av) < SLEEP_ANGULAR) {
      body.sleep += dt;
      if (body.sleep > SLEEP_TIME) body.sleeping = true;
    } else {
      body.sleep = 0;
    }
  }
}
