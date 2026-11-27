// Langit Nusa — the aeroplane: state and flight model.
// One job: how the Cendrawasih-1 flies — throttle, pitch, stall, turns, fuel, damage,
// take-offs and landings. No drawing here, only numbers.

import { PHYSICS } from './config.js';

export function makePlane(world, options = {}) {
  const start = world.runwayAt(120) || { alt: 10 };
  return {
    x: 120,
    y: start.alt,
    speed: 0,
    throttle: 0,
    pitchDeg: 0,
    dir: 1, // 1 flies east, -1 flies west
    turnT: 0, // 0 = not turning, otherwise 0..1 through the turn
    turnFrom: 1,
    fuel: options.fuel ?? 100,
    damage: 0,
    onGround: true,
    flaps: false,
    crashed: null, // null while flying, otherwise the reason text
    landed: false,
    inStorm: false,
    headingDeg: 90,
    vy: 0,
  };
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function updatePlane(plane, world, input, dt, time) {
  if (plane.crashed) return;

  // Throttle and pitch answer the keys.
  if (input.throttleUp) plane.throttle = clamp(plane.throttle + 0.6 * dt, 0, 1);
  if (input.throttleDown) plane.throttle = clamp(plane.throttle - 0.6 * dt, 0, 1);
  const pitchTarget = input.pitchUp
    ? PHYSICS.maxPitchDeg
    : input.pitchDown
      ? -PHYSICS.maxPitchDeg
      : 0;
  const pitchStep = PHYSICS.pitchRateDeg * dt;
  plane.pitchDeg += clamp(pitchTarget - plane.pitchDeg, -pitchStep, pitchStep);
  plane.flaps = input.flaps;

  // A turn takes just over a second; halfway through, the nose swings around.
  if (input.turnPressed && plane.turnT === 0 && !plane.onGround) {
    plane.turnT = 0.0001;
    plane.turnFrom = plane.dir;
  }
  if (plane.turnT > 0) {
    plane.turnT += dt / PHYSICS.turnSeconds;
    if (plane.turnT >= 0.5 && plane.dir === plane.turnFrom) plane.dir = -plane.turnFrom;
    if (plane.turnT >= 1) plane.turnT = 0;
  }
  const turning = plane.turnT > 0;
  const turnMix = turning ? (plane.turnFrom === 1 ? plane.turnT : 1 - plane.turnT) : plane.dir === 1 ? 0 : 1;
  plane.headingDeg = Math.round(90 + 180 * turnMix);

  // Speed chases the throttle; flaps and turns bleed it.
  let target = PHYSICS.minSpeed + plane.throttle * (PHYSICS.maxSpeed - PHYSICS.minSpeed);
  if (plane.flaps) target *= 1 - PHYSICS.flapDrag;
  if (turning) target *= 0.55;
  plane.speed += (target - plane.speed) * Math.min(1, PHYSICS.speedLag * dt);

  // Fuel burns with the throttle; empty tanks mean gliding.
  const burn = (PHYSICS.fuelBurnIdle + plane.throttle * PHYSICS.fuelBurnFull) * dt;
  plane.fuel = Math.max(0, plane.fuel - burn);
  if (plane.fuel <= 0) plane.throttle = 0;

  // Storm cells shake the plane and wear it down (the jolt itself lands in the
  // flight step below, so it is never overwritten by the lift calculation).
  plane.inStorm = false;
  for (const storm of world.storms) {
    const cx = storm.x + Math.sin(time * 0.05 + storm.seedPhase) * storm.drift * 8;
    if (Math.abs(plane.x - cx) < storm.r && plane.y < 320 && !plane.onGround) {
      plane.inStorm = true;
      plane.damage += PHYSICS.stormDamagePerSec * dt;
    }
  }
  if (plane.damage >= 100) {
    plane.damage = 100;
    plane.crashed = 'Pesawat hancur di dalam badai.';
    return;
  }

  const pitchRad = (plane.pitchDeg * Math.PI) / 180;
  const groundAlt = groundUnder(plane, world);

  if (plane.onGround) {
    // Rolling: follow the ground (or the water) under the wheels.
    plane.vy = 0;
    plane.x += plane.speed * plane.dir * dt;
    const here = groundUnder(plane, world);
    plane.y = here;
    const runwayHere = world.runwayAt(plane.x);
    if (!runwayHere && world.groundHeight(plane.x) <= 0.5) {
      // Taxiing on water: drag bites hard, but this is a seaplane — it can
      // still lift off the water once it is fast enough.
      plane.speed *= Math.max(0, 1 - 0.7 * dt);
    }
    if (plane.speed > 32 && plane.pitchDeg > 8) {
      plane.onGround = false;
      plane.landed = false;
      plane.y = here + 1;
    }
    if (plane.x < 0) { plane.x = 0; plane.speed = 0; }
    if (plane.x > world.length) { plane.x = world.length; plane.speed = 0; }
    return;
  }

  // In the air: lift from speed and pitch, sink when slow, shake in a storm.
  let vy = Math.sin(pitchRad) * plane.speed;
  const sink = Math.max(0, PHYSICS.stallSpeed - plane.speed) * PHYSICS.sinkRate;
  vy -= plane.flaps ? sink * (1 - PHYSICS.flapSinkCut) : sink;
  if (plane.inStorm) vy += Math.sin(time * 9 + plane.x * 0.02) * 10;
  // Soft ceiling: the air thins out above 400 m and the climb dies away.
  if (plane.y > 400) vy -= (plane.y - 400) * 0.5;
  plane.vy = vy;
  plane.x += Math.cos(pitchRad) * plane.speed * plane.dir * dt;
  plane.y += vy * dt;

  if (plane.x < 0) { plane.x = 0; plane.dir = 1; plane.turnT = 0; }
  if (plane.x > world.length) { plane.x = world.length; plane.dir = -1; plane.turnT = 0; }

  // Touchdown: what the plane meets decides what happens.
  if (plane.y <= groundAlt + 0.5) {
    const runway = world.runwayAt(plane.x);
    const groundH = world.groundHeight(plane.x);
    if (!runway && groundH <= 0.5) {
      plane.crashed = 'Mendarat di laut — pesawat tenggelam.';
      return;
    }
    if (plane.vy < PHYSICS.crashSink || (runway && plane.speed > 78)) {
      plane.crashed = runway ? 'Benturan terlalu keras saat mendarat.' : 'Menabrak daratan.';
      return;
    }
    if (plane.vy < PHYSICS.hardSink) {
      plane.damage += (-plane.vy - 4.5) * 8;
      plane.y = groundAlt + 2;
      plane.vy = 2.5;
      plane.landed = false;
      if (plane.damage >= 100) {
        plane.damage = 100;
        plane.crashed = 'Pesawat rusak berat setelah pendaratan keras.';
      }
      return;
    }
    if (!runway) {
      plane.damage += 25;
      plane.y = groundAlt + 2;
      plane.vy = 2;
      if (plane.damage >= 100) {
        plane.damage = 100;
        plane.crashed = 'Mendarat kasar di luar landasan.';
      }
      return;
    }
    plane.onGround = true;
    plane.landed = true;
    plane.vyAtTouch = plane.vy;
    plane.y = groundAlt;
    plane.vy = 0;
    plane.pitchDeg = 0;
  }
}

function groundUnder(plane, world) {
  const runway = world.runwayAt(plane.x);
  if (runway) return runway.alt;
  return world.groundHeight(plane.x);
}
