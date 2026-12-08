// Team shape, runs, pressing and goalkeeper behaviour.
// All AI works through the same movement helper as the human player,
// so AI and human players share one physics feel.
import { PITCH, TUNING } from './config.js';
import { stepPlayer, canTakeBall, kickBall, shootBall } from './physics.js';

function homeX(p, frac) {
  return PITCH.left + frac * (PITCH.right - PITCH.left);
}

function awayX(p, frac) {
  return PITCH.right - frac * (PITCH.right - PITCH.left);
}

// Where a player stands when the team is in its shape: formation slot,
// shifted toward the ball so the team stays compact.
export function shapeSpot(p, ball, teamAttacksRight) {
  const slot = p.slot;
  const lean = 0.16;
  const ballFrac = (ball.x - PITCH.left) / (PITCH.right - PITCH.left);
  const fx = slot.x + (ballFrac - 0.5) * lean * (teamAttacksRight ? 1 : -1);
  const x = teamAttacksRight ? homeX(p, clamp01(fx)) : awayX(p, clamp01(fx));
  const fy = slot.y + (ball.y - (PITCH.top + PITCH.bottom) / 2) / (PITCH.bottom - PITCH.top) * 0.08;
  const y = PITCH.top + clamp01(fy) * (PITCH.bottom - PITCH.top);
  return { x, y };
}

function clamp01(v) {
  return Math.max(0.05, Math.min(0.95, v));
}

function nearestOpponent(p, opponents) {
  let best = null;
  let bd = Infinity;
  for (const o of opponents) {
    const d = Math.hypot(o.x - p.x, o.y - p.y);
    if (d < bd) {
      bd = d;
      best = o;
    }
  }
  return { player: best, dist: bd };
}

function goalCentre(attacksRight) {
  return {
    x: attacksRight ? PITCH.right : PITCH.left,
    y: (PITCH.goalTop + PITCH.goalBottom) / 2,
  };
}

// Pick the best pass target for an AI carrier: a teammate ahead of the
// ball with the most space around them.
export function bestPassTarget(carrier, teammates) {
  let best = null;
  let bestScore = -Infinity;
  for (const t of teammates) {
    if (t === carrier || t.role === 'gk') continue;
    const ahead = (t.x - carrier.x) * carrier.faceX + (t.y - carrier.y) * carrier.faceY;
    const space = 260 - Math.min(260, nearestOpponent(t, carrier.opponents || []).dist);
    const score = ahead * 0.6 + space;
    if (score > bestScore) {
      bestScore = score;
      best = t;
    }
  }
  return best;
}

// One AI step for a single outfield player.
function updateOutfield(p, state, dt) {
  const ball = state.ball;
  const myTeam = p.team === 'home' ? state.home : state.away;
  const foes = p.team === 'home' ? state.away : state.home;
  const attacksRight = p.team === 'home';
  const carrier = ball.owner;
  const iHaveIt = carrier === p;
  const mateHasIt = carrier && carrier.team === p.team;
  const foeHasIt = carrier && carrier.team !== p.team;

  // Recovery: stamina comes back whenever the player is not sprinting.
  p.stamina = Math.min(TUNING.staminaMax, p.stamina + TUNING.staminaRecover * dt);
  const tired = p.stamina < TUNING.tiredBelow;
  const speed = tired ? TUNING.tiredSpeed : TUNING.jogSpeed;

  if (iHaveIt) {
    // Dribble toward the opponent goal, steering away from the nearest foe.
    const goal = goalCentre(attacksRight);
    const foe = nearestOpponent(p, foes);
    let tx = goal.x;
    let ty = goal.y;
    if (foe.player && foe.dist < 90) {
      const away = Math.atan2(p.y - foe.player.y, p.x - foe.player.x);
      tx = p.x + Math.cos(away) * 60 + (attacksRight ? 60 : -60);
      ty = p.y + Math.sin(away) * 60;
    }
    stepPlayer(p, tx, ty, speed, dt);
    // Shoot when close, pass when pressed.
    const goalDist = Math.hypot(goal.x - p.x, goal.y - p.y);
    if (goalDist < 320 && Math.random() < dt * 1.6) {
      state.pendingShot = p;
    } else if (foe.player && foe.dist < 55 && Math.random() < dt * 2.2) {
      const target = bestPassTarget(p, myTeam);
      if (target) state.pendingPass = { from: p, to: target };
    }
    return;
  }

  if (mateHasIt) {
    // Make a run: push up the wing away from the carrier, stay onside-ish.
    const run = shapeSpot(p, ball, attacksRight);
    const push = attacksRight ? 60 : -60;
    stepPlayer(p, run.x + push, run.y, speed, dt);
    return;
  }

  if (foeHasIt) {
    // Press: the closest two outfielders close the carrier down,
    // the rest fall back into shape between ball and own goal.
    const dist = Math.hypot(carrier.x - p.x, carrier.y - p.y);
    const rank = myTeam
      .filter((q) => q.role !== 'gk')
      .map((q) => ({ q, d: Math.hypot(carrier.x - q.x, carrier.y - q.y) }))
      .sort((a, b) => a.d - b.d)
      .findIndex((e) => e.q === p);
    if (rank < 2 && dist < TUNING.pressRadius) {
      const sprint = dist > 120 && p.stamina > 30;
      if (sprint) p.stamina -= TUNING.staminaDrain * dt;
      stepPlayer(p, carrier.x, carrier.y, sprint ? TUNING.sprintSpeed : speed, dt);
      if (canTakeBall(p, ball)) state.pendingTackle = p;
    } else {
      const spot = shapeSpot(p, ball, attacksRight);
      stepPlayer(p, spot.x, spot.y, speed, dt);
    }
    return;
  }

  // Loose ball: nearest outfielder chases it, the rest hold shape.
  const dist = Math.hypot(ball.x - p.x, ball.y - p.y);
  const rank = myTeam
    .filter((q) => q.role !== 'gk')
    .map((q) => ({ q, d: Math.hypot(ball.x - q.x, ball.y - q.y) }))
    .sort((a, b) => a.d - b.d)
    .findIndex((e) => e.q === p);
  if (rank === 0) {
    const sprint = dist > 140 && p.stamina > 30;
    if (sprint) p.stamina -= TUNING.staminaDrain * dt;
    stepPlayer(p, ball.x, ball.y, sprint ? TUNING.sprintSpeed : speed, dt);
  } else {
    const spot = shapeSpot(p, ball, attacksRight);
    stepPlayer(p, spot.x, spot.y, speed, dt);
  }
}

