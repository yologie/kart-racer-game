// main.js — Balap Gerobak Pasar: race state, cart physics, rival AI with
// rubber-banding, items, particles, camera and the main loop. You start last
// (POS 8/8) on a wooden market cart and fight through seven rival carts over
// three laps of a dawn market loop.

import { SAMPLES, N, HALF_W, WORLD_W, WORLD_H, pointAt, nearestSample, renderWorld, mulberry } from './track.js';
import { drawKart, drawNamePlate, drawItemBox, drawBanana, drawCoconut, drawParticles, ITEM_LABEL } from './draw.js';
import { VIEW_W, VIEW_H, drawHud, drawBanner, drawCountdown, drawTitle, drawFinish, drawPause } from './hud.js';
import { keys, wasPressed, clearPressed } from './input.js';
import { initAudio, setEngine, toggleMute, sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const worldCanvas = renderWorld();
const SAMPLE_PX = 14.6; // average centreline spacing, for speed conversions
const TOTAL_LAPS = 3;

const RACERS = [
  { name: 'SARI', colour: '#e2483d', accent: '#ffd23f', skin: '#c68642', skill: 0.985 },
  { name: 'BUDI', colour: '#2f7fc4', accent: '#fdf3e0', skin: '#8d5524', skill: 0.972 },
  { name: 'DEWI', colour: '#e86aa8', accent: '#8e4fb8', skin: '#e0ac69', skill: 0.962 },
  { name: 'AGUS', colour: '#2fa36b', accent: '#ffd23f', skin: '#a0662c', skill: 0.952 },
  { name: 'RINA', colour: '#8e4fb8', accent: '#7fe3d0', skin: '#c68642', skill: 0.942 },
  { name: 'JOKO', colour: '#f39c2c', accent: '#2f7fc4', skin: '#7a4a21', skill: 0.932 },
  { name: 'MAYA', colour: '#17a2a2', accent: '#e2483d', skin: '#e0ac69', skill: 0.922 },
  { name: 'KAMU', colour: '#d63a30', accent: '#ffd23f', skin: '#c68642', skill: 1.0 },
];

const ITEM_KINDS = ['chili', 'banana', 'coconut', 'shield'];
const BOX_ROWS = [0.075, 0.21, 0.315, 0.44, 0.57, 0.69, 0.82, 0.895];

const g = {
  state: 'title', // title | countdown | race | finish | pause
  time: 0,
  raceTime: 0,
  lap: 1,
  lapStart: 0,
  bestLap: 0,
  position: 8,
  finalPos: 8,
  standings: [],
  karts: [],
  player: null,
  boxes: [],
  bananas: [],
  coconuts: [],
  particles: [],
  flash: '',
  flashT: 0,
  countT: 0,
  lastCount: 4,
  camX: 0, camY: 0, zoom: 1,
  shot: new URLSearchParams(location.search).get('shot'),
  shake: 0,
};

function makeKart(def, i) {
  return {
    ...def, number: i + 1, isPlayer: i === RACERS.length - 1,
    x: 0, y: 0, ang: 0, vx: 0, vy: 0, speed: 0,
    progress: 0, lat: 0, latTarget: 0, hint: 0,
    item: null, itemT: 0, boostT: 0, shieldT: 0, spinT: 0, flashT: 0,
    driftCharge: 0, drifting: false, finished: false, wobble: Math.random() * 9,
  };
}

function placeOnGrid() {
  g.karts = RACERS.map(makeKart);
  g.player = g.karts[g.karts.length - 1];
  // Two-wide grid behind the line; rivals fill the front, you start last.
  g.karts.forEach((k, i) => {
    const row = Math.floor(i / 2), col = i % 2;
    k.progress = -14 - row * 9.6;
    k.lat = col === 0 ? -66 : 66;
    k.latTarget = k.lat;
    const p = pointAt(k.progress, k.lat);
    k.x = p.x; k.y = p.y; k.ang = p.ang;
    k.hint = ((Math.round(k.progress) % N) + N) % N;
  });
  g.boxes = [];
  for (const frac of BOX_ROWS)
    for (const lat of [-80, 0, 80]) {
      const p = pointAt(frac * N, lat);
      g.boxes.push({ x: p.x, y: p.y, f: frac * N, lat, active: true, respawnT: 0, phase: Math.random() * 9 });
    }
  g.bananas = []; g.coconuts = []; g.particles = [];
  g.raceTime = 0; g.lap = 1; g.lapStart = 0; g.bestLap = 0;
  g.position = 8; g.flash = ''; g.flashT = 0; g.shake = 0;
  updateStandings();
  snapCamera();
}

function updateStandings() {
  g.standings = [...g.karts].sort((a, b) => b.progress - a.progress);
  g.position = g.standings.indexOf(g.player) + 1;
}

function flash(text, dur = 2.0) { g.flash = text; g.flashT = dur; }

function spawnParticles(x, y, n, opts) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = (opts.spread ?? 60) * (0.3 + Math.random() * 0.7);
    g.particles.push({
      x, y,
      vx: Math.cos(a) * sp + (opts.vx ?? 0),
      vy: Math.sin(a) * sp + (opts.vy ?? 0),
      life: 0, maxLife: (opts.life ?? 0.7) * (0.6 + Math.random() * 0.7),
      size: (opts.size ?? 5) * (0.6 + Math.random() * 0.8),
      colour: opts.colours[(Math.random() * opts.colours.length) | 0],
      kind: opts.kind ?? 'dot',
      rot: Math.random() * 6.3, vrot: (Math.random() - 0.5) * 9,
      grav: opts.grav ?? 0,
    });
    const p = g.particles[g.particles.length - 1];
    p.life = p.maxLife;
  }
  if (g.particles.length > 900) g.particles.splice(0, g.particles.length - 900);
}

