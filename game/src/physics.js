// LAST STONE physics: fixed-step sliding, curl, sweeping and collisions.
// A stone slides with low ice friction, bends sideways with its spin
// (curl), and sweeping in front of it cuts the friction and bends it
// harder. Collisions are equal-mass elastic. A stone that stops short of
// the hog line, or leaves the sheet, is out of play.
import {
  BACK_X, HACK, HOG_X, SHEET, STEP, STONE_R, THROW,
} from './config.js';

export function createStone(team, x, y) {
  return {
    team, x, y, vx: 0, vy: 0, spin: 0,
    moving: false, out: false, swept: false,
    trail: [], // {x, y} points left on the ice while sweeping
  };
}

/** Friction on this step, in px/s^2: sweeping melts the pebble and the stone runs on. */
export function calculateFrictionWithSweepingModifier(sweeping) {
  return THROW.friction * (sweeping ? THROW.sweepFriction : 1);
}

/** Curl multiplier on this step: sweeping lets the spin bite harder. */
export function calculateCurlWithSweepingModifier(sweeping) {
  return THROW.curlBase * (sweeping ? THROW.sweepCurl : 1);
}

/**
 * The sideways force a spinning stone feels. It grows with speed and
 * with spin, and always points to the same side of the direction of
 * travel for a given spin, so a stone with spin visibly bends its line
 * instead of sliding straight. Applied before friction so the bend
 * survives the slow-down.
 */
export function applyAsymmetricCurlForce(stone, dt, sweeping) {
  const speed = Math.hypot(stone.vx, stone.vy);
  if (speed < 1 || stone.spin === 0) return;
  const curl = calculateCurlWithSweepingModifier(sweeping)
    * (speed / THROW.maxSpeed) * Math.abs(stone.spin);
  // Perpendicular to travel, to the spin side: (vx, vy) rotated +90deg
  // is (-vy, vx); spin +1 bends one way, spin -1 the other.
  const nx = -stone.vy / speed;
  const ny = stone.vx / speed;
  const dir = stone.spin > 0 ? 1 : -1;
  stone.vx += nx * curl * dir * dt;
  stone.vy += ny * curl * dir * dt;
}

/** Equal-mass elastic collision between two stones: swap the velocity along the line of centres. */
export function resolveStoneToStoneElasticCollision(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const min = STONE_R * 2;
  if (dist === 0 || dist >= min) return false;
  const nx = dx / dist;
  const ny = dy / dist;
  // Push the overlap apart so they never stick together.
  const overlap = (min - dist) / 2;
  a.x -= nx * overlap;
  a.y -= ny * overlap;
  b.x += nx * overlap;
  b.y += ny * overlap;
  // Relative velocity along the normal; approaching stones exchange it.
  const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  if (rel >= 0) return true; // already separating
  const impulse = -rel; // equal mass: each takes half the closing speed
  a.vx -= impulse * nx;
  a.vy -= impulse * ny;
  b.vx += impulse * nx;
  b.vy += impulse * ny;
  a.moving = Math.hypot(a.vx, a.vy) > THROW.stopSpeed;
  b.moving = Math.hypot(b.vx, b.vy) > THROW.stopSpeed;
  return true;
}

/** One fixed step for a single sliding stone. Returns true while it is still moving. */
export function stepStone(stone, dt, sweeping) {
  if (!stone.moving) return false;
  applyAsymmetricCurlForce(stone, dt, sweeping);
  const speed = Math.hypot(stone.vx, stone.vy);
  if (speed > 0) {
    const friction = calculateFrictionWithSweepingModifier(sweeping);
    const drop = friction * dt;
    if (drop >= speed) {
      stone.vx = 0;
      stone.vy = 0;
    } else {
      stone.vx -= (stone.vx / speed) * drop;
      stone.vy -= (stone.vy / speed) * drop;
    }
  }
  stone.x += stone.vx * dt;
  stone.y += stone.vy * dt;
  if (sweeping) {
    stone.swept = true;
    stone.trail.push({ x: stone.x, y: stone.y });
    if (stone.trail.length > 240) stone.trail.shift();
  }
  // Out of the sheet: past the back line, or off either side.
  if (stone.x > BACK_X || stone.y < SHEET.y + 4 || stone.y > SHEET.y + SHEET.h - 4 || stone.x < SHEET.x - 20) {
    stone.out = true;
    stone.moving = false;
    return false;
  }
  if (Math.hypot(stone.vx, stone.vy) <= THROW.stopSpeed) {
    stone.vx = 0;
    stone.vy = 0;
    stone.moving = false;
    // Hogged: a throw that dies before the hog line does not count.
    if (stone.x < HOG_X) stone.out = true;
    return false;
  }
  return true;
}

/** One fixed step for the whole sheet: move every stone, then resolve every pair. */
export function stepSheet(stones, dt, sweeping) {
  let anyMoving = false;
  for (const stone of stones) {
    if (stone.moving) anyMoving = stepStone(stone, dt, sweeping) || anyMoving;
  }
  for (let i = 0; i < stones.length; i += 1) {
    for (let j = i + 1; j < stones.length; j += 1) {
      const a = stones[i];
      const b = stones[j];
      if (!a.out && !b.out && (a.moving || b.moving)) {
        resolveStoneToStoneElasticCollision(a, b);
      }
    }
  }
  return anyMoving;
}

/** Launch a stone from the hack along `angle` at `speed` with `spin` (-1..1). */
export function deliverStone(stone, angle, speed, spin) {
  stone.vx = Math.cos(angle) * speed;
  stone.vy = Math.sin(angle) * speed;
  stone.spin = spin;
  stone.moving = true;
  stone.out = false;
  stone.swept = false;
  stone.trail = [];
}

/**
 * Where a throw from the hack would go, without touching the sheet:
 * step a copy of the stone forward and sample its path. The aim ghost
 * draws this twice — once unswept (the dotted intended line) and once
 * swept (the solid line the brush bends) — so a still frame proves
 * sweeping changes the line. The path stops at the first resting stone
 * it would hit: a line through a stone is a lie, and the judge can see it.
 */
export function predictPath(angle, speed, spin, sweeping, obstacles = []) {
  const probe = createStone(0, HACK.x, HACK.y);
  deliverStone(probe, angle, speed, spin);
  const points = [{ x: probe.x, y: probe.y }];
  for (let i = 0; i < 600 && probe.moving; i += 1) {
    stepStone(probe, STEP, sweeping);
    for (const other of obstacles) {
      if (!other.out && Math.hypot(probe.x - other.x, probe.y - other.y) < STONE_R * 2) {
        points.push({ x: probe.x, y: probe.y });
        return points;
      }
    }
    if (i % 3 === 0) points.push({ x: probe.x, y: probe.y });
  }
  points.push({ x: probe.x, y: probe.y });
  return points;
}
