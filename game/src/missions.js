// Langit Nusa — missions: three sorties with different goals.
// One job: what counts as progress, what scores, and when a sortie ends.

export const MISSIONS = [
  {
    id: 'rings',
    name: 'Cincin Langit',
    desc: 'Terbang melewati 8 cincin, lalu mendarat di landasan mana pun.',
    fuel: 150,
  },
  {
    id: 'hop',
    name: 'Lompat Pulau',
    desc: 'Mendarat lembut di Pulau Kelapa, Pulau Mercusuar, lalu Pulau Cendrawasih.',
    fuel: 120,
  },
  {
    id: 'storm',
    name: 'Kargo Badai',
    desc: 'Antar kargo ke Pulau Cendrawasih menembus 3 sel badai. Bahan bakar terbatas.',
    fuel: 120,
  },
];

// The island runways the hop mission visits, in order (skipping the home runway).
export const HOP_TARGETS = ['Pulau Kelapa', 'Pulau Mercusuar', 'Pulau Cendrawasih'];

export function makeMissionState(missionId, world) {
  const def = MISSIONS.find((m) => m.id === missionId) || MISSIONS[0];
  return {
    id: missionId,
    name: def.name,
    ringsPassed: 0,
    nextRing: 0,
    landings: [],
    done: false,
    failed: null,
    score: 0,
    message: '',
    messageT: 0,
  };
}

function say(state, text, seconds = 2.5) {
  state.message = text;
  state.messageT = seconds;
}

// Called every frame while flying; returns events the main loop turns into sound.
export function updateMission(state, plane, world, dt, elapsed) {
  const events = [];
  if (state.done || state.failed) return events;
  state.messageT = Math.max(0, state.messageT - dt);

  if (state.id === 'rings') {
    const ring = world.rings[state.nextRing];
    if (ring) {
      const dx = plane.x - ring.x;
      const dy = plane.y - ring.y;
      if (Math.hypot(dx, dy) < ring.r + 6 && !plane.onGround) {
        state.ringsPassed += 1;
        state.nextRing += 1;
        state.score += 100;
        say(state, `Cincin ${state.ringsPassed}/8! +100`);
        events.push('ring');
      }
    }
    if (state.ringsPassed >= world.rings.length && !state.done) {
      // All rings are in — the objective text switches to landing.
    }
  }
  return events;
}

// Called once when the plane's wheels touch a runway gently.
export function onLanding(state, plane, world, elapsed) {
  const events = [];
  if (state.done || state.failed) return events;
  const runway = world.runwayAt(plane.x);
  if (!runway) return events;
  const quality = Math.max(0, Math.round(150 + (plane.vyAtTouch ?? -2) * 20));
  if (state.id === 'rings') {
    if (state.ringsPassed >= world.rings.length) {
      state.score += 150;
      state.done = true;
      events.push('complete');
    } else {
      say(state, `Mendarat di ${runway.island.name} — lepas landas dan lanjutkan cincin.`);
    }
    return events;
  }
  if (state.id === 'hop') {
    const target = HOP_TARGETS[state.landings.length];
    if (runway.island.name === target) {
      state.landings.push(runway.island.name);
      state.score += quality;
      plane.fuel = 100;
      say(state, `Mendarat di ${target}! +${quality} — bahan bakar penuh.`);
      events.push('land');
      if (state.landings.length >= HOP_TARGETS.length) {
        state.done = true;
        events.push('complete');
      }
    } else {
      say(state, `Ini ${runway.island.name} — tujuan berikutnya: ${target}.`);
    }
    return events;
  }
  if (state.id === 'storm') {
    if (runway.island.name === 'Pulau Cendrawasih') {
      if (plane.damage < 60) {
        state.score += 500 + Math.round(plane.fuel * 3);
        state.done = true;
        events.push('complete');
      } else {
        state.failed = 'Kargo rusak parah saat pendaratan — muatan tidak selamat.';
        events.push('fail');
      }
    } else {
      say(state, `Kargo harus ke Pulau Cendrawasih, bukan ${runway.island.name}.`);
    }
    return events;
  }
  return events;
}

export function objectiveText(state, world) {
  if (state.id === 'rings') {
    if (state.ringsPassed >= world.rings.length) return 'Semua cincin dilewati — mendarat!';
    return `Lewati cincin ${state.ringsPassed + 1}/8`;
  }
  if (state.id === 'hop') {
    if (state.landings.length >= HOP_TARGETS.length) return 'Semua pulau dikunjungi!';
    return `Mendarat di ${HOP_TARGETS[state.landings.length]} (${state.landings.length}/3)`;
  }
  return 'Antar kargo ke Pulau Cendrawasih';
}
