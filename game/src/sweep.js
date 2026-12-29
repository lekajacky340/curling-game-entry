// Sweeping: the brush in front of a sliding stone. While the player
// holds sweep, the stone runs further and bends harder (see physics.js),
// and the brush leaves bright trails on the ice that stay visible after
// the stone stops — the proof, in a still frame, that sweeping changed
// the line.
import { STONE_R } from './config.js';

export function createSweep() {
  return {
    active: false, // the player is holding sweep right now
    brushX: 0, // where the brush head is drawn
    brushY: 0,
    trails: [], // {x1, y1, x2, y2, age} strokes left on the ice
  };
}

/** Move the brush to just ahead of the sliding stone and lay a stroke. */
export function updateSweep(sweep, stone, dt) {
  if (!stone || !stone.moving) {
    sweep.active = false;
    return;
  }
  const speed = Math.hypot(stone.vx, stone.vy);
  if (speed < 1) {
    sweep.active = false;
    return;
  }
  // The brush works a stone's width ahead of the stone, on the side the
  // player is sweeping (the spin side: sweeping there bends the stone).
  const nx = -stone.vy / speed;
  const ny = stone.vx / speed;
  const side = stone.spin >= 0 ? 1 : -1;
  const ahead = STONE_R + 26;
  const tx = stone.x + (stone.vx / speed) * ahead + nx * side * 14;
  const ty = stone.y + (stone.vy / speed) * ahead + ny * side * 14;
  if (sweep.active) {
    const px = sweep.brushX;
    const py = sweep.brushY;
    if (px !== 0 || py !== 0) {
      sweep.trails.push({ x1: px, y1: py, x2: tx, y2: ty, age: 0 });
      if (sweep.trails.length > 160) sweep.trails.shift();
    }
  }
  sweep.brushX = tx;
  sweep.brushY = ty;
  for (const t of sweep.trails) t.age += dt;
  // Trails fade slowly so a finished throw still shows where the brush went.
  sweep.trails = sweep.trails.filter((t) => t.age < 14);
}

/** The stone's own swept path, for the renderer to draw as a bright line. */
export function sweptPath(stone) {
  return stone.trail;
}