function giveItem(k) {
  // Racers further back draw stronger items.
  const pos = g.standings.indexOf(k) + 1;
  const table = pos <= 2
    ? ['banana', 'banana', 'shield', 'coconut']
    : pos <= 5
      ? ['coconut', 'banana', 'chili', 'shield']
      : ['chili', 'chili', 'coconut', 'shield'];
  k.item = table[(Math.random() * table.length) | 0];
  k.itemT = 1.2 + Math.random() * 2.4;
  if (k.isPlayer) {
    sfx.pickup();
    flash(ITEM_LABEL[k.item] + '!', 1.3);
  }
  spawnParticles(k.x, k.y - 20, 14, { colours: ['#ffd23f', '#fff3c4', '#ffb52e'], spread: 90, size: 4, life: 0.6 });
}

function spinOut(k, cause) {
  if (k.shieldT > 0) {
    k.shieldT = 0;
    spawnParticles(k.x, k.y, 18, { colours: ['#8ce1ff', '#ffffff'], spread: 150, size: 4, life: 0.5 });
    if (k.isPlayer) { flash('PAYUNG MENAHAN SERANGAN!', 1.5); sfx.shield(); }
    return;
  }
  k.spinT = 1.15;
  k.flashT = 0.35;
  spawnParticles(k.x, k.y, 20, { colours: ['#ffd23f', '#ffffff', '#f39c2c'], spread: 170, size: 5, life: 0.6 });
  if (k.isPlayer) {
    sfx.slip(); g.shake = 0.35;
    flash(cause === 'banana' ? 'KEPLESET KULIT PISANG!' : 'KENA KELAPA!', 1.6);
  } else if (Math.hypot(k.x - g.player.x, k.y - g.player.y) < 700) {
    sfx.thock();
  }
}

function useItem(k) {
  if (!k.item || k.spinT > 0) return;
  const item = k.item;
  k.item = null;
  if (item === 'chili') {
    k.boostT = Math.max(k.boostT, 2.1);
    spawnParticles(k.x, k.y, 22, { colours: ['#ff5a2e', '#ffb52e', '#e23b2e'], spread: 120, size: 6, life: 0.55 });
    if (k.isPlayer) { sfx.boost(); flash('CABAI BOOST! 🌶', 1.2); }
  } else if (item === 'banana') {
    const bx = k.x - Math.cos(k.ang) * 58, by = k.y - Math.sin(k.ang) * 58;
    g.bananas.push({ x: bx, y: by, ang: Math.random() * 6.3, owner: k, armT: 0.8 });
    if (k.isPlayer) sfx.throwItem();
  } else if (item === 'coconut') {
    g.coconuts.push({
      x: k.x + Math.cos(k.ang) * 56, y: k.y + Math.sin(k.ang) * 56,
      vx: Math.cos(k.ang) * 760 + k.vx * 0.4, vy: Math.sin(k.ang) * 760 + k.vy * 0.4,
      owner: k, life: 2.4,
    });
    if (k.isPlayer) sfx.throwItem();
  } else if (item === 'shield') {
    k.shieldT = 7;
    if (k.isPlayer) { sfx.shield(); flash('PAYUNG PERISAI AKTIF!', 1.3); }
  }
}

