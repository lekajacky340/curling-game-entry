// LAST STONE — Aurora Curling: boot, the one loop, and the match.
// A full 10-end game against the AI. The player (RED) drags to aim,
// releases to throw, and holds SPACE to sweep while the stone slides;
// the AI (YELLOW) plays the same physics. Fixed 1/60 s steps, several
// in a slow frame, none in a fast one.
//
// ?seed=N fixes the AI's decisions. ?shot=aim|deliver|score|final (with
// &seed=N) stages that scene instead of running the loop, paints it
// twice and sets window.__shotReady for a screenshot.
import { ENDS, HACK, STEP, STONES_PER_END, TEAM_YELLOW, THROW } from './config.js';
import { createRandom } from './random.js';
import {
  createStone, deliverStone, predictPath, stepSheet,
} from './physics.js';
import { scoreEnd } from './rules.js';
import { planThrow } from './ai.js';
import { createSweep, updateSweep } from './sweep.js';
import { createAudio } from './audio.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import {
  SCREEN_OVER, SCREEN_PLAY, SCREEN_SUMMARY, SCREEN_TITLE, createRenderer,
} from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const PLAYER = 0;
const AI = 1;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const random = createRandom(seed);
const renderer = createRenderer(canvas);
const audio = createAudio();
const sweep = createSweep();

function freshState() {
  return {
    end: 1,
    scores: [0, 0],
    stones: [],
    stonesLeft: [STONES_PER_END, STONES_PER_END],
    hammer: PLAYER, // RED holds the hammer in end 1; the team that scores loses it
    turn: 1, // non-hammer throws first in each pair
    throwCount: 0, // throws this end, 0..15
    phase: 'aim',
    aim: null,
    ghost: null,
    sweep,
    endResult: null,
    hint: 'Drag from the hack to aim — release to throw.',
    aiTimer: 0,
    aiPlan: null,
    aiSweeping: false,
    paused: false,
  };
}

const state = freshState();

window.__curling = {
  summary() {
    return {
      screen: state.screen,
      phase: state.phase,
      end: state.end,
      scores: state.scores.slice(),
      turn: state.turn,
      hammer: state.hammer,
      stonesLeft: state.stonesLeft.slice(),
      throws: state.throwCount,
      stonesOnSheet: state.stones.filter((s) => !s.out).length,
      hint: state.hint,
    };
  },
};

function throwerFor(index, hammer) {
  return index % 2 === 0 ? 1 - hammer : hammer;
}

function startThrow() {
  const team = state.turn;
  const stone = createStone(team, HACK.x, HACK.y);
  state.stones.push(stone);
  state.stonesLeft[team] -= 1;
  state.currentStone = stone;
  state.phase = 'aim';
  state.aim = null;
  state.ghost = null;
  state.aiPlan = null;
  state.aiSweeping = false;
  if (team === PLAYER) {
    state.hint = 'Your throw — drag to aim, A / D set the curl, release to throw.';
  } else {
    state.hint = 'YELLOW is thinking…';
    state.aiTimer = 0.9;
  }
}

function executeThrow(angle, speed, spin) {
  const stone = state.currentStone;
  deliverStone(stone, angle, speed, spin);
  state.phase = 'sliding';
  state.aim = null;
  state.ghost = null;
  state.hint = 'Hold SPACE (or the mouse) to SWEEP — the brush bends the line!';
  audio.unlock();
  audio.click();
}

function updateGhost() {
  const aim = state.aim;
  if (!aim) {
    state.ghost = null;
    return;
  }
  const speed = THROW.minSpeed + aim.power * (THROW.maxSpeed - THROW.minSpeed);
  // The ghost stops at the first resting stone it would hit.
  const obstacles = state.stones.filter((s) => s !== state.currentStone);
  state.ghost = {
    dotted: predictPath(aim.angle, speed, aim.spin, false, obstacles),
    solid: predictPath(aim.angle, speed, aim.spin, true, obstacles),
  };
}

function settleThrow() {
  state.throwCount += 1;
  audio.stopSlide();
  audio.setSweep(false);
  // Remove stones that left the sheet or were hogged (physics flagged them).
  state.stones = state.stones.filter((s) => !s.out);
  if (state.throwCount >= STONES_PER_END * 2) {
    const result = scoreEnd(state.stones);
    state.endResult = result;
    if (result.team >= 0) {
      state.scores[result.team] += result.points;
      state.hint = `${result.team === 0 ? 'RED' : 'YELLOW'} scores ${result.points}.`;
      audio.chime();
    } else {
      state.hint = 'Blank end — no score.';
    }
    state.phase = 'summary';
    state.screen = SCREEN_SUMMARY;
    return;
  }
  state.turn = throwerFor(state.throwCount, state.hammer);
  startThrow();
}