// Goalkeeper: shuffle along the goal line tracking the ball, dive at
// fast shots that are on target.
function updateKeeper(p, state, dt) {
  const ball = state.ball;
  const attacksRight = p.team === 'home';
  const myGoalX = attacksRight ? PITCH.left : PITCH.right;
  const centreY = (PITCH.goalTop + PITCH.goalBottom) / 2;
  const ballSpeed = Math.hypot(ball.vx, ball.vy);
  const headingHere =
    ball.owner == null &&
    ballSpeed > 300 &&
    ((attacksRight && ball.vx < 0) || (!attacksRight && ball.vx > 0));
  const onTarget = ball.y > PITCH.goalTop - 10 && ball.y < PITCH.goalBottom + 10;

  p.stamina = Math.min(TUNING.staminaMax, p.stamina + TUNING.staminaRecover * dt);

  if (headingHere && onTarget) {
    // Dive: commit to the ball's line.
    const t = Math.max(0.05, (ball.x - myGoalX) / (ball.vx || 1));
    const meetY = ball.y + ball.vy * Math.min(t, 0.6);
    stepPlayer(p, myGoalX + (attacksRight ? 14 : -14), meetY, TUNING.gkDiveSpeed, dt);
    if (canTakeBall(p, ball)) state.pendingSave = p;
    return;
  }

  const trackY = centreY + (ball.y - centreY) * 0.45;
  const outX = myGoalX + (attacksRight ? 26 : -26);
  const out = ball.owner && ball.owner.team === p.team ? 0 : Math.min(46, Math.abs(ball.x - myGoalX) * 0.06);
  stepPlayer(p, outX + (attacksRight ? out : -out), trackY, TUNING.jogSpeed, dt);
}

export function updateAI(state, dt) {
  state.pendingPass = null;
  state.pendingShot = null;
  state.pendingTackle = null;
  state.pendingSave = null;
  const all = [...state.home, ...state.away];
  for (const p of all) {
    if (p.controlled) continue;
    if (p.role === 'gk') updateKeeper(p, state, dt);
    else updateOutfield(p, state, dt);
  }
  // Resolve the AI's chosen actions after everyone has moved.
  if (state.pendingShot) {
    const s = state.pendingShot;
    shootBall(state.ball, s, s.team === 'home');
  }
  if (state.pendingPass) {
    const { from, to } = state.pendingPass;
    if (state.ball.owner === from) {
      kickBall(state.ball, from, to.x, to.y, TUNING.passSpeed, 0);
      state.lastPassAt = state.time;
    }
  }
  if (state.pendingTackle || state.pendingSave) {
    const tackler = state.pendingTackle || state.pendingSave;
    if (state.ball.owner && state.ball.owner.team !== tackler.team) {
      state.ball.owner = tackler;
      state.ball.lastTouch = tackler;
    }
  }
}