function startCountdown() {
  placeOnGrid();
  g.state = 'countdown';
  g.countT = 3.6;
  g.lastCount = 4;
  clearPressed();
}

function updatePlayer(dt) {
  const p = g.player;
  const near = nearestSample(p.x, p.y, p.hint);
  const offRoad = near.dist > HALF_W - 6;
  const fwdX = Math.cos(p.ang), fwdY = Math.sin(p.ang);
  let fSpeed = p.vx * fwdX + p.vy * fwdY;
  let lSpeed = -p.vx * fwdY + p.vy * fwdX;

  const maxFwd = p.boostT > 0 ? 575 : offRoad ? 215 : 438;
  if (p.spinT > 0) {
    fSpeed *= Math.exp(-2.6 * dt);
    lSpeed *= Math.exp(-2.6 * dt);
  } else {
    if (keys.up) fSpeed += (p.boostT > 0 ? 460 : 350) * dt;
    if (keys.down) fSpeed -= (fSpeed > 30 ? 520 : 240) * dt;
    fSpeed -= fSpeed * (offRoad ? 0.85 : 0.32) * dt;
    if (!keys.up && p.boostT <= 0) fSpeed -= fSpeed * 0.55 * dt;
    fSpeed = Math.max(-150, Math.min(maxFwd, fSpeed));
    if (p.boostT > 0) fSpeed = Math.max(fSpeed, Math.min(maxFwd, fSpeed + 300 * dt));

    const steer = (keys.left ? -1 : 0) + (keys.right ? 1 : 0);
    const wantDrift = keys.drift && steer !== 0 && fSpeed > 190;
    if (wantDrift) {
      p.drifting = true;
      p.driftCharge = Math.min(1.6, p.driftCharge + dt);
    } else if (p.drifting) {
      p.drifting = false;
      if (p.driftCharge > 0.55) {
        p.boostT = Math.max(p.boostT, 0.55 + p.driftCharge * 0.75);
        sfx.driftBoost();
        flash('DRIFT BOOST!', 1.0);
      }
      p.driftCharge = 0;
    }
    const turnRate = (p.drifting ? 2.55 : 1.95) * Math.min(1, Math.abs(fSpeed) / 190);
    p.ang += steer * turnRate * dt * (fSpeed < 0 ? -1 : 1);
  }

  const grip = p.drifting ? 2.1 : 8.5;
  lSpeed *= Math.exp(-grip * dt);
  const nfX = Math.cos(p.ang), nfY = Math.sin(p.ang);
  p.vx = nfX * fSpeed - nfY * lSpeed;
  p.vy = nfY * fSpeed + nfX * lSpeed;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.x = Math.max(46, Math.min(WORLD_W - 46, p.x));
  p.y = Math.max(46, Math.min(WORLD_H - 46, p.y));
  p.speed = fSpeed;

  // Progress along the loop, unwrapped so laps accumulate.
  const now = nearestSample(p.x, p.y, p.hint);
  let d = now.idx - p.hint;
  if (d > N / 2) d -= N;
  if (d < -N / 2) d += N;
  p.progress += d;
  p.hint = now.idx;
  p.lat = (p.x - SAMPLES[now.idx].x) * SAMPLES[now.idx].nx + (p.y - SAMPLES[now.idx].y) * SAMPLES[now.idx].ny;

  // Exhaust puffs, drift smoke/sparks, boost flames, cobble dust.
  if (Math.abs(fSpeed) > 40 && Math.random() < 0.55) {
    spawnParticles(p.x - nfX * 52, p.y - nfY * 52, 1,
      { colours: ['#e8e2d8', '#cfc8bc'], spread: 16, size: 6, life: 0.65, kind: 'smoke', vx: -nfX * 40, vy: -nfY * 40 });
  }
  if (p.drifting) {
    const hot = p.driftCharge > 0.55;
    spawnParticles(p.x - nfX * 30, p.y - nfY * 30, 3, {
      colours: hot ? ['#ffd23f', '#ff9a2e', '#fff3c4'] : ['#f2ede4', '#d8d2c4'],
      spread: 70, size: hot ? 4.5 : 7, life: 0.55, kind: hot ? 'dot' : 'smoke',
    });
  }
  if (p.boostT > 0) {
    spawnParticles(p.x - nfX * 54, p.y - nfY * 54, 3,
      { colours: ['#ff5a2e', '#ffb52e', '#ffd23f'], spread: 46, size: 7, life: 0.34, vx: -nfX * 190, vy: -nfY * 190 });
  }
  if (offRoad && Math.abs(fSpeed) > 90 && Math.random() < 0.7) {
    spawnParticles(p.x, p.y, 2, { colours: ['#c9a06a', '#a87f4c'], spread: 80, size: 5, life: 0.5, kind: 'smoke' });
  }
}

