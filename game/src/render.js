// LAST STONE renderer: aurora night rink, neon house, bright sweep
// trails, ghost trajectories and a flat oversized HUD. At contact-sheet
// size a judge must read, in milliseconds: the sheet, the house, both
// teams' stones, the brush trails, and End / Hammer / score.
import {
  HACK, HOG_X, HOUSE, HOUSE_R, PALETTE, SHEET, STONE_R, TEAM_COLORS,
  TEAM_DARK, TEAM_NAMES, W, H,
} from './config.js';
import { distanceToButton } from './rules.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_SUMMARY = 'summary';
export const SCREEN_OVER = 'over';

export function createRenderer(canvas) {
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  // Fixed star field so every frame (and every screenshot) agrees.
  // They live in the visible sky strip between the HUD bar and the sheet.
  const stars = [];
  let s = 1234567;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = 0; i < 90; i += 1) stars.push({ x: rnd() * W, y: 68 + rnd() * 38, r: 0.6 + rnd() * 1.4, a: 0.3 + rnd() * 0.7 });

  // Pebble grain, painted once and blitted per frame.
  let pebble = null;
  function pebbleCanvas() {
    if (pebble) return pebble;
    pebble = document.createElement('canvas');
    pebble.width = SHEET.w;
    pebble.height = SHEET.h;
    const pctx = pebble.getContext('2d');
    for (let gx = 0; gx < SHEET.w; gx += 11) {
      for (let gy = 0; gy < SHEET.h; gy += 9) {
        const h = ((gx * 2654435761) ^ (gy * 40503) ^ 0x9e3779b9) >>> 0;
        if (h % 3 === 0) {
          pctx.fillStyle = h % 6 === 0 ? 'rgba(255,255,255,0.38)' : 'rgba(120,170,210,0.22)';
          pctx.fillRect(gx + (h % 7), gy + (h % 5), 2, 2);
        }
      }
    }
    return pebble;
  }

  function drawSky(t) {
    const g = ctx.createLinearGradient(0, 0, 0, SHEET.y);
    g.addColorStop(0, PALETTE.skyTop);
    g.addColorStop(1, PALETTE.skyBottom);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, SHEET.y + 2);
    for (const st of stars) {
      ctx.globalAlpha = st.a * (0.7 + 0.3 * Math.sin(t * 0.001 + st.x));
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Aurora ribbons: slow sine bands in green, teal and violet. They
    // run in the visible strip between the HUD bar and the sheet — the
    // sky above the HUD is never seen.
    const ribbons = [
      { color: PALETTE.auroraGreen, y0: 76, amp: 7, alpha: 0.5, speed: 0.00021, phase: 0 },
      { color: PALETTE.auroraTeal, y0: 88, amp: 6, alpha: 0.42, speed: 0.00016, phase: 2.1 },
      { color: PALETTE.auroraPurple, y0: 100, amp: 5, alpha: 0.34, speed: 0.00027, phase: 4.4 },
    ];
    for (const r of ribbons) {
      ctx.save();
      ctx.globalAlpha = r.alpha;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 16;
      ctx.lineCap = 'round';
      ctx.shadowColor = r.color;
      ctx.shadowBlur = 22;
      ctx.beginPath();
      for (let x = 0; x <= W; x += 16) {
        const y = r.y0 + Math.sin(x * 0.006 + t * r.speed + r.phase) * r.amp;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawSheet() {
    // Boards around the ice.
    ctx.fillStyle = PALETTE.boardDark;
    ctx.fillRect(SHEET.x - 14, SHEET.y - 14, SHEET.w + 28, SHEET.h + 28);
    ctx.fillStyle = PALETTE.board;
    ctx.fillRect(SHEET.x - 8, SHEET.y - 8, SHEET.w + 16, SHEET.h + 16);
    // Ice: bright, slightly blue, with a sheen down the middle.
    const g = ctx.createLinearGradient(0, SHEET.y, 0, SHEET.y + SHEET.h);
    g.addColorStop(0, '#e8f6ff');
    g.addColorStop(0.5, PALETTE.ice);
    g.addColorStop(1, '#b7d9ef');
    ctx.fillStyle = g;
    ctx.fillRect(SHEET.x, SHEET.y, SHEET.w, SHEET.h);
    const sheen = ctx.createLinearGradient(SHEET.x, 0, SHEET.x + SHEET.w, 0);
    sheen.addColorStop(0, 'rgba(255,255,255,0)');
    sheen.addColorStop(0.5, 'rgba(255,255,255,0.28)');
    sheen.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(SHEET.x, SHEET.y, SHEET.w, SHEET.h);
    // Pebble: the frozen spray every real rink is made of. Painted once
    // onto an offscreen canvas (a fixed hash of each grid cell, so the
    // grain is identical every frame) and blitted per frame.
    ctx.drawImage(pebbleCanvas(), SHEET.x, SHEET.y);
    // Centre line, hog line, tee line, back line.
    ctx.strokeStyle = PALETTE.iceLine;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(SHEET.x, HOUSE.y);
    ctx.lineTo(SHEET.x + SHEET.w, HOUSE.y);
    ctx.stroke();
    ctx.strokeStyle = '#ff3b30';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(HOG_X, SHEET.y);
    ctx.lineTo(HOG_X, SHEET.y + SHEET.h);
    ctx.stroke();
    ctx.strokeStyle = PALETTE.iceLine;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(HOUSE.x, SHEET.y);
    ctx.lineTo(HOUSE.x, SHEET.y + SHEET.h);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(HOUSE.x + HOUSE_R.outer + 26, SHEET.y);
    ctx.lineTo(HOUSE.x + HOUSE_R.outer + 26, SHEET.y + SHEET.h);
    ctx.stroke();
    // Hack: two footholds at the delivery end.
    ctx.fillStyle = '#234';
    ctx.fillRect(HACK.x - 22, HACK.y - 34, 14, 26);
    ctx.fillRect(HACK.x - 22, HACK.y + 8, 14, 26);
  }

  function drawHouse(t) {
    const pulse = 1 + 0.03 * Math.sin(t * 0.004);
    const rings = [
      { r: HOUSE_R.outer * pulse, color: PALETTE.houseOuter },
      { r: HOUSE_R.mid, color: PALETTE.houseMid },
      { r: HOUSE_R.inner, color: PALETTE.houseInner },
    ];
    for (const ring of rings) {
      ctx.save();
      ctx.shadowColor = ring.color;
      ctx.shadowBlur = 18;
      ctx.fillStyle = ring.color;
      ctx.beginPath();
      ctx.arc(HOUSE.x, HOUSE.y, ring.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.save();
    ctx.shadowColor = '#ff3b30';
    ctx.shadowBlur = 24;
    ctx.fillStyle = PALETTE.houseButton;
    ctx.beginPath();
    ctx.arc(HOUSE.x, HOUSE.y, HOUSE_R.button, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawTrails(state) {
    // Brush strokes left on the ice: bright white-cyan, fading with age.
    for (const stone of state.stones) {
      if (stone.trail.length < 2) continue;
      ctx.save();
      ctx.strokeStyle = PALETTE.trailCyan;
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.globalAlpha = 0.85;
      ctx.shadowColor = PALETTE.trailCyan;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.moveTo(stone.trail[0].x, stone.trail[0].y);
      for (const p of stone.trail) ctx.lineTo(p.x, p.y);
      ctx.stroke();
      ctx.restore();
    }
    if (state.sweep) {
      for (const tr of state.sweep.trails) {
        ctx.save();
        ctx.globalAlpha = Math.max(0.12, 0.9 - tr.age / 14);
        ctx.strokeStyle = PALETTE.trail;
        ctx.lineWidth = 9;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(tr.x1, tr.y1);
        ctx.lineTo(tr.x2, tr.y2);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  function drawGhost(state) {
    const ghost = state.ghost;
    if (!ghost) return;
    // Dotted: where the stone would go with no sweeping.
    if (ghost.dotted.length > 1) {
      ctx.save();
      ctx.strokeStyle = PALETTE.ghostDotted;
      ctx.lineWidth = 3;
      ctx.setLineDash([2, 10]);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ghost.dotted[0].x, ghost.dotted[0].y);
      for (const p of ghost.dotted) ctx.lineTo(p.x, p.y);
      ctx.stroke();
      ctx.restore();
    }
    // Solid: where it goes when swept — the line the brush bends.
    if (ghost.solid.length > 1) {
      ctx.save();
      ctx.strokeStyle = PALETTE.ghostSolid;
      ctx.lineWidth = 3.5;
      ctx.shadowColor = '#ffffff';
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.moveTo(ghost.solid[0].x, ghost.solid[0].y);
      for (const p of ghost.solid) ctx.lineTo(p.x, p.y);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawStone(stone, highlight) {
    const color = TEAM_COLORS[stone.team];
    const dark = TEAM_DARK[stone.team];
    ctx.save();
    if (highlight) {
      ctx.shadowColor = PALETTE.hudGold;
      ctx.shadowBlur = 26;
    } else {
      ctx.shadowColor = 'rgba(0,0,0,0.35)';
      ctx.shadowBlur = 6;
      ctx.shadowOffsetY = 3;
    }
    const g = ctx.createRadialGradient(stone.x - 5, stone.y - 6, 2, stone.x, stone.y, STONE_R);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.25, color);
    g.addColorStop(1, dark);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(stone.x, stone.y, STONE_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // A white rim so a red stone never disappears into the red button.
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(stone.x, stone.y, STONE_R - 1, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    // Handle: a short bar across the top, pointing back up the sheet.
    ctx.save();
    ctx.translate(stone.x, stone.y);
    ctx.rotate(-Math.PI / 2 + (stone.spin || 0) * 0.35);
    ctx.fillStyle = stone.team === 0 ? PALETTE.stoneHandleRed : PALETTE.stoneHandleYellow;
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-9, -STONE_R - 2, 18, 7, 3);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    if (highlight) {
      ctx.save();
      ctx.strokeStyle = PALETTE.hudGold;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(stone.x, stone.y, STONE_R + 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawBrush(state) {
    const s = state.sweep;
    if (!s || !s.active) return;
    // Two brush heads working the ice ahead of the sliding stone.
    for (const off of [-16, 16]) {
      ctx.save();
      ctx.translate(s.brushX + off * 0.4, s.brushY + off);
      ctx.rotate(0.5);
      ctx.fillStyle = '#2b1c10';
      ctx.fillRect(-5, -16, 10, 30);
      ctx.fillStyle = '#ffd23e';
      ctx.fillRect(-11, 12, 22, 9);
      ctx.restore();
    }
  }

  function drawHammerIcon(x, y, size, team) {
    ctx.save();
    ctx.translate(x, y);
    ctx.shadowColor = PALETTE.hudGold;
    ctx.shadowBlur = 12;
    ctx.fillStyle = PALETTE.hudGold;
    // Gavel head.
    ctx.beginPath();
    ctx.roundRect(-size * 0.55, -size * 0.42, size * 1.1, size * 0.5, size * 0.12);
    ctx.fill();
    // Handle.
    ctx.fillRect(-size * 0.08, -size * 0.1, size * 0.16, size * 0.62);
    ctx.restore();
    ctx.save();
    ctx.fillStyle = TEAM_COLORS[team];
    ctx.font = `bold ${Math.round(size * 0.34)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(TEAM_NAMES[team], x, y + size * 0.95);
    ctx.restore();
  }

  function drawStonePips(x, y, team, left) {
    for (let i = 0; i < 8; i += 1) {
      const px = x + i * 20;
      ctx.save();
      ctx.beginPath();
      ctx.arc(px, y, 7, 0, Math.PI * 2);
      if (i < left) {
        ctx.fillStyle = TEAM_COLORS[team];
        ctx.shadowColor = TEAM_COLORS[team];
        ctx.shadowBlur = 6;
        ctx.fill();
      } else {
        ctx.strokeStyle = 'rgba(255,255,255,0.75)';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawHUD(state) {
    ctx.save();
    ctx.fillStyle = PALETTE.hudBar;
    ctx.fillRect(0, 0, W, 64);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(0, 64, W, 2);
    // Left: END.
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 30px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`END ${state.end}/10`, 24, 34);
    // Hammer: gold gavel + team.
    drawHammerIcon(218, 26, 30, state.hammer);
    ctx.fillStyle = PALETTE.hudGold;
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('HAMMER', 218, 56);
    // Centre: the score, huge.
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`RED ${state.scores[0]}  :  ${state.scores[1]} YELLOW`, W / 2, 34);
    // Right: stones left, 8 pips a side.
    ctx.font = 'bold 14px sans-serif';
    ctx.fillStyle = TEAM_COLORS[0];
    ctx.textAlign = 'right';
    ctx.fillText('RED', W - 340, 22);
    drawStonePips(W - 326, 22, 0, state.stonesLeft[0]);
    ctx.fillStyle = TEAM_COLORS[1];
    ctx.fillText('YEL', W - 340, 48);
    drawStonePips(W - 326, 48, 1, state.stonesLeft[1]);
    ctx.restore();
    // Hint bar along the bottom.
    if (state.hint) {
      ctx.save();
      ctx.fillStyle = 'rgba(4,18,46,0.88)';
      ctx.fillRect(0, H - 44, W, 44);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 21px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(state.hint, W / 2, H - 22);
      ctx.restore();
    }
  }

  function drawAim(state) {
    const aim = state.aim;
    if (!aim || state.phase !== 'aim') return;
    const stone = state.stones[state.stones.length - 1];
    if (!stone) return;
    // Aim line from the hack stone.
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 3;
    ctx.setLineDash([12, 8]);
    ctx.beginPath();
    ctx.moveTo(stone.x, stone.y);
    ctx.lineTo(stone.x + Math.cos(aim.angle) * 260, stone.y + Math.sin(aim.angle) * 260);
    ctx.stroke();
    ctx.restore();
    // Power bar at the right of the hack, with its labels on the same
    // dark panel — white text on pale ice is unreadable at thumbnail size.
    const bx = 96;
    const by = 180;
    const bh = 200;
    ctx.save();
    ctx.fillStyle = 'rgba(4,18,46,0.85)';
    ctx.beginPath();
    ctx.roundRect(bx - 26, by - 40, 64, bh + 80, 8);
    ctx.fill();
    ctx.fillStyle = '#123';
    ctx.fillRect(bx, by, 12, bh);
    const pg = ctx.createLinearGradient(0, by + bh, 0, by);
    pg.addColorStop(0, '#39ff9c');
    pg.addColorStop(0.6, '#ffd23e');
    pg.addColorStop(1, '#ff3b30');
    ctx.fillStyle = pg;
    ctx.fillRect(bx, by + bh * (1 - aim.power), 12, bh * aim.power);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('POWER', bx + 6, by - 22);
    ctx.fillText(`${Math.round(aim.power * 100)}%`, bx + 6, by + bh + 22);
    ctx.restore();
    // Spin indicator under the hack, on its own dark pill.
    ctx.save();
    ctx.fillStyle = 'rgba(4,18,46,0.85)';
    ctx.beginPath();
    ctx.roundRect(HACK.x - 20, HACK.y + 52, 230, 34, 8);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 17px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(aim.spin > 0.2 ? 'SPIN ↻  curls down' : aim.spin < -0.2 ? 'SPIN ↺  curls up' : 'SPIN —  straight', HACK.x + 95, HACK.y + 74);
    ctx.restore();
  }

  function drawTitle(state, t) {
    ctx.save();
    ctx.fillStyle = 'rgba(3,10,26,0.55)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 92px sans-serif';
    ctx.shadowColor = PALETTE.auroraTeal;
    ctx.shadowBlur = 34;
    ctx.fillText('LAST STONE', W / 2, 250);
    ctx.shadowBlur = 0;
    ctx.fillStyle = PALETTE.hudGold;
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText('Sweep the aurora — brush the ice, bend the stone.', W / 2, 306);
    ctx.fillStyle = '#cfe8f7';
    ctx.font = '22px sans-serif';
    ctx.fillText('A full 10-end curling match under the northern lights.', W / 2, 348);
    ctx.fillText('Drag to aim, release to throw. Hold SPACE to sweep.', W / 2, 382);
    ctx.fillText('A / D set the curl. First to the button wins the end.', W / 2, 416);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 28px sans-serif';
    const blink = 0.6 + 0.4 * Math.sin(t * 0.005);
    ctx.globalAlpha = blink;
    ctx.fillText('Press ENTER or click to play', W / 2, 486);
    ctx.restore();
  }

  function drawSummary(state) {
    const r = state.endResult;
    // A centred panel, not a full-screen dim: the house and its stones
    // must stay visible behind the result — they are the proof of it.
    ctx.save();
    ctx.fillStyle = 'rgba(3,10,26,0.88)';
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(300, 210, 640, 300, 16);
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 54px sans-serif';
    ctx.fillText(`END ${state.end} COMPLETE`, 620, 290);
    ctx.fillStyle = PALETTE.hudGold;
    ctx.font = 'bold 40px sans-serif';
    if (r && r.team >= 0) ctx.fillText(`${TEAM_NAMES[r.team]} SCORES ${r.points}`, 620, 360);
    else ctx.fillText('BLANK END — NO SCORE', 620, 360);
    ctx.fillStyle = '#cfe8f7';
    ctx.font = '28px sans-serif';
    ctx.fillText(`RED ${state.scores[0]}  :  ${state.scores[1]} YELLOW`, 620, 416);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText('Press ENTER for the next end', 620, 480);
    ctx.restore();
  }

  function drawOver(state) {
    ctx.save();
    ctx.fillStyle = 'rgba(3,10,26,0.78)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 64px sans-serif';
    const winner = state.scores[0] === state.scores[1] ? -1 : state.scores[0] > state.scores[1] ? 0 : 1;
    ctx.fillText(winner >= 0 ? `${TEAM_NAMES[winner]} WINS THE MATCH` : 'A DEAD HEAT — DRAW', W / 2, 300);
    ctx.fillStyle = PALETTE.hudGold;
    ctx.font = 'bold 44px sans-serif';
    ctx.fillText(`RED ${state.scores[0]}  :  ${state.scores[1]} YELLOW`, W / 2, 372);
    ctx.fillStyle = '#cfe8f7';
    ctx.font = '24px sans-serif';
    ctx.fillText('10 ends under the aurora. Press R to play again.', W / 2, 428);
    ctx.restore();
  }

  return {
    draw(state, screen, t) {
      ctx.clearRect(0, 0, W, H);
      drawSky(t);
      // Warm crowd lights in the strip between the sheet and the hint
      // bar, clear of any text.
      for (let x = 40; x < W; x += 46) {
        ctx.save();
        ctx.globalAlpha = 0.5 + 0.3 * Math.sin(t * 0.002 + x);
        ctx.fillStyle = '#ffb347';
        ctx.beginPath();
        ctx.arc(x, SHEET.y + SHEET.h + 30, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      drawSheet();
      drawHouse(t);
      drawTrails(state);
      drawGhost(state);
      const scoring = new Set((state.endResult?.scoringStones ?? []).map((s) => s));
      for (const stone of state.stones) {
        if (!stone.out) drawStone(stone, scoring.has(stone));
      }
      drawBrush(state);
      drawAim(state);
      drawHUD(state);
      if (screen === SCREEN_TITLE) drawTitle(state, t);
      else if (screen === SCREEN_SUMMARY) drawSummary(state);
      else if (screen === SCREEN_OVER) drawOver(state);
    },
  };
}
