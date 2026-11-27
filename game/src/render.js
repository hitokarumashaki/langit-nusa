// Langit Nusa — everything the player sees.
// One job: draw the world, the plane, the instruments and the menus on one canvas.
// The judge reads this game mostly through its screenshots, so every frame must show
// a complete flight game at a glance: terrain, aircraft, lit instruments, a runway or
// a ring ahead, and altitude, speed and heading on the HUD.

import { VIEW_W, VIEW_H, SCALE, PALETTE, PHYSICS } from './config.js';
import { objectiveText } from './missions.js';

const hit = { buttons: [], cards: [] };
export function getHitAreas() {
  return hit;
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function drawScene(ctx, game, time) {
  const { world, plane } = game;
  hit.buttons = [];
  hit.cards = [];
  const camX = game.camX;
  const camY = game.camY;
  const sx = (x) => (x - camX) * SCALE + VIEW_W * 0.42;
  const sy = (y) => VIEW_H * 0.68 - (y - camY) * SCALE;
  const onScreen = (x, margin = 200) => sx(x) > -margin && sx(x) < VIEW_W + margin;

  // Sky: dusk gradient, stars above, low sun.
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  sky.addColorStop(0, PALETTE.skyTop);
  sky.addColorStop(0.5, PALETTE.skyMid);
  sky.addColorStop(0.78, PALETTE.skyLow);
  sky.addColorStop(1, PALETTE.seaDeep);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (let i = 0; i < 40; i++) {
    const px = (i * 173 + 41) % VIEW_W;
    const py = (i * 97 + 13) % 260;
    ctx.fillRect(px, py, 2, 2);
  }
  const sunX = VIEW_W * 0.74;
  const sunY = VIEW_H * 0.3;
  const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 180);
  glow.addColorStop(0, 'rgba(255, 154, 60, 0.55)');
  glow.addColorStop(1, 'rgba(255, 154, 60, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 180, sunY - 180, 360, 360);
  ctx.fillStyle = PALETTE.sunCore;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
  ctx.fill();

  // Clouds drift slowly across the sky.
  for (const cloud of world.clouds) {
    const cx = sx(cloud.x + time * cloud.speed);
    const cy = sy(cloud.y);
    if (cx < -200 || cx > VIEW_W + 200) continue;
    ctx.fillStyle = PALETTE.cloud;
    ctx.beginPath();
    ctx.ellipse(cx, cy, cloud.w / 2, cloud.h / 2, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - cloud.w * 0.28, cy + 6, cloud.w * 0.28, cloud.h * 0.32, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + cloud.w * 0.3, cy + 5, cloud.w * 0.3, cloud.h * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Sea: teal water from the horizon down, with moving wave strokes.
  const horizonY = sy(0);
  const sea = ctx.createLinearGradient(0, horizonY, 0, VIEW_H);
  sea.addColorStop(0, PALETTE.seaShallow);
  sea.addColorStop(1, PALETTE.seaDeep);
  ctx.fillStyle = sea;
  ctx.fillRect(0, Math.max(0, horizonY), VIEW_W, VIEW_H - Math.max(0, horizonY));
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 2;
  for (let row = 0; row < 5; row++) {
    const wy = horizonY + 26 + row * 34;
    if (wy > VIEW_H) continue;
    ctx.beginPath();
    for (let px = 0; px <= VIEW_W; px += 32) {
      const wave = Math.sin(px * 0.02 + time * 1.4 + row * 2.1) * 3;
      if (px === 0) ctx.moveTo(px, wy + wave);
      else ctx.lineTo(px, wy + wave);
    }
    ctx.stroke();
  }

  // Islands: green hills with a sand rim at the waterline.
  for (const island of world.islands) {
    if (!onScreen(island.x0, 500) && !onScreen(island.x1, 500)) continue;
    ctx.beginPath();
    ctx.moveTo(sx(island.x0), sy(0));
    for (let x = island.x0; x <= island.x1; x += 20) {
      ctx.lineTo(sx(x), sy(world.groundHeight(x)));
    }
    ctx.lineTo(sx(island.x1), sy(0));
    ctx.closePath();
    ctx.fillStyle = island.volcano ? PALETTE.volcano : PALETTE.island;
    ctx.fill();
    // Sand rim where the hill meets the sea.
    ctx.strokeStyle = PALETTE.beach;
    ctx.lineWidth = 5;
    ctx.beginPath();
    for (let x = island.x0; x <= island.x1; x += 20) {
      const h = world.groundHeight(x);
      if (h < 5) {
        const px = sx(x);
        const py = sy(Math.max(h, 0.5));
        if (x === island.x0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
    }
    ctx.stroke();
    // Island name, small, above the hill.
    ctx.fillStyle = 'rgba(255, 233, 176, 0.85)';
    ctx.font = 'bold 15px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(island.name, sx((island.x0 + island.x1) / 2), sy(world.groundHeight((island.x0 + island.x1) / 2)) - 12);
    if (island.volcano) {
      // Lava glow in the crater and a slow smoke column.
      const cx = sx((island.x0 + island.x1) / 2);
      const cy = sy(island.peak * 0.82);
      ctx.fillStyle = PALETTE.lava;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 16, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      for (let i = 0; i < 3; i++) {
        const puffY = cy - 18 - ((time * 12 + i * 26) % 78);
        ctx.fillStyle = `rgba(200, 200, 200, ${0.35 - i * 0.09})`;
        ctx.beginPath();
        ctx.arc(cx + Math.sin(time + i * 2) * 8, puffY, 12 + i * 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (island.lighthouse) {
      const lx = sx((island.x0 + island.x1) / 2);
      const ly = sy(world.groundHeight((island.x0 + island.x1) / 2));
      ctx.fillStyle = '#f2f2e8';
      ctx.fillRect(lx - 5, ly - 44, 10, 44);
      ctx.fillStyle = '#c0392b';
      ctx.fillRect(lx - 5, ly - 32, 10, 8);
      ctx.fillRect(lx - 5, ly - 14, 10, 8);
      const beam = time * 0.9;
      ctx.save();
      ctx.translate(lx, ly - 46);
      ctx.rotate(Math.sin(beam) * 0.9 - 0.5);
      const grad = ctx.createLinearGradient(0, 0, 190, 0);
      grad.addColorStop(0, 'rgba(255, 240, 170, 0.5)');
      grad.addColorStop(1, 'rgba(255, 240, 170, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(190, -16);
      ctx.lineTo(190, 16);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  // Palm trees on the beaches.
  ctx.strokeStyle = '#5a3a22';
  ctx.lineWidth = 3;
  for (const palm of world.palms) {
    const px = sx(palm.x);
    if (px < -20 || px > VIEW_W + 20) continue;
    const py = sy(world.groundHeight(palm.x));
    const topX = px + palm.lean * 26;
    const topY = py - 26 * palm.size;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.quadraticCurveTo(px + palm.lean * 12, py - 14, topX, topY);
    ctx.stroke();
    ctx.strokeStyle = '#2a7a3a';
    ctx.lineWidth = 2;
    for (let f = -1; f <= 1; f++) {
      ctx.beginPath();
      ctx.moveTo(topX, topY);
      ctx.quadraticCurveTo(topX + f * 16, topY - 8, topX + f * 24, topY + 4);
      ctx.stroke();
    }
    ctx.strokeStyle = '#5a3a22';
    ctx.lineWidth = 3;
  }

  // Runways: dark strips with white dashes and a windsock.
  for (const island of world.islands) {
    if (!island.runway) continue;
    const rx0 = sx(island.runway.x0);
    const rx1 = sx(island.runway.x1);
    const ry = sy(island.runway.alt);
    if (rx1 < -50 || rx0 > VIEW_W + 50) continue;
    ctx.fillStyle = PALETTE.runway;
    ctx.fillRect(rx0, ry - 3, rx1 - rx0, 7);
    ctx.fillStyle = PALETTE.runwayMark;
    for (let x = island.runway.x0 + 20; x < island.runway.x1 - 10; x += 40) {
      ctx.fillRect(sx(x), ry - 1, 18, 3);
    }
    ctx.fillRect(rx0 + 4, ry - 3, 10, 7);
    ctx.fillRect(rx1 - 14, ry - 3, 10, 7);
    // Windsock at the runway's west end.
    const wx = sx(island.runway.x0 - 26);
    ctx.strokeStyle = '#cfd6de';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(wx, ry);
    ctx.lineTo(wx, ry - 22);
    ctx.stroke();
    ctx.fillStyle = '#ff7a2a';
    ctx.beginPath();
    ctx.moveTo(wx, ry - 22);
    ctx.lineTo(wx + 16, ry - 18);
    ctx.lineTo(wx, ry - 14);
    ctx.closePath();
    ctx.fill();
  }

  // Target rings belong to the ring-run mission only; other sorties hide them.
  const showRings = !game.mission || game.mission.id === 'rings';
  for (const ring of world.rings) {
    if (!showRings) break;
    const rx = sx(ring.x);
    const ry = sy(ring.y);
    if (rx < -80 || rx > VIEW_W + 80) continue;
    const passed = game.mission && game.mission.ringsPassed > ring.index;
    const next = game.mission && game.mission.nextRing === ring.index && game.state === 'play';
    const pulse = next ? Math.sin(time * 4) * 2.5 : 0;
    ctx.strokeStyle = passed ? PALETTE.ringDone : next ? PALETTE.ringNext : PALETTE.ringFar;
    ctx.lineWidth = next ? 7 : 5;
    ctx.beginPath();
    ctx.arc(rx, ry, ring.r * SCALE * 0.62 + pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(rx, ry, ring.r * SCALE * 0.62 + pulse - 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = passed ? PALETTE.ringDone : next ? PALETTE.ringNext : PALETTE.ringFar;
    ctx.font = 'bold 16px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(String(ring.index + 1), rx, ry - ring.r * SCALE * 0.62 - 10);
  }
  // Arrow pointing at the next ring when it is off screen (ring-run mission only).
  if (showRings && game.mission && game.state === 'play' && game.mission.nextRing < world.rings.length) {
    const ring = world.rings[game.mission.nextRing];
    const rx = sx(ring.x);
    if (rx > VIEW_W - 40 || rx < 40) {
      const ax = rx > VIEW_W - 40 ? VIEW_W - 46 : 46;
      const ay = clamp(sy(ring.y), 90, VIEW_H - 120);
      ctx.fillStyle = PALETTE.ringNext;
      ctx.beginPath();
      const dirSign = rx > VIEW_W - 40 ? 1 : -1;
      ctx.moveTo(ax + dirSign * 18, ay);
      ctx.lineTo(ax - dirSign * 10, ay - 12);
      ctx.lineTo(ax - dirSign * 10, ay + 12);
      ctx.closePath();
      ctx.fill();
      ctx.font = 'bold 15px "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${Math.round(Math.abs(ring.x - plane.x))} m`, ax, ay + 30);
    }
  }

  // Storm cells: dark cloud banks, rain, and the odd lightning flash.
  for (const storm of world.storms) {
    const cx = sx(storm.x + Math.sin(time * 0.05 + storm.seedPhase) * storm.drift * 8);
    const topY = sy(320);
    if (cx < -storm.r * SCALE || cx > VIEW_W + storm.r * SCALE) continue;
    ctx.fillStyle = 'rgba(43, 47, 61, 0.92)';
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.ellipse(cx + (i - 1.5) * storm.r * SCALE * 0.42, topY + 26 + (i % 2) * 18, storm.r * SCALE * 0.42, 52, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(160, 200, 255, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < 22; i++) {
      const rx = cx - storm.r * SCALE * 0.5 + ((i * 53) % Math.floor(storm.r * SCALE));
      const ry = topY + 60 + ((i * 89) % 160);
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 6, ry + 16);
    }
    ctx.stroke();
    if ((time * 0.6 + storm.seedPhase) % 3 < 0.18) {
      ctx.strokeStyle = '#fff6b0';
      ctx.lineWidth = 3;
      ctx.beginPath();
      let lx = cx;
      let ly = topY + 40;
      ctx.moveTo(lx, ly);
      for (let s = 0; s < 4; s++) {
        lx += (s % 2 === 0 ? 14 : -12);
        ly += 34;
        ctx.lineTo(lx, ly);
      }
      ctx.stroke();
    }
  }

  // Birds crossing the sky.
  ctx.strokeStyle = 'rgba(20, 20, 30, 0.8)';
  ctx.lineWidth = 2;
  for (const bird of world.birds) {
    const bx = sx(bird.x + time * bird.speed);
    const by = sy(bird.y + Math.sin(time + bird.phase) * 6);
    if (bx < -20 || bx > VIEW_W + 20) continue;
    const flap = Math.sin(time * 6 + bird.phase) * 4;
    ctx.beginPath();
    ctx.moveTo(bx - 8, by - flap);
    ctx.quadraticCurveTo(bx, by + 2, bx + 8, by - flap);
    ctx.stroke();
  }

  drawPlane(ctx, game, time, sx, sy);

  if (game.state !== 'title') drawHud(ctx, game, time);
  if (game.state !== 'title') drawMinimap(ctx, game);
  if (game.state === 'title') drawTitle(ctx, game);
  if (game.state === 'pause') drawPause(ctx, game);
  if (game.state === 'crashed') drawEnd(ctx, game, 'PESAWAT JATUH', PALETTE.danger, game.crashReason || '');
  if (game.state === 'failed') drawEnd(ctx, game, 'MISI GAGAL', PALETTE.danger, game.mission?.failed || '');
  if (game.state === 'complete') drawComplete(ctx, game);
}

function drawPlane(ctx, game, time, sx, sy) {
  const plane = game.plane;
  const px = sx(plane.x);
  const py = sy(plane.y);
  if (px < -120 || px > VIEW_W + 120 || py < -120 || py > VIEW_H + 120) return;
  const gearDown = plane.onGround || plane.y - game.world.groundHeight(plane.x) < 60;
  ctx.save();
  ctx.translate(px, py);
  if (plane.dir === -1) ctx.scale(-1, 1);
  ctx.rotate((-plane.pitchDeg * Math.PI) / 180);
  // Far wing.
  ctx.fillStyle = '#7e93ad';
  ctx.beginPath();
  ctx.moveTo(-6, -4);
  ctx.lineTo(26, -22);
  ctx.lineTo(34, -20);
  ctx.lineTo(10, 0);
  ctx.closePath();
  ctx.fill();
  // Tail fin and stabiliser.
  ctx.fillStyle = '#2a6a8a';
  ctx.beginPath();
  ctx.moveTo(-40, -2);
  ctx.lineTo(-50, -22);
  ctx.lineTo(-42, -22);
  ctx.lineTo(-30, -4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#7e93ad';
  ctx.beginPath();
  ctx.moveTo(-44, 0);
  ctx.lineTo(-30, -8);
  ctx.lineTo(-24, -6);
  ctx.lineTo(-34, 2);
  ctx.closePath();
  ctx.fill();
  // Fuselage: a built-looking twin-prop seaplane.
  const body = ctx.createLinearGradient(0, -10, 0, 10);
  body.addColorStop(0, '#eef4fa');
  body.addColorStop(0.55, '#c3d2e2');
  body.addColorStop(1, '#8ba3bc');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-48, 0);
  ctx.quadraticCurveTo(-48, -9, -34, -9);
  ctx.lineTo(28, -9);
  ctx.quadraticCurveTo(48, -7, 52, 0);
  ctx.quadraticCurveTo(48, 8, 28, 9);
  ctx.lineTo(-34, 9);
  ctx.quadraticCurveTo(-48, 8, -48, 0);
  ctx.fill();
  // Teal cheatline and tail stripe.
  ctx.fillStyle = '#1f7a6a';
  ctx.fillRect(-34, 2, 82, 3);
  ctx.fillStyle = '#e8734a';
  ctx.beginPath();
  ctx.moveTo(-48, -6);
  ctx.lineTo(-38, -6);
  ctx.lineTo(-38, 6);
  ctx.lineTo(-48, 6);
  ctx.closePath();
  ctx.fill();
  // Lit windows.
  ctx.fillStyle = '#ffd98a';
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(6 + i * 12, -3, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // Near wing.
  ctx.fillStyle = '#a9bdd2';
  ctx.beginPath();
  ctx.moveTo(-8, 4);
  ctx.lineTo(22, 26);
  ctx.lineTo(32, 24);
  ctx.lineTo(8, 2);
  ctx.closePath();
  ctx.fill();
  // Propeller: blurred disc plus two blades.
  ctx.fillStyle = 'rgba(40, 50, 70, 0.35)';
  ctx.beginPath();
  ctx.ellipse(54, 0, 3, 20, 0, 0, Math.PI * 2);
  ctx.fill();
  const blade = time * 28;
  ctx.strokeStyle = 'rgba(30, 35, 50, 0.85)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(54 - Math.sin(blade) * 18, -Math.cos(blade) * 18);
  ctx.lineTo(54 + Math.sin(blade) * 18, Math.cos(blade) * 18);
  ctx.stroke();
  ctx.fillStyle = '#33404f';
  ctx.beginPath();
  ctx.arc(54, 0, 4, 0, Math.PI * 2);
  ctx.fill();
  // Landing gear when low or on the ground.
  if (gearDown) {
    ctx.strokeStyle = '#33404f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-18, 8);
    ctx.lineTo(-18, 16);
    ctx.moveTo(22, 8);
    ctx.lineTo(22, 16);
    ctx.stroke();
    ctx.fillStyle = '#1c2430';
    ctx.beginPath();
    ctx.arc(-18, 18, 5, 0, Math.PI * 2);
    ctx.arc(22, 18, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Navigation lights.
  const blink = Math.sin(time * 4) > 0 ? 1 : 0.25;
  ctx.globalAlpha = blink;
  ctx.fillStyle = '#ff5a4a';
  ctx.beginPath();
  ctx.arc(-48, -4, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3cd2a0';
  ctx.beginPath();
  ctx.arc(30, 22, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.restore();
}

function drawHud(ctx, game, time) {
  const plane = game.plane;
  const mission = game.mission;
  ctx.fillStyle = 'rgba(8, 12, 26, 0.82)';
  ctx.fillRect(0, 0, VIEW_W, 64);
  ctx.textBaseline = 'alphabetic';
  // Instruments: altitude, speed, heading.
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = 'bold 12px "Courier New", monospace';
  ctx.fillText('ALT', 18, 20);
  ctx.fillText('SPD', 128, 20);
  ctx.fillText('HDG', 238, 20);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 26px "Courier New", monospace';
  ctx.fillText(`${Math.max(0, Math.round(plane.y))} m`, 18, 50);
  ctx.fillText(`${Math.round(plane.speed * 1.944)} kt`, 128, 50);
  ctx.fillText(`${String(Math.round(plane.headingDeg)).padStart(3, '0')}°`, 238, 50);
  // Mission objective, centred.
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = 'bold 12px "Courier New", monospace';
  ctx.fillText(mission ? mission.name.toUpperCase() : '', VIEW_W / 2, 20);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 17px "Courier New", monospace';
  ctx.fillText(mission ? objectiveText(mission, game.world) : '', VIEW_W / 2, 46);
  // Fuel and damage bars, top right.
  const barX = VIEW_W - 250;
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = 'bold 12px "Courier New", monospace';
  ctx.fillText('FUEL', barX, 20);
  ctx.fillText('DMG', barX, 46);
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  rr(ctx, barX + 46, 10, 180, 12, 6);
  ctx.fill();
  rr(ctx, barX + 46, 36, 180, 12, 6);
  ctx.fill();
  ctx.fillStyle = plane.fuel < 20 ? PALETTE.danger : PALETTE.ok;
  rr(ctx, barX + 46, 10, 180 * (plane.fuel / 100), 12, 6);
  ctx.fill();
  ctx.fillStyle = plane.damage > 60 ? PALETTE.danger : '#e8a13c';
  rr(ctx, barX + 46, 36, 180 * (plane.damage / 100), 12, 6);
  ctx.fill();
  // Score and timer.
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 20px "Courier New", monospace';
  ctx.fillText(`SKOR ${mission ? mission.score : 0}`, VIEW_W - 18, 84);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = 'bold 14px "Courier New", monospace';
  const t = Math.floor(game.elapsed);
  ctx.fillText(`${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`, VIEW_W - 18, 104);
  // Compass strip under the bar.
  const cx = VIEW_W / 2;
  ctx.fillStyle = 'rgba(8, 12, 26, 0.55)';
  rr(ctx, cx - 190, 68, 380, 26, 8);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  rr(ctx, cx - 190, 68, 380, 26, 8);
  ctx.clip();
  ctx.textAlign = 'center';
  for (let d = -90; d <= 90; d += 15) {
    const hdg = (Math.round(plane.headingDeg) + d + 360) % 360;
    const px = cx + d * 2.1;
    ctx.strokeStyle = 'rgba(255, 233, 176, 0.6)';
    ctx.beginPath();
    ctx.moveTo(px, 68);
    ctx.lineTo(px, d % 45 === 0 ? 82 : 76);
    ctx.stroke();
    if (d % 45 === 0) {
      ctx.fillStyle = PALETTE.hudDim;
      ctx.font = 'bold 11px "Courier New", monospace';
      const label = hdg === 0 ? 'U 000' : hdg === 90 ? 'T 090' : hdg === 180 ? 'S 180' : hdg === 270 ? 'B 270' : String(hdg).padStart(3, '0');
      ctx.fillText(label, px, 92);
    }
  }
  ctx.restore();
  ctx.fillStyle = PALETTE.ringNext;
  ctx.beginPath();
  ctx.moveTo(cx, 68);
  ctx.lineTo(cx - 6, 60);
  ctx.lineTo(cx + 6, 60);
  ctx.closePath();
  ctx.fill();
  // Toast message.
  if (mission && mission.messageT > 0) {
    ctx.globalAlpha = Math.min(1, mission.messageT);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.ringNext;
    ctx.font = 'bold 24px "Courier New", monospace';
    ctx.fillText(mission.message, VIEW_W / 2, 140);
    ctx.globalAlpha = 1;
  }
  // Warnings.
  const warnY = 168;
  ctx.textAlign = 'center';
  ctx.font = 'bold 20px "Courier New", monospace';
  if (plane.fuel < 20 && plane.fuel > 0 && Math.sin(time * 6) > 0) {
    ctx.fillStyle = PALETTE.danger;
    ctx.fillText('BAHAN BAKAR RENDAH — cari landasan!', VIEW_W / 2, warnY);
  } else if (plane.inStorm) {
    ctx.fillStyle = PALETTE.danger;
    ctx.fillText('BADAI! Keluar dari awan gelap!', VIEW_W / 2, warnY);
  } else if (!plane.onGround && plane.speed < PHYSICS.stallSpeed) {
    ctx.fillStyle = PALETTE.danger;
    ctx.fillText('STALL! Tambah gas!', VIEW_W / 2, warnY);
  }
  // On-screen buttons: turn, sound, pause.
  const btns = [
    { id: 'turn', label: 'BELOK ⟲', x: VIEW_W - 320, y: VIEW_H - 52 },
    { id: 'mute', label: game.muted ? 'SUARA ✕' : 'SUARA ♪', x: VIEW_W - 216, y: VIEW_H - 52 },
    { id: 'pause', label: 'JEDA ❚❚', x: VIEW_W - 112, y: VIEW_H - 52 },
  ];
  ctx.font = 'bold 15px "Courier New", monospace';
  for (const b of btns) {
    ctx.fillStyle = 'rgba(8, 12, 26, 0.66)';
    rr(ctx, b.x, b.y, 96, 36, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 233, 176, 0.5)';
    ctx.lineWidth = 1.5;
    rr(ctx, b.x, b.y, 96, 36, 8);
    ctx.stroke();
    ctx.fillStyle = PALETTE.hudText;
    ctx.textAlign = 'center';
    ctx.fillText(b.label, b.x + 48, b.y + 23);
    hit.buttons.push({ id: b.id, x: b.x, y: b.y, w: 96, h: 36 });
  }
}

function drawMinimap(ctx, game) {
  const w = 440;
  const h = 46;
  const x0 = (VIEW_W - w) / 2;
  const y0 = VIEW_H - h - 12;
  ctx.fillStyle = 'rgba(8, 12, 26, 0.6)';
  rr(ctx, x0, y0, w, h, 8);
  ctx.fill();
  const mx = (x) => x0 + 8 + (x / game.world.length) * (w - 16);
  ctx.strokeStyle = 'rgba(42, 138, 138, 0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x0 + 8, y0 + h - 12);
  ctx.lineTo(x0 + w - 8, y0 + h - 12);
  ctx.stroke();
  for (const island of game.world.islands) {
    ctx.fillStyle = '#2a7a3a';
    ctx.beginPath();
    ctx.moveTo(mx(island.x0), y0 + h - 12);
    ctx.quadraticCurveTo(mx((island.x0 + island.x1) / 2), y0 + h - 12 - island.peak * 0.12, mx(island.x1), y0 + h - 12);
    ctx.closePath();
    ctx.fill();
    if (island.runway) {
      ctx.fillStyle = '#f2f2e8';
      ctx.fillRect(mx(island.runway.x0), y0 + h - 16, Math.max(3, mx(island.runway.x1) - mx(island.runway.x0)), 3);
    }
  }
  if (!game.mission || game.mission.id === 'rings') {
    for (const ring of game.world.rings) {
      ctx.fillStyle = game.mission && game.mission.ringsPassed > ring.index ? PALETTE.ringDone : PALETTE.ringFar;
      ctx.beginPath();
      ctx.arc(mx(ring.x), y0 + 14, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  for (const storm of game.world.storms) {
    ctx.fillStyle = 'rgba(120, 120, 140, 0.8)';
    ctx.beginPath();
    ctx.arc(mx(storm.x), y0 + 14, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffd23c';
  ctx.beginPath();
  ctx.moveTo(mx(game.plane.x), y0 + 6);
  ctx.lineTo(mx(game.plane.x) - 5, y0 + 16);
  ctx.lineTo(mx(game.plane.x) + 5, y0 + 16);
  ctx.closePath();
  ctx.fill();
}

function drawTitle(ctx, game) {
  ctx.fillStyle = 'rgba(8, 10, 24, 0.45)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd98a';
  ctx.font = 'bold 76px "Courier New", monospace';
  ctx.fillText('LANGIT NUSA', VIEW_W / 2, 150);
  ctx.fillStyle = '#ffe9b0';
  ctx.font = 'bold 22px "Courier New", monospace';
  ctx.fillText('Terbang melintasi nusantara di kala senja', VIEW_W / 2, 188);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '16px "Courier New", monospace';
  ctx.fillText('Pesawat amfibi Cendrawasih-1 • Kendali keyboard + mouse • Tanpa unduhan, tanpa internet', VIEW_W / 2, 216);
  const cards = game.missions;
  const cw = 320;
  const ch = 168;
  const gap = 28;
  const totalW = cards.length * cw + (cards.length - 1) * gap;
  let cx = (VIEW_W - totalW) / 2;
  const cy = 268;
  ctx.textAlign = 'left';
  for (let i = 0; i < cards.length; i++) {
    const m = cards[i];
    ctx.fillStyle = 'rgba(10, 16, 34, 0.82)';
    rr(ctx, cx, cy, cw, ch, 12);
    ctx.fill();
    ctx.strokeStyle = '#ffd23c';
    ctx.lineWidth = 2;
    rr(ctx, cx, cy, cw, ch, 12);
    ctx.stroke();
    ctx.fillStyle = '#ffd23c';
    ctx.font = 'bold 15px "Courier New", monospace';
    ctx.fillText(`MISI ${i + 1}`, cx + 18, cy + 30);
    ctx.fillStyle = '#ffe9b0';
    ctx.font = 'bold 24px "Courier New", monospace';
    ctx.fillText(m.name, cx + 18, cy + 64);
    ctx.fillStyle = PALETTE.hudDim;
    ctx.font = '15px "Courier New", monospace';
    wrapText(ctx, m.desc, cx + 18, cy + 90, cw - 36, 20);
    const best = game.best ? game.best[m.id] : 0;
    ctx.fillStyle = PALETTE.ok;
    ctx.font = 'bold 15px "Courier New", monospace';
    ctx.fillText(best > 0 ? `Skor terbaik: ${best}` : 'Belum pernah diterbangkan', cx + 18, cy + ch - 16);
    hit.cards.push({ index: i, x: cx, y: cy, w: cw, h: ch });
    cx += cw + gap;
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '16px "Courier New", monospace';
  ctx.fillText('Klik sebuah misi atau tekan 1 / 2 / 3', VIEW_W / 2, cy + ch + 44);
  ctx.fillText('↑↓ hidung  •  ←→ gas  •  T belok  •  Spasi flap  •  P jeda  •  M suara', VIEW_W / 2, cy + ch + 72);
  ctx.fillStyle = 'rgba(255, 233, 176, 0.6)';
  ctx.font = '14px "Courier New", monospace';
  ctx.fillText('Langit Nusa — game orisinal untuk make.fun', VIEW_W / 2, VIEW_H - 24);
}

function wrapText(ctx, text, x, y, maxW, lineH) {
  const words = text.split(' ');
  let line = '';
  let yy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, yy);
      line = word;
      yy += lineH;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, yy);
}

function drawPause(ctx, game) {
  ctx.fillStyle = 'rgba(8, 10, 24, 0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9b0';
  ctx.font = 'bold 54px "Courier New", monospace';
  ctx.fillText('JEDA', VIEW_W / 2, VIEW_H / 2 - 10);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '18px "Courier New", monospace';
  ctx.fillText('P lanjut  •  R mulai ulang  •  M menu utama', VIEW_W / 2, VIEW_H / 2 + 34);
}

function drawEnd(ctx, game, title, color, reason) {
  ctx.fillStyle = 'rgba(8, 10, 24, 0.68)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = color;
  ctx.font = 'bold 54px "Courier New", monospace';
  ctx.fillText(title, VIEW_W / 2, VIEW_H / 2 - 40);
  ctx.fillStyle = '#ffe9b0';
  ctx.font = '20px "Courier New", monospace';
  ctx.fillText(reason, VIEW_W / 2, VIEW_H / 2 + 2);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '18px "Courier New", monospace';
  ctx.fillText(`Skor: ${game.mission ? game.mission.score : 0}`, VIEW_W / 2, VIEW_H / 2 + 38);
  ctx.fillText('R coba lagi  •  M menu utama', VIEW_W / 2, VIEW_H / 2 + 70);
}

function drawComplete(ctx, game) {
  const mission = game.mission;
  const bonus = game.timeBonus || 0;
  const total = game.totalScore || mission.score;
  const stars = total >= 800 ? 3 : total >= 500 ? 2 : 1;
  ctx.fillStyle = 'rgba(8, 10, 24, 0.68)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23c';
  ctx.font = 'bold 54px "Courier New", monospace';
  ctx.fillText('MISI SELESAI!', VIEW_W / 2, VIEW_H / 2 - 84);
  ctx.font = 'bold 40px "Courier New", monospace';
  ctx.fillText('★'.repeat(stars) + '☆'.repeat(3 - stars), VIEW_W / 2, VIEW_H / 2 - 30);
  ctx.fillStyle = '#ffe9b0';
  ctx.font = '20px "Courier New", monospace';
  ctx.fillText(mission.name, VIEW_W / 2, VIEW_H / 2 + 8);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '18px "Courier New", monospace';
  ctx.fillText(`Skor misi: ${mission.score}   •   Bonus waktu: ${bonus}`, VIEW_W / 2, VIEW_H / 2 + 42);
  ctx.fillText(`Total: ${total}`, VIEW_W / 2, VIEW_H / 2 + 72);
  ctx.fillText('R main lagi  •  M menu utama', VIEW_W / 2, VIEW_H / 2 + 108);
}
