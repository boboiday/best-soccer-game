// Pelangi FC vs Mentari FC — tuning numbers in one place.
// Every distance is in canvas pixels, every speed in pixels per second.
export const PITCH = {
  width: 1280,
  height: 480,
  // Green strip the game is drawn on; the crowd sits above it.
  top: 84,
  bottom: 464,
  left: 56,
  right: 1224,
  goalTop: 190,
  goalBottom: 290,
  goalDepth: 26,
};

export const TEAMS = {
  home: {
    name: 'Pelangi FC',
    short: 'PEL',
    shirt: '#38b6e8',
    shorts: '#ffffff',
    socks: '#38b6e8',
    attacksRight: true,
  },
  away: {
    name: 'Mentari FC',
    short: 'MEN',
    shirt: '#e8443a',
    shorts: '#1d2733',
    socks: '#e8443a',
    attacksRight: false,
  },
};

export const TUNING = {
  matchSeconds: 120,
  playerRadius: 13,
  ballRadius: 8,
  // Movement.
  jogSpeed: 168,
  sprintSpeed: 252,
  tiredSpeed: 118,
  accel: 1500,
  // Stamina: a full sprint bar lasts about 6 seconds.
  staminaMax: 100,
  staminaDrain: 17,
  staminaRecover: 11,
  tiredBelow: 22,
  // Ball.
  ballFriction: 0.62, // per second, ground roll
  ballAirDrag: 0.12,
  gravity: 1500,
  passSpeed: 430,
  shotSpeed: 640,
  shotLift: 330,
  dribbleKick: 26,
  // AI.
  pressRadius: 240,
  aiReaction: 0.12,
  gkDiveSpeed: 420,
  goalCelebrateSeconds: 3.0,
  kickoffCountdown: 0.8,
};

export const FORMATION = {
  // x is measured from the team's own goal line, 0..1 across the pitch.
  home: [
    { role: 'gk', x: 0.03, y: 0.5 },
    { role: 'df', x: 0.24, y: 0.28 },
    { role: 'df', x: 0.24, y: 0.72 },
    { role: 'fw', x: 0.52, y: 0.36 },
    { role: 'fw', x: 0.52, y: 0.64 },
  ],
  away: [
    { role: 'gk', x: 0.03, y: 0.5 },
    { role: 'df', x: 0.24, y: 0.28 },
    { role: 'df', x: 0.24, y: 0.72 },
    { role: 'fw', x: 0.52, y: 0.36 },
    { role: 'fw', x: 0.52, y: 0.64 },
  ],
};
