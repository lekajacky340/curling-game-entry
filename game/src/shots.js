// The screenshot scenes behind ?shot=aim|deliver|score|final. Each one
// sets up a real match situation and, where a stone is sliding, runs
// the real physics forward, so the frame is what a short game really
// looks like and the same seed always gives the same frame.
import { HACK, STEP, THROW } from './config.js';
import {
  createStone, deliverStone, predictPath, stepSheet,
} from './physics.js';
import { scoreEnd } from './rules.js';
import { updateSweep } from './sweep.js';
import { SCREEN_PLAY, SCREEN_SUMMARY } from './render.js';

function place(state, team, x, y) {
  const stone = createStone(team, x, y);
  state.stones.push(stone);
  return stone;
}

function setAimGhost(state, angle, power, spin) {
  state.aim = { angle, power, spin };
  const speed = THROW.minSpeed + power * (THROW.maxSpeed - THROW.minSpeed);
  // The ghost stops at the first resting stone it would hit.
  const obstacles = state.stones.filter((s) => s !== state.currentStone);
  state.ghost = {
    dotted: predictPath(angle, speed, spin, false, obstacles),
    solid: predictPath(angle, speed, spin, true, obstacles),
  };
}

function baseEnd(state, end, scores, hammer, turn, throwCount, leftRed, leftYellow) {
  state.end = end;
  state.scores = scores.slice();
  state.hammer = hammer;
  state.turn = turn;
  state.throwCount = throwCount;
  state.stonesLeft = [leftRed, leftYellow];
  state.stones = [];
  state.endResult = null;
  state.ghost = null;
  state.aim = null;
  state.sweep.active = false;
  state.sweep.trails = [];
  state.sweep.brushX = 0;
  state.sweep.brushY = 0;
}

export function stageShot(name, state, random) {
  if (name === 'deliver') {
    // End 4, the delivery in full flight: the stone is mid-sheet with
    // the brush working and bright trails behind it.
    baseEnd(state, 4, [3, 2], 0, 0, 6, 5, 5);
    place(state, 0, 1005, 315);
    place(state, 1, 1050, 400);
    place(state, 0, 1110, 325);
    const stone = createStone(0, HACK.x, HACK.y);
    state.stones.push(stone);
    state.currentStone = stone;
    state.stonesLeft[0] -= 1;
    const angle = Math.atan2(360 - HACK.y, 1060 - HACK.x);
    deliverStone(stone, angle, 300, 0.8);
    state.phase = 'sliding';
    state.sweep.active = true;
    for (let i = 0; i < 120; i += 1) {
      updateSweep(state.sweep, stone, STEP);
      stepSheet(state.stones, STEP, true);
      if (!stone.moving) break;
    }
    state.hint = 'SWEEPING — the brush is bending the line!';
    return { screen: SCREEN_PLAY };
  }

  if (name === 'score') {
    // End 6 over: the house is crowded, RED's stones are closest, the
    // scoring stones glow gold and the summary panel is up. The result
    // comes from the real scorer, not a hard-coded number.
    baseEnd(state, 6, [2, 3], 0, 0, 16, 0, 0);
    place(state, 0, 1035, 335);
    place(state, 0, 1085, 330);
    place(state, 1, 1050, 410);
    place(state, 0, 1010, 390);
    place(state, 1, 1105, 390);
    place(state, 0, 1070, 360);
    const result = scoreEnd(state.stones);
    state.endResult = result;
    if (result.team >= 0) state.scores[result.team] += result.points;
    state.phase = 'summary';
    state.hint = result.team >= 0 ? `${result.team === 0 ? 'RED' : 'YELLOW'} scores ${result.points}.` : 'Blank end.';
    return { screen: SCREEN_SUMMARY };
  }

  if (name === 'final') {
    // End 10, scores level, the hammer's last stone: YELLOW sits two
    // points up in the house and RED's final draw has to take the
    // button to win it. RED holds the hammer, so RED throws last:
    // one stone left for RED, none for YELLOW, and the stone in hand
    // is RED — the HUD pips must agree with the stone on the hack.
    baseEnd(state, 10, [5, 5], 0, 0, 15, 1, 0);
    place(state, 0, 1015, 325);
    place(state, 1, 1050, 395);
    place(state, 0, 1105, 340);
    place(state, 1, 1090, 415);
    place(state, 0, 1000, 410);
    place(state, 1, 1065, 330);
    const stone = createStone(0, HACK.x, HACK.y);
    state.stones.push(stone);
    state.currentStone = stone;
    state.stonesLeft[0] -= 1;
    state.phase = 'aim';
    const angle = Math.atan2(360 - HACK.y, 1060 - HACK.x);
    setAimGhost(state, angle, 0.94, -0.8);
    state.hint = 'Last stone — the hammer decides it all.';
    return { screen: SCREEN_PLAY };
  }

  // Default: aim. End 4, RED 3 – YELLOW 2, the player to throw with
  // the house already busy and the ghost lines showing the curl.
  baseEnd(state, 4, [3, 2], 0, 0, 6, 5, 5);
  place(state, 0, 1005, 315);
  place(state, 1, 1050, 400);
  place(state, 0, 1110, 325);
  place(state, 1, 1090, 420);
  place(state, 0, 985, 395);
  const stone = createStone(0, HACK.x, HACK.y);
  state.stones.push(stone);
  state.currentStone = stone;
  state.stonesLeft[0] -= 1;
  state.phase = 'aim';
  const angle = Math.atan2(360 - HACK.y, 1060 - HACK.x);
  setAimGhost(state, angle, 0.92, 0.8);
  state.hint = 'Your throw — drag to aim, hold SPACE to sweep.';
  return { screen: SCREEN_PLAY };
}