function nextEnd() {
  if (state.end >= ENDS) {
    state.phase = 'over';
    state.screen = SCREEN_OVER;
    state.hint = 'Match over — press R to play again.';
    return;
  }
  state.end += 1;
  // The team that scored loses the hammer; a blank end keeps it.
  if (state.endResult && state.endResult.team >= 0) state.hammer = 1 - state.endResult.team;
  state.stones = [];
  state.stonesLeft = [STONES_PER_END, STONES_PER_END];
  state.throwCount = 0;
  state.endResult = null;
  state.turn = 1 - state.hammer;
  state.phase = 'aim';
  state.screen = SCREEN_PLAY;
  startThrow();
}

function resetMatch() {
  const keep = freshState();
  Object.assign(state, keep);
  state.screen = SCREEN_PLAY;
  startThrow();
}

function runShot(name) {
  const staged = stageShot(name, state, random);
  state.screen = staged.screen;
  let painted = 0;
  function paint() {
    renderer.draw(state, state.screen, performance.now());
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  state.screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();
  let contacts = new Set();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    resetMatch();
    announce('Playing. End 1. Your throw first — drag to aim.');
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_RESTART && state.screen !== SCREEN_TITLE) {
      resetMatch();
      announce('Match restarted.');
      return;
    }
    if (actions & ACTION_PAUSE && state.screen === SCREEN_PLAY) {
      state.paused = !state.paused;
      announce(state.paused ? 'Paused.' : 'Playing.');
      return;
    }
    if (actions & ACTION_CONFIRM) {
      if (state.screen === SCREEN_TITLE || state.screen === SCREEN_OVER) startGame();
      else if (state.screen === SCREEN_SUMMARY) nextEnd();
    }
  }

  function playerThrow() {
    const thrown = input.takeThrow();
    if (thrown) {
      const speed = THROW.minSpeed + thrown.power * (THROW.maxSpeed - THROW.minSpeed);
      executeThrow(thrown.angle, speed, input.spin);
      return;
    }
    const aim = input.getAim();
    if (aim) {
      state.aim = { angle: aim.angle, power: aim.power, spin: input.spin };
      updateGhost();
    } else if (state.aim) {
      state.aim = null;
      state.ghost = null;
    }
  }

  function aiTurn(dt) {
    if (!state.aiPlan) {
      state.aiTimer -= dt;
      if (state.aiTimer > 0) return;
      const hasHammer = state.hammer === AI;
      state.aiPlan = planThrow(state.stones, AI, hasHammer, state.end, state.stonesLeft[AI], random);
      state.aim = { angle: state.aiPlan.angle, power: (state.aiPlan.speed - THROW.minSpeed) / (THROW.maxSpeed - THROW.minSpeed), spin: state.aiPlan.spin };
      updateGhost();
      state.aiTimer = 0.55; // let the aim line show before the release
      return;
    }
    state.aiTimer -= dt;
    if (state.aiTimer > 0) return;
    const plan = state.aiPlan;
    state.aiSweeping = (plan.kind === 'draw' || plan.kind === 'freeze') && random() < 0.6;
    executeThrow(plan.angle, plan.speed, plan.spin);
  }

  function step() {
    if (state.screen === SCREEN_TITLE || state.screen === SCREEN_SUMMARY || state.screen === SCREEN_OVER) return;
    if (state.paused) return;
    if (state.phase === 'aim') {
      input.setPhase('aim');
      input.setPlayerTurn(state.turn === PLAYER);
      if (state.turn === PLAYER) playerThrow();
      else {
        aiTurn(STEP);
      }
      return;
    }
    if (state.phase === 'sliding') {
      input.setPhase('sliding');
      const stone = state.currentStone;
      const sweeping = state.turn === PLAYER
        ? input.sweepHeld
        : state.aiSweeping && stone && Math.hypot(stone.vx, stone.vy) > 120;
      sweep.active = sweeping;
      updateSweep(sweep, stone, STEP);
      const before = new Map();
      for (const s of state.stones) before.set(s, { x: s.x, y: s.y });
      const moving = stepSheet(state.stones, STEP, sweeping);
      // A new contact between two stones is a clack.
      for (let i = 0; i < state.stones.length; i += 1) {
        for (let j = i + 1; j < state.stones.length; j += 1) {
          const a = state.stones[i];
          const b = state.stones[j];
          const key = `${i}:${j}`;
          const touching = Math.hypot(a.x - b.x, a.y - b.y) < 34;
          if (touching && !contacts.has(key)) audio.clack(0.7);
          if (touching) contacts.add(key);
          else contacts.delete(key);
        }
      }
      if (stone) audio.setSlide(Math.min(1, Math.hypot(stone.vx, stone.vy) / THROW.maxSpeed));
      audio.setSweep(sweeping);
      if (!moving) {
        contacts = new Set();
        settleThrow();
      }
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (state.screen === SCREEN_PLAY && !state.paused) {
      while (accumulator >= STEP) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(state, state.screen, now);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state.screen === SCREEN_PLAY) {
      state.paused = true;
      announce('Paused.');
    }
  });

  announce('LAST STONE. Press Enter or click to play.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
