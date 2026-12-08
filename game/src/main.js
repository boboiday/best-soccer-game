// Game loop and wiring: input -> human player -> AI -> match -> render.
// Exposes window.__game so screenshots and headless tests can drive the
// same build the player sees.
import { PITCH, TUNING } from './config.js';
import { createInput, attachInput, moveVector } from './input.js';
import { createMatch, updateMatch, setControlled, autoSwitch, kickoff } from './match.js';
import { updateAI, bestPassTarget } from './ai.js';
import { stepPlayer, kickBall, shootBall, dribble } from './physics.js';
import { drawGame } from './render.js';
import { sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = createInput();
attachInput(input, canvas);
const state = createMatch();

let last = performance.now();
let prevPhase = state.phase;
let muted = false;

function humanStep(dt) {
  const p = state.controlled;
  if (!p || state.phase !== 'play') return;
  const mv = moveVector(input);
  if (mv.x !== 0 || mv.y !== 0) {
    p.faceX = mv.x;
    p.faceY = mv.y;
    input.faceX = mv.x;
    input.faceY = mv.y;
  }
  const sprinting = input.sprint && (mv.x !== 0 || mv.y !== 0) && state.ball.owner !== p;
  let speed = TUNING.jogSpeed;
  if (sprinting && p.stamina > 0) {
    speed = TUNING.sprintSpeed;
    p.stamina = Math.max(0, p.stamina - TUNING.staminaDrain * dt);
  } else {
    p.stamina = Math.min(TUNING.staminaMax, p.stamina + TUNING.staminaRecover * dt);
  }
  if (p.stamina < TUNING.tiredBelow) speed = Math.min(speed, TUNING.tiredSpeed);
  stepPlayer(p, p.x + mv.x * 10, p.y + mv.y * 10, speed, dt);

  // Pass: Space sends the ball to the best-placed teammate ahead.
  if (input.passPressed) {
    input.passPressed = false;
    if (state.ball.owner === p) {
      const target = bestPassTarget(p, state.home);
      if (target) {
        kickBall(state.ball, p, target.x, target.y, TUNING.passSpeed, 0);
        sfx.pass();
      }
    }
  }
  // Mouse click: pass toward the clicked point.
  if (input.click) {
    const pt = input.click;
    input.click = null;
    if (state.phase === 'title') {
      startMatch();
    } else if (state.ball.owner === p) {
      kickBall(state.ball, p, pt.x, pt.y, TUNING.passSpeed, 0);
      sfx.pass();
    }
  }
  // Shoot: a Shift tap while carrying the ball.
  if (input.shootPressed) {
    input.shootPressed = false;
    if (state.ball.owner === p) {
      shootBall(state.ball, p, true);
      sfx.kick(1);
    }
  }
}

function startMatch() {
  sfx.click();
  sfx.whistle(false);
  kickoff(state, 'home');
}

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  if (state.phase === 'title') {
    if (input.confirmPressed || input.click) {
      input.confirmPressed = false;
      input.click = null;
      startMatch();
    }
  } else if (state.phase === 'fulltime') {
    if (input.restartPressed) {
      input.restartPressed = false;
      const fresh = createMatch();
      Object.assign(state, fresh);
      startMatch();
    }
  } else {
    humanStep(dt);
    updateAI(state, dt);
    // AI shot / pass sounds.
    if (state.pendingShot) sfx.kick(1);
    updateMatch(state, dt);
    if (state.phase === 'goal' && prevPhase !== 'goal') {
      sfx.goalCheer();
      sfx.whistle(false);
    }
    if (state.phase === 'fulltime' && prevPhase !== 'fulltime') {
      sfx.whistle(true);
    }
    prevPhase = state.phase;
    autoSwitch(state);
  }
  if (input.mutePressed) {
    input.mutePressed = false;
    muted = !muted;
    sfx.setMuted(muted);
  }
  if (state.ball.owner) dribble(state.ball, state.ball.owner);
  drawGame(ctx, state);
  requestAnimationFrame(frame);
}

// Demo scenes for screenshots: ?scene=kickoff|pass|shot|goal loads the
// real game straight into that state (same code paths as live play).
function applyScene() {
  const scene = new URLSearchParams(location.search).get('scene');
  if (!scene) return;
  startMatch();
  state.phase = 'play';
  if (scene === 'kickoff') return;
  if (scene === 'pass') {
    const carrier = state.home[3];
    const target = state.home[4];
    carrier.x = 560;
    carrier.y = 300;
    target.x = 760;
    target.y = 210;
    state.ball.owner = null;
    kickBall(state.ball, carrier, target.x, target.y, TUNING.passSpeed, 0);
    state.ball.x = 640;
    state.ball.y = 262;
  }
  if (scene === 'shot') {
    const shooter = state.home[4];
    shooter.x = 880;
    shooter.y = 240;
    shooter.faceX = 1;
    state.ball.owner = null;
    shootBall(state.ball, shooter, true);
    state.ball.x = 990;
    state.ball.y = 232;
    state.ball.z = 46;
  }
  if (scene === 'goal') {
    state.score.home = 1;
    state.score.away = 0;
    state.phase = 'goal';
    state.goalTimer = TUNING.goalCelebrateSeconds;
    state.crowdExcite = 1;
    state.bannerText = 'Pelangi FC mencetak gol!  1 - 0';
    state.ball.x = 1210;
    state.ball.y = 240;
    state.ball.z = 0;
    state.ball.owner = null;
    const scorer = state.home[4];
    scorer.x = 1120;
    scorer.y = 240;
  }
}

// Headless / CDP handle: same functions the loop uses, no shortcuts.
window.__game = {
  state,
  input,
  start: startMatch,
  kickoff: (team) => kickoff(state, team),
  scene(name) {
    const url = new URL(location.href);
    url.searchParams.set('scene', name);
    history.replaceState(null, '', url);
    applyScene();
  },
};

applyScene();
requestAnimationFrame(frame);
