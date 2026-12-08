// Match state machine: clock, score, kickoff / goal / full-time.
// No drawing and no DOM here — the loop in main.js drives this.
import { PITCH, TEAMS, TUNING, FORMATION } from './config.js';
import { createBall, dribble, stepBall, tryTrap } from './physics.js';

let nextNumber = 1;

function makePlayer(team, slot, number) {
  return {
    team,
    role: slot.role,
    number,
    slot,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    faceX: team === 'home' ? 1 : -1,
    faceY: 0,
    stamina: TUNING.staminaMax,
    controlled: false,
    opponents: [],
  };
}

export function createMatch() {
  const state = {
    phase: 'title',
    time: 0,
    clock: TUNING.matchSeconds,
    score: { home: 0, away: 0 },
    ball: createBall(),
    home: [],
    away: [],
    controlled: null,
    bannerText: '',
    crowdExcite: 0,
    goalTimer: 0,
    kickoffTimer: 0,
    lastScorer: null,
    // AI action slots, filled by ai.js each tick.
    pendingPass: null,
    pendingShot: null,
    pendingTackle: null,
    pendingSave: null,
    lastPassAt: -10,
  };
  let n = 1;
  for (const slot of FORMATION.home) state.home.push(makePlayer('home', slot, n++));
  n = 1;
  for (const slot of FORMATION.away) state.away.push(makePlayer('away', slot, n++));
  for (const p of state.home) p.opponents = state.away;
  for (const p of state.away) p.opponents = state.home;
  resetPositions(state);
  // Home kicks off: the ball starts at the feet of the home forward.
  state.ball.owner = state.home[3];
  state.controlled = state.home[3];
  state.home[3].controlled = true;
  dribble(state.ball, state.home[3]);
  return state;
}

function spotFor(p, attackingRight) {
  const fracX = p.slot.x;
  const x = attackingRight
    ? PITCH.left + fracX * (PITCH.right - PITCH.left)
    : PITCH.right - fracX * (PITCH.right - PITCH.left);
  const y = PITCH.top + p.slot.y * (PITCH.bottom - PITCH.top);
  return { x, y };
}

export function resetPositions(state) {
  for (const p of state.home) {
    const s = spotFor(p, true);
    p.x = s.x;
    p.y = s.y;
    p.vx = 0;
    p.vy = 0;
    p.faceX = 1;
    p.faceY = 0;
  }
  for (const p of state.away) {
    const s = spotFor(p, false);
    p.x = s.x;
    p.y = s.y;
    p.vx = 0;
    p.vy = 0;
    p.faceX = -1;
    p.faceY = 0;
  }
  state.ball = createBall();
}

export function kickoff(state, team) {
  resetPositions(state);
  state.phase = 'kickoff';
  state.kickoffTimer = TUNING.kickoffCountdown;
  state.bannerText = team === 'home' ? 'Kick-off — Pelangi FC' : 'Kick-off — Mentari FC';
  const taker = (team === 'home' ? state.home : state.away)[3];
  state.ball.owner = taker;
  state.ball.lastTouch = taker;
  dribble(state.ball, taker);
  setControlled(state, taker);
}

export function setControlled(state, player) {
  if (state.controlled) state.controlled.controlled = false;
  state.controlled = player;
  if (player) player.controlled = true;
}

// Auto-switch: control the teammate nearest the ball whenever the ball
// is loose or an opponent has it.
export function autoSwitch(state) {
  if (state.ball.owner && state.ball.owner.team === 'home') return;
  let best = null;
  let bd = Infinity;
  for (const p of state.home) {
    if (p.role === 'gk') continue;
    const d = Math.hypot(state.ball.x - p.x, state.ball.y - p.y);
    if (d < bd) {
      bd = d;
      best = p;
    }
  }
  if (best && best !== state.controlled) setControlled(state, best);
}

function onGoal(state, scoringTeam) {
  state.score[scoringTeam] += 1;
  state.lastScorer = scoringTeam;
  state.phase = 'goal';
  state.goalTimer = TUNING.goalCelebrateSeconds;
  state.crowdExcite = 1;
  const name = scoringTeam === 'home' ? TEAMS.home.name : TEAMS.away.name;
  state.bannerText = `${name} mencetak gol!  ${state.score.home} - ${state.score.away}`;
}

// One tick of the match clock and state machine. Ball movement and
// trapping are handled here; player movement lives in main.js / ai.js.
export function updateMatch(state, dt) {
  state.time += dt;
  if (state.phase === 'title' || state.phase === 'fulltime') {
    state.crowdExcite = Math.max(0, state.crowdExcite - dt * 0.4);
    return;
  }
  if (state.phase === 'kickoff') {
    state.kickoffTimer -= dt;
    if (state.kickoffTimer <= 0) state.phase = 'play';
    return;
  }
  if (state.phase === 'goal') {
    state.goalTimer -= dt;
    state.crowdExcite = Math.max(0, state.crowdExcite - dt * 0.25);
    // The ball keeps rolling during the celebration.
    stepBall(state.ball, dt);
    if (state.goalTimer <= 0) {
      kickoff(state, state.lastScorer === 'home' ? 'away' : 'home');
    }
    return;
  }

  // Playing.
  state.clock -= dt;
  if (state.clock <= 0) {
    state.clock = 0;
    state.phase = 'fulltime';
    const h = state.score.home;
    const a = state.score.away;
    state.bannerText =
      h === a
        ? `Seri ${h} - ${a} — pertandingan imbang!`
        : `${h > a ? TEAMS.home.name : TEAMS.away.name} menang ${h} - ${a}!`;
    state.crowdExcite = 0.7;
    return;
  }

  if (!state.ball.owner) {
    const ev = stepBall(state.ball, dt);
    if (ev === 'goal-home') onGoal(state, 'home');
    else if (ev === 'goal-away') onGoal(state, 'away');
    if (state.phase === 'play') tryTrap(state.ball, [...state.home, ...state.away]);
  } else {
    dribble(state.ball, state.ball.owner);
  }
  state.crowdExcite = Math.max(0, state.crowdExcite - dt * 0.15);
}
