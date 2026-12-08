// Ball and player movement, collisions, post bounces, shot arcs.
// Pure functions over plain objects — no DOM, so Node can import this
// module directly for headless tests.
import { PITCH, TUNING } from './config.js';

export function createBall() {
  return { x: 640, y: 274, z: 0, vx: 0, vy: 0, vz: 0, owner: null, lastTouch: null };
}

export function clampToPitch(p, radius) {
  p.x = Math.max(PITCH.left + radius, Math.min(PITCH.right - radius, p.x));
  p.y = Math.max(PITCH.top + radius, Math.min(PITCH.bottom - radius, p.y));
}

// One physics step for the ball. Returns an event string when something
// notable happens: 'post', 'goal-home', 'goal-away', or null.
export function stepBall(ball, dt) {
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  if (ball.z > 0) {
    ball.vz -= TUNING.gravity * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
      ball.vx *= 0.82;
      ball.vy *= 0.82;
    }
  } else {
    const drag = Math.exp(-TUNING.ballFriction * dt);
    ball.vx *= drag;
    ball.vy *= drag;
    if (Math.hypot(ball.vx, ball.vy) < 4) {
      ball.vx = 0;
      ball.vy = 0;
    }
  }
  if (ball.z > 0) {
    const air = Math.exp(-TUNING.ballAirDrag * dt);
    ball.vx *= air;
    ball.vy *= air;
  }

  const goalTop = PITCH.goalTop;
  const goalBottom = PITCH.goalBottom;
  const r = TUNING.ballRadius;

  // Goal mouths: left goal belongs to the home side, right to away.
  if (ball.x - r <= PITCH.left && ball.y > goalTop && ball.y < goalBottom && ball.z < 90) {
    return 'goal-away';
  }
  if (ball.x + r >= PITCH.right && ball.y > goalTop && ball.y < goalBottom && ball.z < 90) {
    return 'goal-home';
  }

  // Post bounces: the two posts of each goal act like small circles.
  let hitPost = false;
  for (const gx of [PITCH.left, PITCH.right]) {
    for (const gy of [goalTop, goalBottom]) {
      const dx = ball.x - gx;
      const dy = ball.y - gy;
      const d = Math.hypot(dx, dy);
      const min = r + 5;
      if (d > 0.01 && d < min && ball.z < 60) {
        const nx = dx / d;
        const ny = dy / d;
        const dot = ball.vx * nx + ball.vy * ny;
        if (dot < 0) {
          ball.vx -= 2 * dot * nx;
          ball.vy -= 2 * dot * ny;
          ball.vx *= 0.85;
          ball.vy *= 0.85;
          hitPost = true;
        }
        ball.x = gx + nx * min;
        ball.y = gy + ny * min;
      }
    }
  }

  // Side walls keep the ball in play (5-a-side, no throw-ins).
  if (ball.y - r < PITCH.top) {
    ball.y = PITCH.top + r;
    ball.vy = Math.abs(ball.vy) * 0.72;
  }
  if (ball.y + r > PITCH.bottom) {
    ball.y = PITCH.bottom - r;
    ball.vy = -Math.abs(ball.vy) * 0.72;
  }
  if (ball.x - r < PITCH.left - PITCH.goalDepth) {
    ball.x = PITCH.left - PITCH.goalDepth + r;
    ball.vx = Math.abs(ball.vx) * 0.72;
  }
  if (ball.x + r > PITCH.right + PITCH.goalDepth) {
    ball.x = PITCH.right + PITCH.goalDepth - r;
    ball.vx = -Math.abs(ball.vx) * 0.72;
  }
  return hitPost ? 'post' : null;
}

// Move a player toward a target point at a capped speed, with
// acceleration smoothing so motion feels weighty, not teleporty.
export function stepPlayer(p, tx, ty, speed, dt) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 1) {
    p.vx *= Math.exp(-8 * dt);
    p.vy *= Math.exp(-8 * dt);
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    return;
  }
  const wantX = (dx / dist) * speed;
  const wantY = (dy / dist) * speed;
  const k = Math.min(1, (TUNING.accel * dt) / speed);
  p.vx += (wantX - p.vx) * k;
  p.vy += (wantY - p.vy) * k;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.faceX = dx / dist;
  p.faceY = dy / dist;
  clampToPitch(p, TUNING.playerRadius);
}

// Ball sticks to its owner's feet while dribbling.
export function dribble(ball, owner) {
  ball.x = owner.x + owner.faceX * (TUNING.playerRadius + 9);
  ball.y = owner.y + owner.faceY * (TUNING.playerRadius + 9);
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
}

// Can this player pick the ball up right now?
export function canTakeBall(p, ball) {
  if (ball.z > 26) return false;
  return Math.hypot(ball.x - p.x, ball.y - p.y) < TUNING.playerRadius + TUNING.ballRadius + 4;
}

// A loose ball near a player gets trapped.
export function tryTrap(ball, players) {
  if (ball.owner) return;
  for (const p of players) {
    if (canTakeBall(p, ball)) {
      ball.owner = p;
      ball.lastTouch = p;
      dribble(ball, p);
      return;
    }
  }
}

// Kick the ball from a player toward a point, with an optional lift
// that makes the ball rise in an arc (shots) instead of rolling.
export function kickBall(ball, from, tx, ty, speed, lift = 0) {
  const dx = tx - from.x;
  const dy = ty - from.y;
  const d = Math.hypot(dx, dy) || 1;
  ball.owner = null;
  ball.lastTouch = from;
  ball.x = from.x + (dx / d) * (TUNING.playerRadius + 10);
  ball.y = from.y + (dy / d) * (TUNING.playerRadius + 10);
  ball.vx = (dx / d) * speed;
  ball.vy = (dy / d) * speed;
  ball.vz = lift;
}

// A shot: fast, rising, aimed at the far corner of the target goal.
export function shootBall(ball, shooter, attackingRight) {
  const gx = attackingRight ? PITCH.right : PITCH.left;
  const corner = shooter.y < (PITCH.goalTop + PITCH.goalBottom) / 2 ? PITCH.goalBottom - 26 : PITCH.goalTop + 26;
  kickBall(ball, shooter, gx, corner, TUNING.shotSpeed, TUNING.shotLift);
}
