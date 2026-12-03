// Sunset GP — tuning numbers, track shape and colours in one place.
// The world is a fixed 2600x1750 circuit; the renderer follows the player's car,
// so no rule below depends on the screen size.

export const FIELD = { width: 2600, height: 1750 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Laps in a race, and the cars on the grid (player + AI rivals). */
export const RACE = { laps: 3, cars: 4 };

/** Closed-loop control points of the circuit (Catmull-Rom spline through them). */
export const TRACK_CONTROL = [
  [330, 880], [520, 520], [920, 360], [1420, 340], [1830, 400],
  [2160, 580], [2310, 880], [2200, 1180], [1890, 1380], [1480, 1450],
  [1080, 1400], [790, 1260], [540, 1100], [360, 1010],
];

/** Half the road width, in world units; the spline is sampled about every 6 units. */
export const TRACK = { halfWidth: 72, sampleStep: 6 };

export const CAR = {
  length: 46,
  width: 24,
  /** px/s^2 of engine force, and braking force. */
  accel: 420,
  brake: 620,
  /** Top speed on tarmac (px/s), in reverse, and crawling through the grass. */
  maxSpeed: 540,
  maxReverse: 170,
  offroadMax: 210,
  /** Steering: radians per second at full lock and full speed. */
  steerRate: 2.6,
  /** Drag and rolling grip. */
  drag: 0.35,
  offroadDrag: 1.4,
};

export const NITRO = { boost: 1.35, seconds: 1.6 };

/** Two nitro pads, placed by distance along the track (fractions of lap length). */
export const NITRO_PADS = [0.32, 0.78];

/** The AI rivals: name, colour, skill (1 = quickest) and their line offset. */
export const RIVALS = [
  { name: 'Maya', color: '#38bdf8', skill: 0.99, offset: -34 },
  { name: 'Ravi', color: '#4ade80', skill: 0.96, offset: 30 },
  { name: 'Zoe', color: '#c084fc', skill: 0.93, offset: 0 },
];

export const PLAYER = { name: 'You', color: '#ff7a1a' };

export const PALETTE = {
  grassLight: '#7da95c',
  grassDark: '#6b9a4e',
  grassWarm: '#8fae5f',
  asphalt: '#3b4048',
  asphaltEdge: '#262a31',
  kerbRed: '#e5484d',
  kerbWhite: '#f5f2ea',
  line: '#f5f2ea',
  startLine: '#111111',
  hudPanel: 'rgba(12, 16, 24, 0.72)',
  hudText: '#f5f2ea',
  hudMuted: '#c9c2b4',
  hudAccent: '#ffb020',
  title: '#fff3d6',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best race time is kept between visits (this browser only). */
export const BEST_KEY = 'sunset-gp.best-ms';
