// The canvas renderer: sky, ground, materials with texture, ropes, particles,
// the ghost preview, and the title/pause overlays. One job: painting what
// the world holds, never changing it.
import {
  CHASM_LEFT,
  CHASM_RIGHT,
  GROUND_Y,
  MATERIALS,
  PARTS,
  TARGET,
  TOWER_ZONE,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './config.js';

/** Fit the 1280x720 world into the canvas, letterboxed. */
export function computeView(canvas) {
  const cw = canvas.width;
  const ch = canvas.height;
  const scale = Math.min(cw / WORLD_WIDTH, ch / WORLD_HEIGHT);
  return { scale, ox: (cw - WORLD_WIDTH * scale) / 2, oy: (ch - WORLD_HEIGHT * scale) / 2 };
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function drawSky(world) {
    const g = ctx.createLinearGradient(0, 0, 0, WORLD_HEIGHT);
    g.addColorStop(0, '#7ec8e3');
    g.addColorStop(0.6, '#bfe6f2');
    g.addColorStop(1, '#f6e8c8');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    // Sun.
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.arc(1120, 90, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 217, 77, 0.25)';
    ctx.beginPath();
    ctx.arc(1120, 90, 62, 0, Math.PI * 2);
    ctx.fill();
    // Drifting clouds, placed deterministically so screenshots are stable.
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    for (let i = 0; i < 5; i += 1) {
      const cx = ((i * 317 + world.time * 14) % 1500) - 110;
      const cy = 60 + i * 38;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 62, 20, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 40, cy + 6, 44, 16, 0, 0, Math.PI * 2);
      ctx.ellipse(cx - 42, cy + 8, 40, 14, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Distant hills.
    ctx.fillStyle = '#8fc98a';
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    ctx.quadraticCurveTo(300, 520, 640, GROUND_Y);
    ctx.quadraticCurveTo(950, 540, WORLD_WIDTH, GROUND_Y);
    ctx.lineTo(WORLD_WIDTH, WORLD_HEIGHT);
    ctx.lineTo(0, WORLD_HEIGHT);
    ctx.fill();
  }

  function drawGround() {
    // Left and right ground slabs with grass tops.
    for (const [x0, x1] of [[0, CHASM_LEFT], [CHASM_RIGHT, WORLD_WIDTH]]) {
      ctx.fillStyle = '#8a6b46';
      ctx.fillRect(x0, GROUND_Y, x1 - x0, WORLD_HEIGHT - GROUND_Y);
      ctx.fillStyle = '#6f8f4f';
      ctx.fillRect(x0, GROUND_Y, x1 - x0, 14);
      ctx.fillStyle = '#5d7a40';
      for (let x = x0 + 12; x < x1; x += 46) {
        ctx.fillRect(x, GROUND_Y + 14, 26, 4);
        ctx.fillRect(x + 8, GROUND_Y + 26, 18, 4);
      }
    }
    // The pit at the bottom of the chasm.
    ctx.fillStyle = '#5d4a33';
    ctx.fillRect(CHASM_LEFT, 660, CHASM_RIGHT - CHASM_LEFT, WORLD_HEIGHT - 660);
    ctx.fillStyle = '#c9a227';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('THE GAP', (CHASM_LEFT + CHASM_RIGHT) / 2, 692);
    // Tower zone marker.
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.moveTo(TOWER_ZONE.x0, TOWER_ZONE.topY);
    ctx.lineTo(TOWER_ZONE.x1, TOWER_ZONE.topY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('SKY TOWER LINE', TOWER_ZONE.x0 + 4, TOWER_ZONE.topY - 8);
  }

  /** Deterministic speckle positions from a body's id. */
  function speckle(body, n, range, size) {
    const pts = [];
    let seed = body.id * 2654435761;
    for (let i = 0; i < n; i += 1) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const x = ((seed >>> 8) % 1000) / 1000;
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const y = ((seed >>> 8) % 1000) / 1000;
      pts.push({ x: (x - 0.5) * range, y: (y - 0.5) * range, s: size });
    }
    return pts;
  }

  function drawBoxBody(body) {
    const mat = MATERIALS[body.material];
    ctx.save();
    ctx.translate(body.x, body.y);
    ctx.rotate(body.angle);
    ctx.fillStyle = mat.fill;
    ctx.strokeStyle = mat.edge;
    ctx.lineWidth = 2;
    ctx.fillRect(-body.w / 2, -body.h / 2, body.w, body.h);
    ctx.strokeRect(-body.w / 2, -body.h / 2, body.w, body.h);
    if (body.material === 'wood') {
      ctx.strokeStyle = 'rgba(125,85,39,0.6)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-body.w / 2 + 4, -body.h / 6);
      ctx.lineTo(body.w / 2 - 4, -body.h / 6);
      ctx.moveTo(-body.w / 2 + 4, body.h / 6);
      ctx.lineTo(body.w / 2 - 4, body.h / 6);
      ctx.stroke();
    } else if (body.material === 'metal') {
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(-body.w / 2, -body.h / 2, body.w, 4);
      ctx.fillStyle = mat.edge;
      for (const [rx, ry] of [[-body.w / 2 + 8, -body.h / 2 + 5], [body.w / 2 - 8, -body.h / 2 + 5], [-body.w / 2 + 8, body.h / 2 - 5], [body.w / 2 - 8, body.h / 2 - 5]]) {
        ctx.beginPath();
        ctx.arc(rx, ry, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (body.material === 'stone') {
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      for (const p of speckle(body, 6, body.w, 2)) ctx.fillRect(p.x, p.y, p.s, p.s);
    } else if (body.material === 'spring') {
      ctx.fillStyle = '#22223b';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('BOING', 0, 5);
    }
    if (body.frozen) {
      ctx.fillStyle = 'rgba(120,200,255,0.35)';
      ctx.fillRect(-body.w / 2, -body.h / 2, body.w, body.h);
      ctx.fillStyle = '#dff3ff';
      ctx.font = 'bold 16px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('❄', 0, 6);
    }
    ctx.restore();
  }

  function drawCircleBody(body, world) {
    const mat = MATERIALS[body.material];
    if (body.material === 'wheel') {
      ctx.save();
      ctx.translate(body.x, body.y);
      ctx.fillStyle = mat.fill;
      ctx.beginPath();
      ctx.arc(0, 0, body.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = mat.edge;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.rotate(body.angle);
      ctx.strokeStyle = '#c9ced6';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-body.r + 4, 0);
      ctx.lineTo(body.r - 4, 0);
      ctx.moveTo(0, -body.r + 4);
      ctx.lineTo(0, body.r - 4);
      ctx.stroke();
      ctx.fillStyle = '#8d99ae';
      ctx.beginPath();
      ctx.arc(0, 0, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }
    if (body.material === 'bomb') {
      ctx.save();
      ctx.translate(body.x, body.y);
      ctx.fillStyle = mat.fill;
      ctx.beginPath();
      ctx.arc(0, 0, body.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#f2c14e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -body.r);
      ctx.quadraticCurveTo(8, -body.r - 10, 14, -body.r - 8);
      ctx.stroke();
      const flicker = 3 + Math.sin(world.time * 30) * 1.5;
      ctx.fillStyle = '#ffb703';
      ctx.beginPath();
      ctx.arc(14, -body.r - 8, flicker, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(Math.max(0, body.fuse).toFixed(1), 0, 4);
      ctx.restore();
      return;
    }
    const g = ctx.createRadialGradient(body.x - body.r * 0.3, body.y - body.r * 0.3, body.r * 0.2, body.x, body.y, body.r);
    g.addColorStop(0, '#ff8a5c');
    g.addColorStop(1, mat.fill);
    ctx.fillStyle = body.material === 'rope' ? mat.fill : g;
    ctx.beginPath();
    ctx.arc(body.x, body.y, body.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = mat.edge;
    ctx.lineWidth = 2;
    ctx.stroke();
    if (body.material === 'rubber' && body.r > 10) {
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath();
      ctx.ellipse(body.x - body.r * 0.35, body.y - body.r * 0.4, body.r * 0.3, body.r * 0.18, -0.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawTarget() {
    const { x, y, r } = TARGET;
    ctx.save();
    ctx.translate(x, y);
    for (const [rr, color] of [[r, '#e63946'], [r * 0.68, '#fff'], [r * 0.38, '#e63946']]) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(0, 0, rr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = '#22223b';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('BULLSEYE', x, y + r + 18);
  }

  function drawBody(body, world) {
    if (body.noCollide) return;
    if (body.label === 'Ground' || body.label === 'Wall' || body.label === 'Pit floor') return;
    if (body.label === 'Target') {
      drawTarget();
      return;
    }
    if (body.shape === 'box') drawBoxBody(body);
    else drawCircleBody(body, world);
  }

  function drawConstraints(world) {
    ctx.strokeStyle = '#8a6d1a';
    ctx.lineWidth = 3;
    for (const con of world.constraints) {
      if (con.kind === 'rope') {
        ctx.beginPath();
        ctx.moveTo(con.a.x, con.a.y);
        ctx.lineTo(con.b.x, con.b.y);
        ctx.stroke();
      } else {
        // A nail: a small cross where the pin holds.
        const ax = (con.a.x + con.b.x) / 2;
        const ay = (con.a.y + con.b.y) / 2;
        ctx.strokeStyle = '#e63946';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(ax - 5, ay);
        ctx.lineTo(ax + 5, ay);
        ctx.moveTo(ax, ay - 5);
        ctx.lineTo(ax, ay + 5);
        ctx.stroke();
        ctx.strokeStyle = '#8a6d1a';
      }
    }
  }

  function drawParticles(world) {
    for (const p of world.particles) {
      const alpha = 1 - p.life / p.maxLife;
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawGhost(world) {
    const ghost = world.ghost;
    if (!ghost) return;
    const def = PARTS[ghost.type];
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.translate(ghost.x, ghost.y);
    ctx.rotate(ghost.angle);
    ctx.fillStyle = ghost.valid ? '#2a9d8f' : '#e63946';
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    if (def.shape === 'circle') {
      ctx.beginPath();
      ctx.arc(0, 0, def.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillRect(-def.w / 2, -def.h / 2, def.w, def.h);
      ctx.strokeRect(-def.w / 2, -def.h / 2, def.w, def.h);
    }
    ctx.restore();
  }

  function drawOverlay(screen, best) {
    if (screen === 'title') {
      ctx.fillStyle = 'rgba(20, 30, 50, 0.55)';
      ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center';
      ctx.font = 'bold 72px system-ui, sans-serif';
      ctx.fillText('TOPPLEWORKS', WORLD_WIDTH / 2, 300);
      ctx.font = '28px system-ui, sans-serif';
      ctx.fillText('A physics sandbox — build it, break it, build it better', WORLD_WIDTH / 2, 350);
      ctx.font = 'bold 22px system-ui, sans-serif';
      ctx.fillStyle = '#ffd94d';
      ctx.fillText('Click a part below, then click the yard to place it', WORLD_WIDTH / 2, 420);
      ctx.fillStyle = '#fff';
      ctx.font = '18px system-ui, sans-serif';
      ctx.fillText('Drag bodies with Grab · Nail parts together · Bombs blow up · Best score ' + best, WORLD_WIDTH / 2, 460);
    } else if (screen === 'paused') {
      ctx.fillStyle = 'rgba(20, 30, 50, 0.5)';
      ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center';
      ctx.font = 'bold 48px system-ui, sans-serif';
      ctx.fillText('PAUSED', WORLD_WIDTH / 2, WORLD_HEIGHT / 2);
      ctx.font = '20px system-ui, sans-serif';
      ctx.fillText('Press Space or click Resume to keep building', WORLD_WIDTH / 2, WORLD_HEIGHT / 2 + 40);
    }
  }

  return {
    draw(world, screen, best) {
      const view = computeView(canvas);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#11141b';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      const shakeX = world.shake > 0 ? (Math.random() - 0.5) * world.shake : 0;
      const shakeY = world.shake > 0 ? (Math.random() - 0.5) * world.shake : 0;
      ctx.setTransform(view.scale, 0, 0, view.scale, view.ox + shakeX * view.scale, view.oy + shakeY * view.scale);
      drawSky(world);
      drawGround();
      drawConstraints(world);
      for (const body of world.bodies) {
        if (!body.dead) drawBody(body, world);
      }
      drawParticles(world);
      drawGhost(world);
      drawOverlay(screen, best);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    },
  };
}

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
