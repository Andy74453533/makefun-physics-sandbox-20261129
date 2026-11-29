// Mouse, keyboard and tool input. One job: turn pointer and key events into
// world actions — place a part, grab and throw a body, nail two parts
// together, delete, freeze — and keep the ghost preview where the cursor is.
import { PARTS, TOOLS } from './config.js';
import { computeView } from './render.js';
import { wakeBody } from './physics.js';
import { nailBodies, nailToWorld } from './parts.js';
import { placePart, removeBody } from './world.js';

/** The topmost live body whose shape contains the point, or null. */
export function bodyAtPoint(world, x, y) {
  for (let i = world.bodies.length - 1; i >= 0; i -= 1) {
    const b = world.bodies[i];
    if (b.dead || b.static) continue;
    if (b.shape === 'circle') {
      if (Math.hypot(x - b.x, y - b.y) <= b.r) return b;
    } else {
      const c = Math.cos(-b.angle);
      const s = Math.sin(-b.angle);
      const dx = x - b.x;
      const dy = y - b.y;
      const lx = dx * c - dy * s;
      const ly = dx * s + dy * c;
      if (Math.abs(lx) <= b.w / 2 && Math.abs(ly) <= b.h / 2) return b;
    }
  }
  return null;
}

export function createInput(canvas, world) {
  const input = {
    mouse: { x: 0, y: 0, down: false },
    selectedPart: 'plank',
    tool: 'part',
    angle: 0,
    grabbed: null,
    hovered: null,
    pendingNail: null,
    /** Set by the boot code: false while the title or pause screen is up. */
    canAct: null,
    /** The UI calls these when a toolbar button or key is pressed. */
    onSelect: null,
  };

  function toWorld(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const view = computeView(canvas);
    return {
      x: (clientX - rect.left - view.ox) / view.scale,
      y: (clientY - rect.top - view.oy) / view.scale,
    };
  }

  function selectPart(name) {
    if (!PARTS[name]) return;
    input.selectedPart = name;
    input.tool = 'part';
    input.pendingNail = null;
    if (input.onSelect) input.onSelect();
  }

  function selectTool(name) {
    if (!TOOLS[name]) return;
    input.tool = name;
    input.pendingNail = null;
    if (input.onSelect) input.onSelect();
  }

  function updateGhost() {
    if (input.tool !== 'part') {
      world.ghost = null;
      return;
    }
    const def = PARTS[input.selectedPart];
    world.ghost = {
      type: input.selectedPart,
      x: input.mouse.x,
      y: input.mouse.y,
      angle: input.angle,
      valid: world.scrap >= def.cost,
    };
  }

  function useTool(button) {
    if (input.canAct && !input.canAct()) return;
    const p = { x: input.mouse.x, y: input.mouse.y };
    if (input.tool === 'part') {
      const placed = placePart(world, input.selectedPart, p.x, p.y, input.angle);
      if (placed && world.onSound) world.onSound('place');
      return;
    }
    if (input.tool === 'grab') {
      const body = bodyAtPoint(world, p.x, p.y);
      if (body) {
        input.grabbed = body;
        wakeBody(body);
      }
      return;
    }
    if (input.tool === 'delete') {
      const body = bodyAtPoint(world, p.x, p.y);
      if (body && removeBody(world, body) && world.onSound) world.onSound('delete');
      return;
    }
    if (input.tool === 'freeze') {
      const body = bodyAtPoint(world, p.x, p.y);
      if (body) {
        body.frozen = !body.frozen;
        body.vx = 0;
        body.vy = 0;
        body.av = 0;
        if (!body.frozen) wakeBody(body);
        if (world.onSound) world.onSound(body.frozen ? 'freeze' : 'place');
      }
      return;
    }
    if (input.tool === 'nail') {
      const body = bodyAtPoint(world, p.x, p.y);
      if (!body) {
        input.pendingNail = null;
        return;
      }
      if (!input.pendingNail) {
        input.pendingNail = { body, x: p.x, y: p.y };
        return;
      }
      const first = input.pendingNail;
      input.pendingNail = null;
      if (first.body === body) {
        // Same part twice: nail it to the world where it stands.
        const { bodies, constraints } = nailToWorld(body, p.x, p.y);
        world.bodies.push(...bodies);
        world.constraints.push(...constraints);
      } else {
        const cons = nailBodies(first.body, body, (first.x + p.x) / 2, (first.y + p.y) / 2);
        world.constraints.push(...cons);
      }
      if (world.onSound) world.onSound('nail');
    }
  }

  canvas.addEventListener('pointerdown', (e) => {
    const p = toWorld(e.clientX, e.clientY);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
    input.mouse.down = true;
    canvas.setPointerCapture(e.pointerId);
    if (e.button === 2) {
      const body = bodyAtPoint(world, p.x, p.y);
      if (body) removeBody(world, body);
      return;
    }
    useTool(e.button);
  });

  canvas.addEventListener('pointermove', (e) => {
    const p = toWorld(e.clientX, e.clientY);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
    input.hovered = bodyAtPoint(world, p.x, p.y);
    updateGhost();
  });

  canvas.addEventListener('pointerup', () => {
    input.mouse.down = false;
    input.grabbed = null;
  });

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    input.angle += (e.deltaY > 0 ? 1 : -1) * Math.PI / 12;
    updateGhost();
  }, { passive: false });

  window.addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    for (const [name, def] of Object.entries(PARTS)) {
      if (e.key === def.key) {
        selectPart(name);
        return;
      }
    }
    for (const [name, def] of Object.entries(TOOLS)) {
      if (e.key.toLowerCase() === def.key.toLowerCase()) {
        selectTool(name);
        return;
      }
    }
    if (e.key.toLowerCase() === 'r') {
      input.angle += Math.PI / 12;
      updateGhost();
    }
  });

  /** Pull a grabbed body toward the cursor; call every frame before stepping. */
  input.applyGrab = () => {
    const body = input.grabbed;
    if (!body || body.dead) {
      input.grabbed = null;
      return;
    }
    const tx = (input.mouse.x - body.x) * 14;
    const ty = (input.mouse.y - body.y) * 14;
    const cap = 1000;
    body.vx = Math.max(-cap, Math.min(cap, tx));
    body.vy = Math.max(-cap, Math.min(cap, ty));
    body.av *= 0.9;
  };

  input.selectPart = selectPart;
  input.selectTool = selectTool;
  input.updateGhost = updateGhost;
  return input;
}
