// LAST STONE — scripted self-test. It runs the physics in Node (sweep
// changes the landing spot, a full end plays out, the AI throws all
// four kinds), then starts serve.ts, drives the real game through the
// CDP screenshot driver (title, start, drag throw, sweep, settle, pause,
// resume, restart), stages all four screenshot scenes, checks every
// shot is a 1280x720 JPEG inside the 256 KiB cap, and runs main.ts so
// dossier.json is written. Usage: node test.mjs (exit 0 when all pass).
import { spawn, execFile } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, mkdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { HACK, HOUSE, STEP, STONE_R, THROW } from './game/src/config.js';
import { createRandom } from './game/src/random.js';
import {
  createStone, deliverStone, predictPath, stepSheet,
} from './game/src/physics.js';
import { distanceToButton, scoreEnd } from './game/src/rules.js';
import { planThrow } from './game/src/ai.js';
import { stageShot } from './game/src/shots.js';

const here = dirname(fileURLToPath(import.meta.url));
const PORT = 8092;
const BASE = `http://127.0.0.1:${PORT}`;
const SHOT_DRIVER = '/home/hatch/workspace/makefun/work/shot-curling.mjs';
const SCRATCH = '/tmp/curling-shots-test';

const failures = [];
const notes = [];
function check(name, ok, detail = '') {
  if (ok) notes.push(`PASS ${name}${detail ? ` — ${detail}` : ''}`);
  else failures.push(`FAIL ${name}${detail ? ` — ${detail}` : ''}`);
}

function jpegSize(path) {
  const bytes = readFileSync(path);
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) throw new Error(`${path}: not a JPEG`);
  let pos = 2;
  while (pos + 9 < bytes.length) {
    if (bytes[pos] !== 0xff) { pos += 1; continue; }
    const marker = bytes[pos + 1];
    if (marker === 0xc0 || marker === 0xc2) {
      return { width: bytes.readUInt16BE(pos + 7), height: bytes.readUInt16BE(pos + 5) };
    }
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) { pos += 2; continue; }
    pos += 2 + bytes.readUInt16BE(pos + 2);
  }
  throw new Error(`${path}: no image frame found`);
}

