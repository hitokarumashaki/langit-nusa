// Langit Nusa — the world: islands, runways, rings, storms, clouds, birds.
// One job: turn a seed into the archipelago the plane flies over, and answer how high
// the ground is at any distance along the route.

import { ISLANDS, RING_XS, RING_ALTS, RING_RADIUS, STORMS, WORLD_LENGTH } from './config.js';
import { makeRng, range } from './random.js';

function smoothstep(t) {
  const x = t < 0 ? 0 : t > 1 ? 1 : t;
  return x * x * (3 - 2 * x);
}

// Height of one island's hill at distance x (0 outside the island).
function islandHeight(island, x) {
  if (x < island.x0 || x > island.x1) return 0;
  const t = (x - island.x0) / (island.x1 - island.x0);
  const bump = Math.sin(Math.PI * Math.pow(t, 0.8));
  if (island.volcano) {
    // A steep cone with a crater dip at the top.
    const cone = 1 - Math.abs(t - 0.5) * 2;
    const crater = t > 0.42 && t < 0.58 ? 0.82 : 1;
    return island.peak * Math.max(0, cone) * crater;
  }
  return island.peak * bump;
}

export function buildWorld(seed) {
  const rng = makeRng(seed);
  const clouds = [];
  for (let i = 0; i < 16; i++) {
    clouds.push({
      x: range(rng, -200, WORLD_LENGTH + 200),
      y: range(rng, 250, 430),
      w: range(rng, 120, 320),
      h: range(rng, 22, 48),
      speed: range(rng, 1.5, 4),
    });
  }
  const birds = [];
  for (let i = 0; i < 5; i++) {
    birds.push({
      x: range(rng, 400, WORLD_LENGTH - 400),
      y: range(rng, 120, 240),
      speed: range(rng, 6, 12),
      phase: range(rng, 0, Math.PI * 2),
    });
  }
  const palms = [];
  for (const island of ISLANDS) {
    for (let i = 0; i < island.palms; i++) {
      palms.push({
        x: island.x0 + range(rng, 40, island.x1 - island.x0 - 40),
        lean: range(rng, -0.35, 0.35),
        size: range(rng, 0.8, 1.3),
      });
    }
  }
  const rings = RING_XS.map((x, i) => ({ x, y: RING_ALTS[i], r: RING_RADIUS, index: i }));
  const storms = STORMS.map((s) => ({ ...s, seedPhase: range(rng, 0, Math.PI * 2) }));
  return {
    seed,
    length: WORLD_LENGTH,
    islands: ISLANDS,
    rings,
    storms,
    clouds,
    birds,
    palms,
    groundHeight(x) {
      let h = 0;
      for (const island of ISLANDS) h = Math.max(h, islandHeight(island, x));
      return h;
    },
    runwayAt(x) {
      for (const island of ISLANDS) {
        if (!island.runway) continue;
        if (x >= island.runway.x0 && x <= island.runway.x1) {
          return { island, ...island.runway, alt: island.peak * 0.55 };
        }
      }
      return null;
    },
  };
}