function updateAI(k, dt) {
  const ahead = pointAt(k.progress + 26, 0);
  const here = pointAt(k.progress, 0);
  let bend = Math.atan2(ahead.ty, ahead.tx) - Math.atan2(here.ty, here.tx);
  while (bend > Math.PI) bend -= Math.PI * 2;
  while (bend < -Math.PI) bend += Math.PI * 2;

  // Rubber-banding keeps the pack honest but beatable.
  const gap = (k.progress - g.player.progress) * SAMPLE_PX;
  const rubber = Math.max(-52, Math.min(58, -gap * 0.045));
  let target = 402 * k.skill + rubber;
  target *= 1 - Math.min(0.34, Math.abs(bend) * 0.55);
  if (k.boostT > 0) target = 560;
  if (k.spinT > 0) target = 40;

  const accel = k.speed < target ? 265 : 430;
  k.speed += Math.max(-accel * dt, Math.min(accel * dt, target - k.speed));

  // Wander between racing lines; dodge bananas crudely, chase item rows.
  k.wobble -= dt;
  if (k.wobble <= 0) {
    k.wobble = 1.6 + Math.random() * 2.6;
    k.latTarget = (Math.random() - 0.5) * 168;
  }
  for (const b of g.bananas) {
    const dx = b.x - k.x, dy = b.y - k.y;
    if (dx * dx + dy * dy < 150 * 150) k.latTarget = Math.max(-95, Math.min(95, k.lat + (k.lat > 0 ? 70 : -70)));
  }
  k.lat += Math.max(-95 * dt, Math.min(95 * dt, k.latTarget - k.lat));

  k.progress += (k.speed * dt) / SAMPLE_PX;
  const p = pointAt(k.progress, k.lat);
  const px = k.x, py = k.y;
  k.x = p.x; k.y = p.y;
  k.vx = dt > 0 ? (k.x - px) / dt : 0;
  k.vy = dt > 0 ? (k.y - py) / dt : 0;
  k.ang = p.ang + Math.max(-0.3, Math.min(0.3, (k.latTarget - k.lat) * 0.004));
  k.hint = ((Math.round(k.progress) % N) + N) % N;

  if (k.item) {
    k.itemT -= dt;
    if (k.itemT <= 0) useItem(k);
  }
  if (k.boostT > 0 && Math.random() < 0.8) {
    spawnParticles(k.x - Math.cos(k.ang) * 54, k.y - Math.sin(k.ang) * 54, 2,
      { colours: ['#ff5a2e', '#ffb52e'], spread: 40, size: 6, life: 0.32 });
  }
}

