// All drawing: pitch, crowd, players, ball + shadow, HUD, banners.
// The canvas is 1280x480 and the game never draws outside it.
import { PITCH, TEAMS, TUNING } from './config.js';

const STRIPES = ['#3da33d', '#359535'];

// One fixed crowd, generated once from a seed so the dots never flicker
// between frames — only their jump and wave animate.
function seededRandom(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CROWD_PALETTE = ['#f5d76e', '#e8443a', '#38b6e8', '#f2f2f2', '#ff9f43'];
const CROWD_DOTS = (() => {
  const rnd = seededRandom(20261207);
  const dots = [];
  for (let i = 0; i < 420; i++) {
    dots.push({ x: 8 + rnd() * 1264, y: 10 + rnd() * 60, c: i % CROWD_PALETTE.length, p: rnd() * 6.28 });
  }
  return dots;
})();

export function drawCrowd(ctx, state, time) {
  // Stands: a dark band above the pitch, full of dots that jump when a
  // goal goes in and wave gently the rest of the time.
  ctx.fillStyle = '#20293a';
  ctx.fillRect(0, 0, PITCH.width, PITCH.top - 6);
  const excite = state.crowdExcite;
  for (const dot of CROWD_DOTS) {
    const wave = Math.sin(time * 2 + dot.p) * 2;
    const jump = excite > 0 ? Math.abs(Math.sin(time * 9 + dot.p)) * excite * 14 : 0;
    ctx.fillStyle = CROWD_PALETTE[dot.c];
    ctx.beginPath();
    ctx.arc(dot.x, dot.y + wave - jump, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // White divider between the stands and the pitch.
  ctx.fillStyle = '#f2f2f2';
  ctx.fillRect(0, PITCH.top - 6, PITCH.width, 6);
}

export function drawPitch(ctx) {
  // Mowed stripes.
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = STRIPES[i % 2];
    ctx.fillRect(PITCH.left + (i * (PITCH.right - PITCH.left)) / 8, PITCH.top, (PITCH.right - PITCH.left) / 8, PITCH.bottom - PITCH.top);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.left, PITCH.top, PITCH.right - PITCH.left, PITCH.bottom - PITCH.top);
  // Halfway line + centre circle + spot.
  ctx.beginPath();
  ctx.moveTo(640, PITCH.top);
  ctx.lineTo(640, PITCH.bottom);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(640, 274, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(640, 274, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes.
  ctx.strokeRect(PITCH.left, 150, 150, 248);
  ctx.strokeRect(PITCH.right - 150, 150, 150, 248);
  ctx.strokeRect(PITCH.left, 205, 62, 138);
  ctx.strokeRect(PITCH.right - 62, 205, 62, 138);
  // Goals: white frames standing off the pitch ends.
  drawGoal(ctx, PITCH.left, -1);
  drawGoal(ctx, PITCH.right, 1);
}

function drawGoal(ctx, x, dir) {
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(dir < 0 ? x - PITCH.goalDepth : x, PITCH.goalTop, PITCH.goalDepth, PITCH.goalBottom - PITCH.goalTop);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x, PITCH.goalTop);
  ctx.lineTo(x + dir * PITCH.goalDepth, PITCH.goalTop);
  ctx.lineTo(x + dir * PITCH.goalDepth, PITCH.goalBottom);
  ctx.lineTo(x, PITCH.goalBottom);
  ctx.stroke();
  // Net mesh.
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 1;
  for (let gy = PITCH.goalTop + 12; gy < PITCH.goalBottom; gy += 12) {
    ctx.beginPath();
    ctx.moveTo(x, gy);
    ctx.lineTo(x + dir * PITCH.goalDepth, gy);
    ctx.stroke();
  }
  for (let gx = 6; gx < PITCH.goalDepth; gx += 8) {
    ctx.beginPath();
    ctx.moveTo(x + dir * gx, PITCH.goalTop);
    ctx.lineTo(x + dir * gx, PITCH.goalBottom);
    ctx.stroke();
  }
}

function drawPlayer(ctx, p, state) {
  const team = p.team === 'home' ? TEAMS.home : TEAMS.away;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 13, 12, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  // Legs + body: a chibi footballer with a shirt, shorts and a head.
  const bob = Math.hypot(p.vx, p.vy) > 40 ? Math.sin(state.time * 14 + p.x) * 2 : 0;
  ctx.fillStyle = team.shorts;
  ctx.fillRect(p.x - 6, p.y + 2 + bob, 5, 9);
  ctx.fillRect(p.x + 1, p.y + 2 - bob, 5, 9);
  ctx.fillStyle = team.shirt;
  ctx.beginPath();
  ctx.arc(p.x, p.y - 1, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath();
  ctx.arc(p.x, p.y - 13, 7, 0, Math.PI * 2);
  ctx.fill();
  // Hair.
  ctx.fillStyle = '#26221f';
  ctx.beginPath();
  ctx.arc(p.x, p.y - 16, 7, Math.PI, Math.PI * 2);
  ctx.fill();
  // Number on the shirt.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 10px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(p.number), p.x, p.y + 2);
  // Controlled-player ring + stamina bar.
  if (p.controlled) {
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 18, 0, Math.PI * 2);
    ctx.stroke();
    const w = 34;
    const frac = Math.max(0, p.stamina / TUNING.staminaMax);
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(p.x - w / 2, p.y - 32, w, 5);
    ctx.fillStyle = frac > 0.25 ? '#7ee787' : '#ff6b5e';
    ctx.fillRect(p.x - w / 2, p.y - 32, w * frac, 5);
  }
  // Goalkeeper gloves.
  if (p.role === 'gk') {
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.arc(p.x - 12, p.y - 4, 4, 0, Math.PI * 2);
    ctx.arc(p.x + 12, p.y - 4, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawBall(ctx, ball) {
  // Ground shadow shrinks as the ball rises, so height reads instantly.
  const h = ball.z;
  const shadowScale = Math.max(0.35, 1 - h / 260);
  ctx.fillStyle = `rgba(0,0,0,${0.35 * shadowScale})`;
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 7, 9 * shadowScale, 3.5 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  const y = ball.y - h * 0.55;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, y, TUNING.ballRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#222';
  ctx.beginPath();
  ctx.arc(ball.x, y, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ball.x - 5, y - 4, 1.8, 0, Math.PI * 2);
  ctx.arc(ball.x + 5, y - 3, 1.8, 0, Math.PI * 2);
  ctx.arc(ball.x, y + 5, 1.8, 0, Math.PI * 2);
  ctx.fill();
}

function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function drawHUD(ctx, state) {
  // Scoreboard pill, top centre.
  const w = 420;
  const x = (PITCH.width - w) / 2;
  ctx.fillStyle = 'rgba(10,16,26,0.92)';
  roundRect(ctx, x, 8, w, 52, 10);
  ctx.fill();
  ctx.fillStyle = '#38b6e8';
  ctx.fillRect(x + 12, 22, 26, 22);
  ctx.fillStyle = '#e8443a';
  ctx.fillRect(x + w - 38, 22, 26, 22);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 19px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(TEAMS.home.short, x + 66, 38);
  ctx.fillText(TEAMS.away.short, x + w - 66, 38);
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(`${state.score.home}  -  ${state.score.away}`, x + w / 2, 40);
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText(formatClock(state.clock), x + w / 2, 55);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '12px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('WASD gerak · Space oper · Shift tembak / sprint · Klik oper ke titik', 16, PITCH.height - 8);
  ctx.textAlign = 'right';
  ctx.fillText(state.phase === 'play' ? 'Pelangi FC menyerang →' : '', PITCH.width - 16, PITCH.height - 8);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawBanner(ctx, state) {
  if (state.phase !== 'goal' && state.phase !== 'fulltime') return;
  const cx = PITCH.width / 2;
  const cy = 210;
  ctx.fillStyle = 'rgba(10,16,26,0.88)';
  roundRect(ctx, cx - 330, cy - 58, 660, 116, 14);
  ctx.fill();
  ctx.strokeStyle = '#ffd23f';
  ctx.lineWidth = 3;
  roundRect(ctx, cx - 330, cy - 58, 660, 116, 14);
  ctx.stroke();
  ctx.textAlign = 'center';
  if (state.phase === 'goal') {
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 44px sans-serif';
    ctx.fillText('GOOOL!', cx, cy - 6);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(state.bannerText, cx, cy + 30);
  } else {
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 40px sans-serif';
    ctx.fillText('FULL TIME', cx, cy - 8);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText(state.bannerText, cx, cy + 28);
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.font = '16px sans-serif';
    ctx.fillText('Tekan R untuk main lagi', cx, cy + 52);
  }
}

export function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(8,12,20,0.72)';
  ctx.fillRect(0, 0, PITCH.width, PITCH.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 58px sans-serif';
  ctx.fillText('SEPAKBOLA 5v5', 640, 130);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText('Pelangi FC  vs  Mentari FC', 640, 178);
  ctx.font = '20px sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fillText('WASD / panah — gerak   ·   Space — oper   ·   Shift — tembak', 640, 236);
  ctx.fillText('Tahan Shift sambil lari — sprint (stamina habis = lambat)', 640, 266);
  ctx.fillText('Klik mouse — oper ke titik yang diklik', 640, 296);
  ctx.fillStyle = '#7ee787';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('Tekan Enter atau klik untuk kick-off  •  2:00 pertandingan', 640, 352);
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.font = '16px sans-serif';
  ctx.fillText('Pemain yang dikontrol berlingkar kuning — otomatis pindah ke rekan terdekat bola', 640, 392);
}

export function drawGame(ctx, state) {
  // Clear the whole canvas first: without this, anything drawn outside
  // the pitch stripes (a ball rolling into the goal mouth, for example)
  // leaves a trail behind it.
  ctx.fillStyle = '#101623';
  ctx.fillRect(0, 0, PITCH.width, PITCH.height);
  drawCrowd(ctx, state, state.time);
  drawPitch(ctx);
  const all = [...state.home, ...state.away].sort((a, b) => a.y - b.y);
  for (const p of all) drawPlayer(ctx, p, state);
  drawBall(ctx, state.ball);
  drawHUD(ctx, state);
  drawBanner(ctx, state);
  if (state.phase === 'title') drawTitle(ctx, state);
}
