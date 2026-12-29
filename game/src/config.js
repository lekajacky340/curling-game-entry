// LAST STONE — Aurora Curling: tuning, layout and palette.
// The sheet runs horizontally so the whole rink fits a 1280x720 frame:
// hack (delivery) at the left, house at the right, aurora sky above.
export const STEP = 1 / 60;
export const W = 1280;
export const H = 720;

// Sheet geometry (pixels). The sheet is the playable ice; everything
// outside it is boards, snow and sky.
export const SHEET = { x: 70, y: 110, w: 1140, h: 500 };
export const HACK = { x: 150, y: 360 };
export const HOUSE = { x: 1060, y: 360 };
export const HOUSE_R = { outer: 96, mid: 64, inner: 32, button: 12 };
export const HOG_X = 330; // a throw that stops short of the hog line is removed
export const BACK_X = HOUSE.x + HOUSE_R.outer + 26; // past the back line: out
export const STONE_R = 16;

// Throw tuning: a full-power delivery leaves the hack at ~340 px/s and
// dies just past the button. Friction on bare ice is low; sweeping cuts
// it further and bends the stone harder.
export const THROW = {
  maxSpeed: 340,
  minSpeed: 60,
  friction: 55, // px/s^2 on bare ice
  sweepFriction: 0.45, // sweeping multiplies friction by this
  curlBase: 15, // px/s^2 lateral at full speed and full spin
  sweepCurl: 1.6, // sweeping multiplies curl by this
  stopSpeed: 6, // below this a stone is at rest
};

// Match rules.
export const ENDS = 10;
export const STONES_PER_END = 8; // per team, per end
export const TEAM_RED = 0;
export const TEAM_YELLOW = 1;
export const TEAM_NAMES = ['RED', 'YELLOW'];
export const TEAM_COLORS = ['#ff3b30', '#ffc700'];
export const TEAM_DARK = ['#a3120b', '#8a6d00'];

// High-contrast aurora palette (Gemini review 1): deep blue ice is a
// trap at thumbnail size, so the house rings glow neon, sweep trails are
// bright white/cyan, stones are saturated, and the HUD is flat and huge.
export const PALETTE = {
  skyTop: '#04122e',
  skyBottom: '#0a2a52',
  auroraGreen: '#39ff9c',
  auroraTeal: '#2ee6d6',
  auroraPurple: '#b06bff',
  ice: '#cfe8f7',
  iceShadow: '#9fc6e2',
  iceLine: '#ffffff',
  board: '#7a5230',
  boardDark: '#5d3d22',
  houseOuter: '#2f7bff',
  houseMid: '#ffffff',
  houseInner: '#ff3b30',
  houseButton: '#ff3b30',
  trail: '#ffffff',
  trailCyan: '#7ff3ff',
  ghostDotted: '#ffe45c',
  ghostSolid: '#ffffff',
  hudBar: '#06182e',
  hudText: '#ffffff',
  hudGold: '#ffd23e',
  stoneRed: '#ff3b30',
  stoneYellow: '#ffc700',
  stoneHandleRed: '#7a0d08',
  stoneHandleYellow: '#6b5600',
};