function collideKarts() {
  for (let i = 0; i < g.karts.length; i++) {
    for (let j = i + 1; j < g.karts.length; j++) {
      const a = g.karts[i], b = g.karts[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      if (d2 > 74 * 74 || d2 === 0) continue;
      const d = Math.sqrt(d2), push = (74 - d) / 2;
      const ux = dx / d, uy = dy / d;
      if (a.isPlayer || b.isPlayer) {
        const p = a.isPlayer ? a : b;
        const s = a.isPlayer ? 1 : -1;
        p.x -= ux * push * s * 1.4;
        p.y -= uy * push * s * 1.4;
        p.vx -= ux * 60 * s;
        p.vy -= uy * 60 * s;
        if (Math.abs(p.speed) > 160) { sfx.bump(); g.shake = Math.max(g.shake, 0.16); }
        const other = a.isPlayer ? b : a;
        other.lat = Math.max(-105, Math.min(105, other.lat + (other.lat > 0 ? 26 : -26)));
        other.speed *= 0.94;
      } else {
        a.lat = Math.max(-105, Math.min(105, a.lat - 14));
        b.lat = Math.max(-105, Math.min(105, b.lat + 14));
      }
    }
  }
}

function updateItems(dt) {
  for (const box of g.boxes) {
    if (!box.active) {
      box.respawnT -= dt;
      if (box.respawnT <= 0) box.active = true;
      continue;
    }
    for (const k of g.karts) {
      if (k.item) continue;
      const dx = k.x - box.x, dy = k.y - box.y;
      if (dx * dx + dy * dy < 52 * 52) {
        box.active = false;
        box.respawnT = 6;
        giveItem(k);
        break;
      }
    }
  }
  for (let i = g.bananas.length - 1; i >= 0; i--) {
    const b = g.bananas[i];
    b.armT -= dt;
    for (const k of g.karts) {
      if (k === b.owner && b.armT > 0) continue;
      const dx = k.x - b.x, dy = k.y - b.y;
      if (dx * dx + dy * dy < 46 * 46) {
        spinOut(k, 'banana');
        g.bananas.splice(i, 1);
        break;
      }
    }
  }
  for (let i = g.coconuts.length - 1; i >= 0; i--) {
    const c = g.coconuts[i];
    c.x += c.vx * dt; c.y += c.vy * dt; c.life -= dt;
    let dead = c.life <= 0 || c.x < 20 || c.y < 20 || c.x > WORLD_W - 20 || c.y > WORLD_H - 20;
    if (!dead) {
      for (const k of g.karts) {
        if (k === c.owner) continue;
        const dx = k.x - c.x, dy = k.y - c.y;
        if (dx * dx + dy * dy < 50 * 50) {
          spinOut(k, 'coconut');
          dead = true;
          break;
        }
      }
    }
    if (dead) g.coconuts.splice(i, 1);
  }
}

function updateParticles(dt) {
  for (let i = g.particles.length - 1; i >= 0; i--) {
    const p = g.particles[i];
    p.life -= dt;
    if (p.life <= 0) { g.particles.splice(i, 1); continue; }
    p.vy += p.grav * dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.rot += p.vrot * dt;
    if (p.kind === 'confetti') { p.vx *= Math.exp(-1.4 * dt); p.vy = Math.min(p.vy, 190); }
  }
}

function snapCamera() {
  g.camX = g.player.x; g.camY = g.player.y; g.zoom = 1;
}

function updateCamera(dt) {
  const p = g.player;
  const lookX = p.x + Math.cos(p.ang) * Math.min(150, Math.abs(p.speed) * 0.34);
  const lookY = p.y + Math.sin(p.ang) * Math.min(150, Math.abs(p.speed) * 0.34);
  const k = 1 - Math.exp(-4.2 * dt);
  g.camX += (lookX - g.camX) * k;
  g.camY += (lookY - g.camY) * k;
  const targetZoom = p.boostT > 0 ? 0.93 : 1.0;
  g.zoom += (targetZoom - g.zoom) * (1 - Math.exp(-2.4 * dt));
  const hw = VIEW_W / 2 / g.zoom, hh = VIEW_H / 2 / g.zoom;
  g.camX = Math.max(hw - 130, Math.min(WORLD_W - hw + 130, g.camX));
  g.camY = Math.max(hh - 110, Math.min(WORLD_H - hh + 110, g.camY));
}

function finishRace() {
  updateStandings();
  g.finalPos = g.position;
  g.state = 'finish';
  sfx.fanfare();
  setEngine(0, false);
  const cols = ['#e2483d', '#ffd23f', '#2fa36b', '#2f7fc4', '#e86aa8', '#f39c2c'];
  for (let i = 0; i < 260; i++) {
    spawnParticles(g.player.x + (Math.random() - 0.5) * 900, g.player.y - 320 - Math.random() * 260, 1, {
      colours: cols, spread: 130, size: 11, life: 3.4, kind: 'confetti', grav: 300, vy: 40,
    });
  }
}

function updateRace(dt) {
  g.raceTime += dt;
  if (wasPressed('Space', 'KeyE')) useItem(g.player);
  if (wasPressed('KeyR')) {
    const p = g.player;
    const at = pointAt(p.progress, 0);
    p.x = at.x; p.y = at.y; p.ang = at.ang; p.vx = 0; p.vy = 0; p.speed = 0; p.spinT = 0;
    flash('BALIK KE JALUR!', 1.1);
    spawnParticles(p.x, p.y, 16, { colours: ['#ffffff', '#ffd23f'], spread: 120, size: 4, life: 0.5 });
  }
  updatePlayer(dt);
  for (const k of g.karts) if (!k.isPlayer) updateAI(k, dt);
  collideKarts();
  updateItems(dt);
  for (const k of g.karts) {
    k.boostT = Math.max(0, k.boostT - dt);
    k.shieldT = Math.max(0, k.shieldT - dt);
    k.spinT = Math.max(0, k.spinT - dt);
    k.flashT = Math.max(0, k.flashT - dt);
  }
  updateStandings();

  const lapNow = Math.max(1, Math.floor(g.player.progress / N) + 1);
  if (lapNow > g.lap && lapNow <= TOTAL_LAPS) {
    const lapTime = g.raceTime - g.lapStart;
    if (!g.bestLap || lapTime < g.bestLap) g.bestLap = lapTime;
    g.lapStart = g.raceTime;
    g.lap = lapNow;
    sfx.lap();
    flash(lapNow === TOTAL_LAPS ? 'LAP TERAKHIR! 🏁' : `LAP ${lapNow}/3`, 2.2);
  }
  if (g.player.progress >= TOTAL_LAPS * N) {
    const lapTime = g.raceTime - g.lapStart;
    if (!g.bestLap || lapTime < g.bestLap) g.bestLap = lapTime;
    finishRace();
    return;
  }
  // Wrong-way warning.
  const a = SAMPLES[g.player.hint];
  const dot = Math.cos(g.player.ang) * a.tx + Math.sin(g.player.ang) * a.ty;
  if (dot < -0.55 && g.player.speed > 90 && g.flashT <= 0) flash('SALAH ARAH! ↩', 0.9);
}

function render() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#3a2438';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const shakeX = g.shake > 0 ? (Math.random() - 0.5) * 14 * g.shake : 0;
  const shakeY = g.shake > 0 ? (Math.random() - 0.5) * 14 * g.shake : 0;
  ctx.save();
  ctx.translate(VIEW_W / 2 + shakeX, VIEW_H / 2 + shakeY);
  ctx.scale(g.zoom, g.zoom);
  ctx.translate(-g.camX, -g.camY);
  ctx.drawImage(worldCanvas, 0, 0);
  for (const box of g.boxes) drawItemBox(ctx, box, g.time);
  for (const b of g.bananas) drawBanana(ctx, b, g.time);
  const sorted = [...g.karts].sort((a, b) => a.y - b.y);
  for (const k of sorted) drawKart(ctx, k, g.time);
  for (const c of g.coconuts) drawCoconut(ctx, c);
  drawParticles(ctx, g.particles);
  for (const k of sorted) drawNamePlate(ctx, k, g.time);
  ctx.restore();

  // Dawn light wash over the whole frame.
  const wash = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  wash.addColorStop(0, 'rgba(255,150,90,.13)');
  wash.addColorStop(0.55, 'rgba(255,150,90,0)');
  wash.addColorStop(1, 'rgba(70,30,80,.14)');
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  if (g.state !== 'title') drawHud(ctx, g);
  if (g.state === 'title') drawTitle(ctx, g);
  if (g.state === 'countdown') {
    drawBanner(ctx, 'BALAP GEROBAK PASAR', 'start dari belakang — salip 7 gerobak rival!');
    drawCountdown(ctx, Math.ceil(g.countT - 0.6));
  }
  if (g.state === 'finish') drawFinish(ctx, g);
  if (g.state === 'pause') drawPause(ctx);
}

