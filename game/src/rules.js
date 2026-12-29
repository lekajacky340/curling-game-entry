// LAST STONE match rules: what counts as in the house, and how an end
// is scored. Scoring is a rule of the match, not a physical simulation,
// so it lives here — physics.js only moves stones.
import { HOUSE, HOUSE_R, STONE_R } from './config.js';

export function distanceToButton(stone) {
  return Math.hypot(stone.x - HOUSE.x, stone.y - HOUSE.y);
}

export function stoneInHouse(stone) {
  return !stone.out && distanceToButton(stone) <= HOUSE_R.outer + STONE_R;
}

/**
 * Score an end the standard way: only stones inside the house count,
 * and only the team whose stone is closest scores — one point per stone
 * of theirs that lies closer than the opponent's closest.
 * Returns { team, points, scoringStones } (team -1 when nobody scores).
 */
export function scoreEnd(stones) {
  const inHouse = stones.filter(stoneInHouse);
  if (inHouse.length === 0) return { team: -1, points: 0, scoringStones: [] };
  inHouse.sort((a, b) => distanceToButton(a) - distanceToButton(b));
  const best = inHouse[0];
  const oppBest = inHouse.find((s) => s.team !== best.team);
  const oppDist = oppBest ? distanceToButton(oppBest) : Infinity;
  const scoringStones = inHouse.filter((s) => s.team === best.team && distanceToButton(s) < oppDist);
  return { team: best.team, points: scoringStones.length, scoringStones };
}
