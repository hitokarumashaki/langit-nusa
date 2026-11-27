// Langit Nusa — tuning constants and world layout.
// One job: every number that shapes how the game feels and where things sit.

export const VIEW_W = 1280;
export const VIEW_H = 800;
export const SCALE = 1.6; // pixels per metre on screen

// Flight model.
export const PHYSICS = {
  minSpeed: 18, // m/s at idle throttle
  maxSpeed: 80, // m/s at full throttle
  speedLag: 0.5, // how fast speed chases its target (per second)
  stallSpeed: 30, // below this the wing stops lifting and the plane sinks
  sinkRate: 0.85, // extra sink per m/s under stall speed
  maxPitchDeg: 24,
  pitchRateDeg: 55, // how fast the nose answers the keys
  turnSeconds: 1.15, // a 180-degree turn takes this long
  turnSpeedLoss: 0.45, // fraction of speed bled in a turn
  flapSinkCut: 0.5, // flaps cut the sink by this much
  flapDrag: 0.35, // flaps also bleed speed this much faster
  fuelBurnIdle: 0.1, // fuel units per second at idle
  fuelBurnFull: 0.38, // extra fuel units per second at full throttle
  stormDamagePerSec: 4,
  crashSink: -8, // vertical speed at touchdown that breaks the plane
  hardSink: -4.5, // vertical speed at touchdown that hurts the plane
  maxLandingSpeed: 50,
  maxLandingPitchDeg: 12,
};

// World layout: five islands across 9,000 m of sea.
export const WORLD_LENGTH = 9000;
export const SEA_LEVEL = 0;

export const ISLANDS = [
  { name: 'Pulau Landas', x0: 0, x1: 700, peak: 14, runway: { x0: 110, x1: 500 }, palms: 3, volcano: false, lighthouse: false },
  { name: 'Pulau Kelapa', x0: 1800, x1: 2600, peak: 20, runway: { x0: 1950, x1: 2350 }, palms: 7, volcano: false, lighthouse: false },
  { name: 'Pulau Api', x0: 3800, x1: 4700, peak: 260, runway: null, palms: 0, volcano: true, lighthouse: false },
  { name: 'Pulau Mercusuar', x0: 5600, x1: 6400, peak: 16, runway: { x0: 5750, x1: 6150 }, palms: 2, volcano: false, lighthouse: true },
  { name: 'Pulau Cendrawasih', x0: 7900, x1: 8900, peak: 22, runway: { x0: 8050, x1: 8650 }, palms: 6, volcano: false, lighthouse: false },
];

// Ring-run course: eight glowing rings across the route.
export const RING_XS = [1000, 2000, 3600, 4000, 5000, 6000, 7000, 8400];
export const RING_ALTS = [90, 150, 120, 200, 140, 210, 110, 170];
export const RING_RADIUS = 26;

// Storm cells for the cargo mission: centre x, radius, drift. They sit between the
// rings and clear of every runway approach — never on a ring or a runway itself.
export const STORMS = [
  { x: 2700, r: 280, drift: 6 },
  { x: 5200, r: 380, drift: -5 },
  { x: 7600, r: 320, drift: 7 },
];

// Dusk palette: one coherent look for sky, sea and land.
export const PALETTE = {
  skyTop: '#1b2340',
  skyMid: '#4a3560',
  skyLow: '#e8734a',
  sunCore: '#ffd98a',
  sunGlow: '#ff9a3c',
  seaDeep: '#0e4a5a',
  seaShallow: '#2a8a8a',
  island: '#1d4d2b',
  islandDark: '#14361f',
  beach: '#d9b380',
  volcano: '#3a2a2e',
  lava: '#ff7a2a',
  cloud: 'rgba(255, 235, 220, 0.85)',
  stormCloud: '#2b2f3d',
  ringNext: '#ffd23c',
  ringDone: '#3cd2a0',
  ringFar: '#7fd4d4',
  runway: '#2e2e38',
  runwayMark: '#f2f2e8',
  hudText: '#ffe9b0',
  hudDim: '#b8c4d8',
  danger: '#ff5a4a',
  ok: '#3cd2a0',
};
