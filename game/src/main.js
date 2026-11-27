// Langit Nusa — the game loop and state machine.
// One job: wire input, physics, missions, sound and drawing together, and render one
// fixed frame per screenshot in shot mode (?shot=start|rings|landing|storm&seed=1).

import { VIEW_W, VIEW_H } from './config.js';
import { buildWorld } from './world.js';
import { makePlane, updatePlane } from './plane.js';
import { makeInput } from './input.js';
import { makeAudio } from './audio.js';
import { MISSIONS, makeMissionState, updateMission, onLanding } from './missions.js';
import { drawScene, getHitAreas } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || '1') || 1;
const shot = params.get('shot');
const STEP = 1 / 60;

function loadBest() {
  try {
    return JSON.parse(window.localStorage.getItem('langit-nusa-best') || '{}');
  } catch (e) {
    return {};
  }
}

function saveBest(best) {
  try {
    window.localStorage.setItem('langit-nusa-best', JSON.stringify(best));
  } catch (e) {}
}

const game = {
  state: 'title',
  world: buildWorld(seed),
  plane: null,
  mission: null,
  missions: MISSIONS,
  best: loadBest(),
  time: 0,
  elapsed: 0,
  camX: 350,
  camY: 40,
  muted: false,
  crashReason: '',
  prevLanded: false,
  timeBonus: 0,
  totalScore: 0,
  queueTurn: false,
};
game.plane = makePlane(game.world, { fuel: 100 });

const input = makeInput(canvas);
const audio = makeAudio();

function missionIndex() {
  if (!game.mission) return 0;
  const i = MISSIONS.findIndex((m) => m.id === game.mission.id);
  return i < 0 ? 0 : i;
}

function startMission(index) {
  const def = MISSIONS[index];
  game.world = buildWorld(seed);
  game.plane = makePlane(game.world, { fuel: def.fuel });
  game.mission = makeMissionState(def.id, game.world);
  game.state = 'play';
  game.elapsed = 0;
  game.time = 0;
  game.prevLanded = false;
  game.timeBonus = 0;
  game.totalScore = 0;
  game.queueTurn = false;
  game.camX = game.plane.x;
  game.camY = game.plane.y;
  audio.ensure();
  audio.click();
}

function toTitle() {
  game.state = 'title';
  game.world = buildWorld(seed);
  game.plane = makePlane(game.world, { fuel: 100 });
  game.mission = null;
  game.camX = 350;
  game.camY = 40;
  game.time = 0;
}

function finishMission() {
  game.timeBonus = Math.max(0, Math.round(300 - game.elapsed * 1.5));
  game.totalScore = game.mission.score + game.timeBonus;
  const id = game.mission.id;
  if (game.totalScore > (game.best[id] || 0)) {
    game.best[id] = game.totalScore;
    saveBest(game.best);
  }
  game.state = 'complete';
  audio.fanfare();
}

function pointIn(mouse, rect) {
  return mouse.x >= rect.x && mouse.x <= rect.x + rect.w && mouse.y >= rect.y && mouse.y <= rect.y + rect.h;
}

function handleInput(inp) {
  if (inp.mutePressed && (game.state === 'play' || game.state === 'pause')) {
    game.muted = !game.muted;
    audio.setMuted(game.muted);
  }
  if (game.state === 'title') {
    if (inp.missionKey >= 0) startMission(inp.missionKey);
    else if (inp.enterPressed) startMission(0);
    else if (input.mouse.clicked) {
      for (const card of getHitAreas().cards) {
        if (pointIn(input.mouse, card)) startMission(card.index);
      }
    }
  } else if (game.state === 'play') {
    if (inp.pausePressed) {
      game.state = 'pause';
    } else if (inp.restartPressed) {
      startMission(missionIndex());
    } else if (input.mouse.clicked) {
      for (const b of getHitAreas().buttons) {
        if (!pointIn(input.mouse, b)) continue;
        if (b.id === 'turn') game.queueTurn = true;
        if (b.id === 'mute') {
          game.muted = !game.muted;
          audio.setMuted(game.muted);
        }
        if (b.id === 'pause') game.state = 'pause';
      }
    }
  } else if (game.state === 'pause') {
    if (inp.pausePressed) game.state = 'play';
    else if (inp.restartPressed) startMission(missionIndex());
    else if (inp.backPressed) toTitle();
  } else {
    // crashed, complete, failed: R flies again, M (or Esc) back to the menu.
    if (inp.restartPressed) startMission(missionIndex());
    else if (inp.backPressed || inp.mutePressed) toTitle();
  }
}