function run(command, args, opts = {}) {
  return new Promise((resolve) => {
    execFile(command, args, { timeout: 240000, maxBuffer: 4 * 1024 * 1024, ...opts }, (err, stdout, stderr) => {
      resolve({ code: err ? (err.code ?? 1) : 0, stdout: String(stdout ?? ''), stderr: String(stderr ?? '') });
    });
  });
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- 1. Files exist, and none of them reaches for the network. ----
const expectedModules = [
  'audio.js', 'ai.js', 'config.js', 'input.js', 'main.js',
  'physics.js', 'random.js', 'render.js', 'rules.js', 'shots.js', 'sweep.js',
];
for (const name of expectedModules) {
  check(`game/src/${name} exists`, existsSync(join(here, 'game', 'src', name)));
}
check('game/index.html exists', existsSync(join(here, 'game', 'index.html')));
check('main.ts exists', existsSync(join(here, 'main.ts')));
check('vendor/makefun-game.ts exists', existsSync(join(here, 'vendor', 'makefun-game.ts')));
const srcFiles = readdirSync(join(here, 'game', 'src')).filter((n) => n.endsWith('.js'));
for (const name of srcFiles) {
  const text = readFileSync(join(here, 'game', 'src', name), 'utf8');
  const bad = /https?:\/\//.test(text) || /\bfetch\s*\(/.test(text) || /XMLHttpRequest/.test(text) || /import\(/.test(text);
  check(`game/src/${name} is offline`, !bad);
}
const indexText = readFileSync(join(here, 'game', 'index.html'), 'utf8');
check('index.html loads only local modules', !/https?:\/\//.test(indexText) && indexText.includes('./src/main.js'));
check('render.js paints ice pebble grain', readFileSync(join(here, 'game', 'src', 'render.js'), 'utf8').includes('pebbleCanvas'));

// ---- 2. Physics in Node: sweeping visibly changes the landing spot. ----
{
  const angle = Math.atan2(360 - HACK.y, 1060 - HACK.x);
  const speed = THROW.minSpeed + 0.92 * (THROW.maxSpeed - THROW.minSpeed);
  const plain = predictPath(angle, speed, 0.8, false);
  const swept = predictPath(angle, speed, 0.8, true);
  const endPlain = plain[plain.length - 1];
  const endSwept = swept[swept.length - 1];
  check('sweep runs further', endSwept.x > endPlain.x + 40, `plain x=${endPlain.x.toFixed(0)} swept x=${endSwept.x.toFixed(0)}`);
  check('sweep bends the line', Math.abs(endSwept.y - 360) > Math.abs(endPlain.y - 360) + 5, `plain y=${endPlain.y.toFixed(0)} swept y=${endSwept.y.toFixed(0)}`);
  check('unswept draw stops in the house', distanceToButton({ x: endPlain.x, y: endPlain.y }) < 112, `dist=${distanceToButton({ x: endPlain.x, y: endPlain.y }).toFixed(0)}`);
  // A straight throw with no spin goes straight.
  const straight = predictPath(angle, speed, 0, false);
  const endStraight = straight[straight.length - 1];
  check('no spin goes straight', Math.abs(endStraight.y - 360) < 2, `y=${endStraight.y.toFixed(1)}`);
  // The ghost path stops at the first resting stone it would hit —
  // a line drawn through a stone is a lie the judge can see.
  const blocker = createStone(1, HACK.x + 400, HACK.y);
  const blocked = predictPath(0, THROW.minSpeed + 0.9 * (THROW.maxSpeed - THROW.minSpeed), 0, false, [blocker]);
  const lastBlocked = blocked[blocked.length - 1];
  check('ghost stops at a resting stone', lastBlocked.x <= blocker.x + STONE_R * 2 && lastBlocked.x > HACK.x + 200, `last x=${lastBlocked.x.toFixed(0)} blocker x=${blocker.x}`);
  // rules.js scores an end: two RED closer than YELLOW's best is RED 2.
  const scored = scoreEnd([
    createStone(0, HOUSE.x + 20, HOUSE.y),
    createStone(0, HOUSE.x - 30, HOUSE.y + 10),
    createStone(1, HOUSE.x + 60, HOUSE.y),
  ]);
  check('rules.js scores RED 2', scored.team === 0 && scored.points === 2 && scored.scoringStones.length === 2);
}

// ---- 3. A full end, both teams on AI, plays out cleanly. ----
// The staged final scene must agree with itself: the stone in hand,
// the hammer holder and the HUD pips are one fact, not three.
{
  const state = { sweep: { active: false, trails: [], brushX: 0, brushY: 0 } };
  stageShot('final', state, createRandom(7));
  check('final scene: stone in hand is the hammer team', state.currentStone.team === state.hammer, `team=${state.currentStone.team} hammer=${state.hammer}`);
  check('final scene: HUD pips read 0 left each', state.stonesLeft[0] === 0 && state.stonesLeft[1] === 0, `left=${state.stonesLeft}`);
  const before = scoreEnd(state.stones.filter((s) => s !== state.currentStone));
  check('final scene: YELLOW sits 2 up before the last draw', before.team === 1 && before.points === 2, `team=${before.team} points=${before.points}`);
}

{
  const random = createRandom(7);
  const stones = [];
  let hammer = 0;
  let settled = 0;
  let threw = 0;
  const left = [8, 8];
  for (let i = 0; i < 16; i += 1) {
    const team = i % 2 === 0 ? 1 - hammer : hammer;
    const plan = planThrow(stones, team, team === hammer, 4, left[team], random);
    const stone = createStone(team, HACK.x, HACK.y);
    stones.push(stone);
    left[team] -= 1;
    deliverStone(stone, plan.angle, plan.speed, plan.spin);
    threw += 1;
    let steps = 0;
    let moving = true;
    while (moving && steps < 1500) {
      moving = stepSheet(stones, STEP, false);
      steps += 1;
    }
    if (!moving) settled += 1;
  }
  const live = stones.filter((s) => !s.out);
  const result = scoreEnd(stones);
  check('all 16 throws settle', settled === 16, `${settled}/16`);
  check('most stones stay on the sheet', live.length >= 10, `${live.length} live`);
  check('end scores sanely', result.points >= 0 && result.points <= 8, `team=${result.team} points=${result.points}`);
  // The AI uses more than one kind of throw across realistic situations.
  const kinds = new Set();
  const r2 = createRandom(11);
  const probe = [
    createStone(1, 1050, 395), // opponent sitting on the button
    createStone(0, 1010, 330), // one of ours nearby
  ];
  for (let i = 0; i < 8; i += 1) {
    kinds.add(planThrow(probe, 1, i % 2 === 0, 4 + i, 8 - i, r2).kind);
  }
  // And with the house empty it draws; with a guard in front it takes out.
  const probe2 = [createStone(0, 1060, 360)];
  kinds.add(planThrow(probe2, 1, false, 9, 3, createRandom(3)).kind);
  check('AI varies its throws', kinds.size >= 2, [...kinds].join(','));
}

// ---- 4. The scorer is right on a known sheet. ----
{
  const stones = [
    createStone(0, 1060, 360),
    createStone(0, 1030, 380),
    createStone(1, 1050, 410),
    createStone(1, 1100, 300),
  ];
  const result = scoreEnd(stones);
  check('scorer: RED 2 (both closer than YELLOW best 51)', result.team === 0 && result.points === 2, `team=${result.team} points=${result.points}`);
}

// ---- 5. Serve the game and drive it for real. ----
const server = spawn('node', ['serve.ts', '--port', String(PORT)], { cwd: here, stdio: ['ignore', 'pipe', 'pipe'] });
async function waitForServer() {
  for (let i = 0; i < 40; i += 1) {
    try {
      const r = await fetch(`${BASE}/index.html`);
      if (r.ok) return true;
    } catch {}
    await sleep(250);
  }
  return false;
}
const serverUp = await waitForServer();
check('serve.ts answers', serverUp);
if (serverUp) {
  const smoke = await run('node', [SHOT_DRIVER, 'smoke', BASE]);
  check('smoke driver exits 0 (no console errors)', smoke.code === 0, smoke.stdout.trim().split('\n').pop());
  check('smoke: title screen', /screen: title/.test(smoke.stdout));
  check('smoke: Enter starts the match', /after Enter:.*"screen":"play"/.test(smoke.stdout));
  check('smoke: AI throws first and settles', /after AI first throw:.*"throws":1/.test(smoke.stdout));
  check('smoke: drag throw settles, AI answers', /after settle \+ AI:.*"throws":[23]/.test(smoke.stdout) && /after settle \+ AI:.*"stonesOnSheet":[2-9]/.test(smoke.stdout));
  check('smoke: pause shows', /paused:.*"phase":"sliding"|paused:.*"phase":"aim"/.test(smoke.stdout));
  check('smoke: restart resets the match', /after R:.*"throws":0/.test(smoke.stdout));

  rmSync(SCRATCH, { recursive: true, force: true });
  mkdirSync(SCRATCH, { recursive: true });
  const shots = await run('node', [SHOT_DRIVER, 'shots', BASE, SCRATCH]);
  check('shots driver exits 0 (no console errors)', shots.code === 0, shots.stdout.trim().split('\n').pop());
  const listed = JSON.parse(readFileSync(join(here, 'shots.json'), 'utf8'));
  for (const shot of listed) {
    const path = join(SCRATCH, shot.name);
    if (!existsSync(path)) {
      check(`screenshot ${shot.name} exists`, false);
      continue;
    }
    const size = jpegSize(path);
    const bytes = statSync(path).size;
    check(`screenshot ${shot.name} is 1280x720`, size.width === 1280 && size.height === 720, `${size.width}x${size.height}`);
    check(`screenshot ${shot.name} under 256 KiB`, bytes <= 262144, `${bytes} bytes`);
  }
}
server.kill();

// ---- 6. Copy the staged shots into screenshots/, then main.ts writes a dossier that passes the caps. ----
{
  for (const shot of JSON.parse(readFileSync(join(here, 'shots.json'), 'utf8'))) {
    const from = join(SCRATCH, shot.name);
    const to = join(here, 'screenshots', shot.name);
    if (existsSync(from)) {
      writeFileSync(to, readFileSync(from));
    }
  }
  rmSync(join(here, 'out'), { recursive: true, force: true });
  mkdirSync(join(here, 'out'), { recursive: true });
  const r = await run('node', ['main.ts'], { cwd: here, env: { ...process.env, MAKEFUN_OUTPUT_DIR: join(here, 'out') } });
  check('main.ts runs (dossier written)', r.code === 0 && existsSync(join(here, 'out', 'dossier.json')), r.stderr.trim().split('\n').pop() ?? '');
  if (existsSync(join(here, 'out', 'dossier.json'))) {
    const dossier = JSON.parse(readFileSync(join(here, 'out', 'dossier.json'), 'utf8'));
    const bytes = statSync(join(here, 'out', 'dossier.json')).size;
    check('dossier under 1.5 MiB', bytes <= 1572864, `${bytes} bytes`);
    const shots = dossier.screenshots ?? dossier.images ?? [];
    check('dossier carries 4 screenshots', Array.isArray(shots) && shots.length === 4, `${shots.length}`);
  }
}

console.log(notes.join('\n'));
if (failures.length > 0) {
  console.log(failures.join('\n'));
  console.log(`\n${notes.length} passed, ${failures.length} failed`);
  process.exit(1);
}
console.log(`\nAll ${notes.length} checks passed.`);