// ---- staged screenshot states (?shot=grid|race|drift|finish) ----
// Real game state, posed for the camera; the world, carts and HUD are the
// game's own render. Used only to capture the entry screenshots.
function stageShot(name) {
  placeOnGrid();
  const rnd = mulberry(4242);
  const put = (k, progress, lat, speed = 380) => {
    k.progress = progress; k.lat = lat; k.latTarget = lat; k.speed = speed;
    const p = pointAt(progress, lat);
    k.x = p.x; k.y = p.y; k.ang = p.ang;
    k.vx = Math.cos(p.ang) * speed; k.vy = Math.sin(p.ang) * speed;
    k.hint = ((Math.round(progress) % N) + N) % N;
  };
  if (name === 'grid') {
    g.state = 'countdown';
    g.countT = 3.55; // shows "3"
    const p = pointAt(-6, 0);
    g.camX = p.x; g.camY = p.y + 38; g.zoom = 0.88;
  } else if (name === 'race') {
    g.state = 'race';
    const base = 0.272 * N;
    const offsets = [46, 34, 22, 12, -14, -26, -40];
    const lats = [-58, 44, -16, 72, -72, 30, -30];
    g.karts.forEach((k, i) => {
      if (k.isPlayer) put(k, base, -34, 396);
      else put(k, base + offsets[i], lats[i], 385);
    });
    g.player.item = 'banana';
    g.lap = 2; g.raceTime = 74.36; g.bestLap = 61.48;
    g.bananas.push({ x: g.player.x - Math.cos(g.player.ang) * 120, y: g.player.y - Math.sin(g.player.ang) * 120, ang: 1.2, owner: g.karts[4], armT: 0 });
    updateStandings(); snapCamera();
    g.camX += Math.cos(g.player.ang) * 130; g.camY += Math.sin(g.player.ang) * 130;
  } else if (name === 'drift') {
    g.state = 'race';
    const base = 0.462 * N;
    const offsets = [30, -16, -30, -46, -62, -80, -98];
    const lats = [40, -66, 58, -20, 76, -48, 12];
    g.karts.forEach((k, i) => {
      if (k.isPlayer) put(k, base, -52, 452);
      else put(k, base + offsets[i], lats[i], 388);
    });
    g.player.ang += 0.58; // mid-slide, nose tucked into the corner
    g.player.drifting = true;
    g.player.driftCharge = 1.1;
    g.player.boostT = 1.4;
    g.player.item = 'chili';
    g.lap = 3; g.raceTime = 128.74; g.bestLap = 59.86;
    flash('LAP TERAKHIR! 🏁', 9);
    for (let i = 0; i < 78; i++) {
      const t = i / 78;
      spawnParticles(
        g.player.x - Math.cos(g.player.ang - 0.5) * (24 + t * 210) + (rnd() - 0.5) * 58,
        g.player.y - Math.sin(g.player.ang - 0.5) * (24 + t * 210) + (rnd() - 0.5) * 58,
        1, { colours: ['#ffd23f', '#ff9a2e', '#f2ede4', '#ff5a2e'], spread: 30, size: 8, life: 1.8, kind: i % 3 ? 'smoke' : 'dot' });
    }
    const lead = g.karts[0];
    g.coconuts.push({ x: lead.x - Math.cos(lead.ang) * 130, y: lead.y - Math.sin(lead.ang) * 130, vx: Math.cos(lead.ang) * 700, vy: Math.sin(lead.ang) * 700, owner: g.player, life: 2 });
    updateStandings(); snapCamera();
    g.camX += Math.cos(g.player.ang) * 110; g.camY += Math.sin(g.player.ang) * 110;
  } else if (name === 'finish') {
    g.state = 'finish';
    const base = TOTAL_LAPS * N + 14;
    const offsets = [-26, -44, -63, -84, -104, -126, -150];
    const lats = [-56, 48, -14, 74, -76, 26, -34];
    g.karts.forEach((k, i) => {
      if (k.isPlayer) put(k, base, 0, 430);
      else put(k, base + offsets[i], lats[i], 390);
    });
    g.lap = 3; g.raceTime = 182.47; g.bestLap = 58.92;
    updateStandings();
    g.finalPos = 1;
    const cols = ['#e2483d', '#ffd23f', '#2fa36b', '#2f7fc4', '#e86aa8', '#f39c2c'];
    for (let i = 0; i < 320; i++) {
      spawnParticles(g.player.x + (rnd() - 0.5) * 1050, g.player.y - 330 + rnd() * 560, 1, {
        colours: cols, spread: 60, size: 11, life: 9, kind: 'confetti', grav: 26, vy: 60 + rnd() * 90,
      });
    }
    snapCamera();
    g.camY += 118; // lift the winner clear of the results panel
  }
}

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
  canvas.style.width = `${Math.floor(VIEW_W * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW_H * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

canvas.addEventListener('pointerdown', () => {
  initAudio();
  if (g.shot) return;
  if (g.state === 'title' || g.state === 'finish') { sfx.click(); startCountdown(); }
});

placeOnGrid();
if (g.shot) stageShot(g.shot);

let last = performance.now();
let shotFrames = 0;
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  g.time += dt;
  g.flashT = Math.max(0, g.flashT - dt);
  g.shake = Math.max(0, g.shake - dt * 1.6);

  if (wasPressed('KeyM')) flash(toggleMute() ? 'SUARA MATI' : 'SUARA NYALA', 1.0);

  if (g.shot) {
    updateParticles(dt);
    render();
    if (++shotFrames === 24) window.__shotReady = true;
    return;
  }

  if (g.state === 'title') {
    // Slow pan across the grid behind the title panel.
    const t = g.time * 0.16;
    const focus = pointAt(-14 + Math.sin(t) * 10, 0);
    g.camX = focus.x; g.camY = focus.y + 60; g.zoom = 0.96;
    if (wasPressed('Enter', 'Space')) { initAudio(); sfx.click(); startCountdown(); }
  } else if (g.state === 'countdown') {
    initAudio();
    const n = Math.ceil(g.countT - 0.6);
    if (n !== g.lastCount && n >= 0) {
      g.lastCount = n;
      if (n > 0) sfx.countBeep(); else sfx.goBeep();
    }
    g.countT -= dt;
    // Revving: exhaust puffs while waiting.
    for (const k of g.karts) {
      if (Math.random() < 0.3) {
        spawnParticles(k.x - Math.cos(k.ang) * 52, k.y - Math.sin(k.ang) * 52, 1,
          { colours: ['#e8e2d8', '#cfc8bc'], spread: 14, size: 5.5, life: 0.6, kind: 'smoke' });
      }
    }
    updateCamera(dt);
    if (g.countT <= 0) {
      g.state = 'race';
      g.raceTime = 0; g.lapStart = 0;
      if (keys.up) { g.player.boostT = 0.85; flash('START MULUS! +BOOST', 1.4); }
      else flash('GO! 🏁', 1.1);
    }
  } else if (g.state === 'race') {
    if (wasPressed('KeyP', 'Escape')) { g.state = 'pause'; setEngine(0, false); }
    else {
      updateRace(dt);
      updateCamera(dt);
      setEngine(g.player.speed / 500, true);
    }
  } else if (g.state === 'pause') {
    if (wasPressed('KeyP', 'Escape')) g.state = 'race';
    else if (wasPressed('Enter')) startCountdown();
  } else if (g.state === 'finish') {
    for (const k of g.karts) if (!k.isPlayer) updateAI(k, dt);
    g.player.speed *= Math.exp(-0.7 * dt);
    g.player.x += Math.cos(g.player.ang) * g.player.speed * dt;
    g.player.y += Math.sin(g.player.ang) * g.player.speed * dt;
    if (Math.random() < 0.5) {
      spawnParticles(g.player.x + (Math.random() - 0.5) * 900, g.player.y - 340, 2, {
        colours: ['#e2483d', '#ffd23f', '#2fa36b', '#2f7fc4', '#e86aa8'],
        spread: 70, size: 11, life: 3.2, kind: 'confetti', grav: 300, vy: 30,
      });
    }
    updateCamera(dt);
    if (wasPressed('Enter', 'Space')) { sfx.click(); startCountdown(); }
  }
  updateParticles(dt);
  clearPressed();
  render();
}
requestAnimationFrame(frame);