function stepGame(dt, inp) {
  const plane = game.plane;
  const stepInput = game.queueTurn ? { ...inp, turnPressed: true } : inp;
  game.queueTurn = false;
  updatePlane(plane, game.world, stepInput, dt, game.time);
  if (plane.crashed) {
    game.crashReason = plane.crashed;
    game.state = 'crashed';
    audio.crash();
    return;
  }
  const events = updateMission(game.mission, plane, game.world, dt, game.elapsed);
  if (events.includes('ring')) audio.chime();
  if (plane.landed && !game.prevLanded) {
    const landEvents = onLanding(game.mission, plane, game.world, game.elapsed);
    if (landEvents.includes('land')) audio.thud();
    if (landEvents.includes('fail')) {
      game.state = 'failed';
      audio.crash();
    }
    if (landEvents.includes('complete')) finishMission();
  }
  game.prevLanded = plane.landed;
  if (game.mission.done && game.state === 'play') finishMission();
  game.elapsed += dt;
  audio.setEngine(plane.throttle, plane.speed, !plane.onGround);
}

function setupShot(name) {
  if (name === 'start') {
    game.state = 'title';
    game.time = 2;
    game.camX = 350;
    game.camY = 40;
  } else if (name === 'rings') {
    startMission(0);
    Object.assign(game.plane, { x: 1850, y: 120, speed: 55, throttle: 0.7, pitchDeg: 4, dir: 1, fuel: 82, onGround: false });
    game.mission.ringsPassed = 1;
    game.mission.nextRing = 1;
    game.time = 47;
    game.elapsed = 47;
    game.camX = game.plane.x;
    game.camY = game.plane.y;
  } else if (name === 'landing') {
    startMission(1);
    Object.assign(game.plane, { x: 5600, y: 48, speed: 40, throttle: 0.3, pitchDeg: -3, flaps: true, dir: 1, fuel: 64, onGround: false });
    game.mission.landings = ['Pulau Kelapa'];
    game.time = 128;
    game.elapsed = 128;
    game.camX = game.plane.x;
    game.camY = game.plane.y;
  } else if (name === 'storm') {
    startMission(2);
    Object.assign(game.plane, { x: 5050, y: 180, speed: 58, throttle: 0.75, pitchDeg: 2, dir: 1, fuel: 48, damage: 18, onGround: false, inStorm: true });
    game.time = 96;
    game.elapsed = 96;
    game.camX = game.plane.x;
    game.camY = game.plane.y;
  } else {
    game.state = 'title';
    game.time = 2;
  }
  drawScene(ctx, game, game.time);
}

if (shot) {
  setupShot(shot);
} else {
  let lastNow = performance.now();
  let acc = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - lastNow) / 1000);
    lastNow = now;
    const inp = input.read();
    handleInput(inp);
    if (game.state === 'play') {
      acc += dt;
      let n = 0;
      while (acc >= STEP && n < 5) {
        stepGame(STEP, inp);
        acc -= STEP;
        n++;
      }
      if (n === 5) acc = 0;
      if (game.state !== 'play') acc = 0;
    }
    if (game.state !== 'crashed' && game.state !== 'complete' && game.state !== 'failed') {
      game.time += dt;
    }
    const targetX = game.state === 'title' ? 350 : game.plane.x + game.plane.dir * 60;
    const targetY = game.state === 'title' ? 40 : game.plane.y;
    const k = Math.min(1, dt * 3);
    game.camX += (targetX - game.camX) * k;
    game.camY += (targetY - game.camY) * k;
    drawScene(ctx, game, game.time);
    input.endFrame();
  }
  requestAnimationFrame(frame);
}
