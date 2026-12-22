// track.js — the market loop: centreline geometry, seeded decoration placement,
// and a one-time pre-render of the whole static world (cobbles, asphalt, curbs,
// stalls, lanterns, the mosque) onto an offscreen canvas the camera blits from.

export const WORLD_W = 2600;
export const WORLD_H = 1900;
export const HALF_W = 148; // half the drivable width, world px

// Control points of the loop, clockwise from the start straight at the top.
const CONTROL = [
  [1050, 330], [1600, 270], [2080, 420], [2240, 800], [2020, 1120],
  [2200, 1480], [1780, 1680], [1280, 1500], [820, 1680], [380, 1520],
  [300, 1080], [520, 760], [330, 470], [640, 300],
];

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

// Dense centreline samples with tangent + normal, roughly 14 px apart.
export const SAMPLES = [];
{
  const per = 46;
  for (let i = 0; i < CONTROL.length; i++) {
    const p0 = CONTROL[(i - 1 + CONTROL.length) % CONTROL.length];
    const p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % CONTROL.length];
    const p3 = CONTROL[(i + 2) % CONTROL.length];
    for (let j = 0; j < per; j++) {
      const [x, y] = catmull(p0, p1, p2, p3, j / per);
      SAMPLES.push({ x, y, tx: 0, ty: 0, nx: 0, ny: 0, s: 0 });
    }
  }
  let acc = 0;
  for (let i = 0; i < SAMPLES.length; i++) {
    const a = SAMPLES[i], b = SAMPLES[(i + 1) % SAMPLES.length];
    const dx = b.x - a.x, dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    a.tx = dx / len; a.ty = dy / len;
    a.nx = -a.ty; a.ny = a.tx;
    a.s = acc; acc += len;
  }
}
export const N = SAMPLES.length;
export const TRACK_LEN = SAMPLES[N - 1].s + 14;

// Point at fractional sample index f, offset sideways by lat px.
export function pointAt(f, lat = 0) {
  const i = ((Math.floor(f) % N) + N) % N;
  const a = SAMPLES[i], b = SAMPLES[(i + 1) % N];
  const t = f - Math.floor(f);
  const x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t;
  const nx = a.nx + (b.nx - a.nx) * t, ny = a.ny + (b.ny - a.ny) * t;
  const tx = a.tx + (b.tx - a.tx) * t, ty = a.ty + (b.ty - a.ty) * t;
  return { x: x + nx * lat, y: y + ny * lat, tx, ty, nx, ny, ang: Math.atan2(ty, tx) };
}

// Nearest sample to (x,y), searching a window around `hint` (full scan if hint<0).
export function nearestSample(x, y, hint = -1) {
  let best = 0, bestD = Infinity;
  const test = (i) => {
    const a = SAMPLES[((i % N) + N) % N];
    const d = (a.x - x) * (a.x - x) + (a.y - y) * (a.y - y);
    if (d < bestD) { bestD = d; best = ((i % N) + N) % N; }
  };
  if (hint < 0) { for (let i = 0; i < N; i += 2) test(i); }
  else { for (let k = -70; k <= 90; k++) test(hint + k); }
  return { idx: best, dist: Math.sqrt(bestD) };
}

// Deterministic RNG so the market looks the same every load (and in screenshots).
export function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const AWNINGS = ['#e2483d', '#f39c2c', '#2fa36b', '#2f7fc4', '#8e4fb8', '#e86aa8', '#17a2a2', '#d9b23a'];
const GOODS = ['#f5821f', '#e23b3b', '#7ac74f', '#ffd23f', '#b565d8', '#ff8fab'];

// Decoration list: stalls, crate stacks, umbrellas, lantern poles, palms.
// A prop is only kept if it clears every part of the loop, not just its own bend.
export const PROPS = [];
{
  const rnd = mulberry(20261222);
  const clearOfTrack = (x, y, margin) => {
    for (let i = 0; i < N; i += 3) {
      const a = SAMPLES[i];
      const dx = a.x - x, dy = a.y - y;
      if (dx * dx + dy * dy < margin * margin) return false;
    }
    return true;
  };
  for (let i = 0; i < N; i += 7) {
    const a = SAMPLES[i];
    for (const side of [-1, 1]) {
      if (rnd() < 0.24) continue;
      const off = HALF_W + 62 + rnd() * 150;
      const x = a.x + a.nx * side * off + (rnd() - 0.5) * 40;
      const y = a.y + a.ny * side * off + (rnd() - 0.5) * 40;
      if (x < 70 || y < 70 || x > WORLD_W - 70 || y > WORLD_H - 70) continue;
      if (!clearOfTrack(x, y, HALF_W + 46)) continue;
      const roll = rnd();
      const kind = roll < 0.52 ? 'stall' : roll < 0.68 ? 'crates' : roll < 0.82 ? 'umbrella' : roll < 0.93 ? 'palm' : 'barrels';
      PROPS.push({
        kind, x, y, ang: Math.atan2(a.ty, a.tx) + (side > 0 ? Math.PI : 0) + (rnd() - 0.5) * 0.35,
        c1: AWNINGS[(rnd() * AWNINGS.length) | 0],
        c2: GOODS[(rnd() * GOODS.length) | 0],
        c3: GOODS[(rnd() * GOODS.length) | 0],
        seed: (rnd() * 1e9) | 0, scale: 0.85 + rnd() * 0.45,
      });
    }
    // Lantern poles hug both edges of the asphalt.
    if (i % 21 === 0) {
      for (const side of [-1, 1]) {
        const x = a.x + a.nx * side * (HALF_W + 26);
        const y = a.y + a.ny * side * (HALF_W + 26);
        if (clearOfTrack(x, y, HALF_W + 14)) PROPS.push({ kind: 'lantern', x, y, ang: 0, c1: '#ffb84d', seed: i, scale: 1 });
      }
    }
  }
  // Bunting strings across the start straight and two corners.
  for (const f of [0.0, 0.27, 0.55, 0.8]) {
    const i = Math.floor(f * N);
    PROPS.push({ kind: 'bunting', x: SAMPLES[i].x, y: SAMPLES[i].y, ang: Math.atan2(SAMPLES[i].ty, SAMPLES[i].tx), seed: i, scale: 1, c1: '#e2483d' });
  }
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

function drawStall(ctx, p) {
  const rnd = mulberry(p.seed);
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.ang); ctx.scale(p.scale, p.scale);
  ctx.fillStyle = 'rgba(60,30,20,.28)'; rr(ctx, -52, -30, 112, 78, 8); ctx.fill();
  ctx.fillStyle = '#8a5a33'; rr(ctx, -56, -38, 112, 76, 6); ctx.fill();
  ctx.fillStyle = '#a06a3b'; rr(ctx, -52, -34, 104, 68, 5); ctx.fill();
  // Goods: neat rows of fruit mounds on the counter.
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 6; col++) {
      const gx = -40 + col * 16, gy = -22 + row * 17;
      ctx.fillStyle = row % 2 ? p.c2 : p.c3;
      ctx.beginPath(); ctx.arc(gx, gy, 7.5, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.35)';
      ctx.beginPath(); ctx.arc(gx - 2.4, gy - 2.4, 2.4, 0, 7); ctx.fill();
    }
  }
  // Striped awning over the back half, scalloped front edge.
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 ? '#fdf3e0' : p.c1;
    ctx.fillRect(-58 + i * 14.5, -46, 14.5, 34);
  }
  ctx.fillStyle = p.c1;
  for (let i = 0; i < 8; i++) { ctx.beginPath(); ctx.arc(-51 + i * 14.5, -12, 7.2, 0, Math.PI); ctx.fill(); }
  ctx.strokeStyle = 'rgba(90,50,20,.5)'; ctx.lineWidth = 2;
  ctx.strokeRect(-58, -46, 116, 34);
  // Hanging sign + lanterns at the corners.
  ctx.fillStyle = '#5d3a1e'; ctx.fillRect(-16, 34, 32, 12);
  ctx.fillStyle = '#ffe9b0'; ctx.font = 'bold 9px Trebuchet MS, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(['SAYUR', 'BUAH', 'KOPI', 'ROTI', 'IKAN', 'REMPAH', 'BUNGA', 'TEH'][(rnd() * 8) | 0], 0, 43);
  for (const sx of [-54, 54]) {
    const g = ctx.createRadialGradient(sx, 30, 1, sx, 30, 20);
    g.addColorStop(0, 'rgba(255,190,80,.85)'); g.addColorStop(1, 'rgba(255,190,80,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sx, 30, 20, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffcf6e'; ctx.beginPath(); ctx.ellipse(sx, 30, 5, 7, 0, 0, 7); ctx.fill();
  }
  ctx.restore();
}

function drawProp(ctx, p) {
  if (p.kind === 'stall') return drawStall(ctx, p);
  const rnd = mulberry(p.seed);
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.ang); ctx.scale(p.scale, p.scale);
  ctx.fillStyle = 'rgba(60,30,20,.25)';
  ctx.beginPath(); ctx.ellipse(4, 6, 34, 24, 0, 0, 7); ctx.fill();
  if (p.kind === 'crates') {
    for (let i = 0; i < 5; i++) {
      const cx = -30 + (i % 3) * 30, cy = -18 + ((i / 3) | 0) * 32;
      ctx.fillStyle = '#9c6a38'; rr(ctx, cx - 14, cy - 14, 28, 28, 3); ctx.fill();
      ctx.strokeStyle = '#6f4822'; ctx.lineWidth = 2; ctx.strokeRect(cx - 14, cy - 14, 28, 28);
      ctx.beginPath(); ctx.moveTo(cx - 14, cy); ctx.lineTo(cx + 14, cy); ctx.stroke();
      for (let k = 0; k < 5; k++) {
        ctx.fillStyle = k % 2 ? p.c2 : p.c3;
        ctx.beginPath(); ctx.arc(cx - 7 + (k % 3) * 7, cy - 6 + ((k / 3) | 0) * 9, 4.6, 0, 7); ctx.fill();
      }
    }
  } else if (p.kind === 'umbrella') {
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = i % 2 ? '#fdf3e0' : p.c1;
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.arc(0, 0, 44, (i / 10) * Math.PI * 2, ((i + 1) / 10) * Math.PI * 2);
      ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(90,50,20,.4)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, 44, 0, 7); ctx.stroke();
    ctx.fillStyle = '#5d3a1e'; ctx.beginPath(); ctx.arc(0, 0, 4, 0, 7); ctx.fill();
    for (let k = 0; k < 7; k++) {
      ctx.fillStyle = p.c2;
      ctx.beginPath(); ctx.arc(-26 + rnd() * 52, 22 + rnd() * 16, 5, 0, 7); ctx.fill();
    }
  } else if (p.kind === 'palm') {
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + rnd() * 0.3;
      ctx.strokeStyle = i % 2 ? '#2e8b57' : '#37a866'; ctx.lineWidth = 7; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(Math.cos(a) * 30, Math.sin(a) * 30, Math.cos(a + 0.35) * 52, Math.sin(a + 0.35) * 52);
      ctx.stroke();
    }
    ctx.fillStyle = '#7a5230'; ctx.beginPath(); ctx.arc(0, 0, 8, 0, 7); ctx.fill();
    ctx.fillStyle = '#5d3a1e';
    for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.arc(-6 + rnd() * 12, -6 + rnd() * 12, 3.4, 0, 7); ctx.fill(); }
  } else if (p.kind === 'barrels') {
    for (let i = 0; i < 4; i++) {
      const cx = -24 + (i % 2) * 34, cy = -16 + ((i / 2) | 0) * 34;
      ctx.fillStyle = i % 2 ? '#2f7fc4' : '#e2483d';
      ctx.beginPath(); ctx.arc(cx, cy, 16, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,.3)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(cx, cy, 11, 0, 7); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.4)';
      ctx.beginPath(); ctx.arc(cx - 5, cy - 5, 4, 0, 7); ctx.fill();
    }
  } else if (p.kind === 'lantern') {
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 46);
    g.addColorStop(0, 'rgba(255,190,80,.55)'); g.addColorStop(1, 'rgba(255,190,80,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 46, 0, 7); ctx.fill();
    ctx.fillStyle = '#4a3220'; ctx.beginPath(); ctx.arc(0, 0, 4, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffcf6e'; ctx.beginPath(); ctx.ellipse(0, 0, 7, 9.5, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = '#c47b2a'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.ellipse(0, 0, 7, 9.5, 0, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-7, 0); ctx.lineTo(7, 0); ctx.stroke();
  }
  ctx.restore();
}

// The mosque inside the loop: dome, courtyard, minaret with a crescent.
function drawMosque(ctx) {
  const x = 1300, y = 950;
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = 'rgba(60,30,20,.25)'; rr(ctx, -190, -130, 400, 290, 18); ctx.fill();
  ctx.fillStyle = '#e8dcc0'; rr(ctx, -200, -140, 400, 290, 18); ctx.fill();
  ctx.strokeStyle = '#c9b48a'; ctx.lineWidth = 4; rr(ctx, -200, -140, 400, 290, 18); ctx.stroke();
  // Courtyard tiles
  ctx.fillStyle = '#dcc9a0';
  for (let i = 0; i < 8; i++) for (let j = 0; j < 5; j++)
    if ((i + j) % 2) ctx.fillRect(-192 + i * 48, 62 + j * 17, 48, 17);
  // Prayer hall roof
  ctx.fillStyle = '#f4ecd8'; rr(ctx, -150, -110, 240, 170, 10); ctx.fill();
  ctx.strokeStyle = '#b39b6d'; ctx.lineWidth = 3; rr(ctx, -150, -110, 240, 170, 10); ctx.stroke();
  // Great dome
  const g = ctx.createRadialGradient(-50, -55, 8, -30, -25, 86);
  g.addColorStop(0, '#3ec6a7'); g.addColorStop(0.6, '#1e9e86'); g.addColorStop(1, '#14705f');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(-30, -25, 80, 0, 7); ctx.fill();
  ctx.strokeStyle = '#0f5a4c'; ctx.lineWidth = 3; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 2;
  for (const r of [58, 36]) { ctx.beginPath(); ctx.arc(-30, -25, r, 0, 7); ctx.stroke(); }
  ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(-30, -25, 9, 0, 7); ctx.fill();
  // Corner domes
  for (const [cx, cy] of [[-132, -92], [72, -92], [-132, 42], [72, 42]]) {
    ctx.fillStyle = '#25ab8f'; ctx.beginPath(); ctx.arc(cx, cy, 26, 0, 7); ctx.fill();
    ctx.strokeStyle = '#0f5a4c'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(cx, cy, 4, 0, 7); ctx.fill();
  }
  // Minaret
  ctx.fillStyle = '#f4ecd8'; rr(ctx, 128, -128, 44, 250, 8); ctx.fill();
  ctx.strokeStyle = '#b39b6d'; ctx.lineWidth = 3; rr(ctx, 128, -128, 44, 250, 8); ctx.stroke();
  ctx.fillStyle = '#1e9e86'; ctx.beginPath(); ctx.arc(150, -128, 34, 0, 7); ctx.fill();
  ctx.strokeStyle = '#0f5a4c'; ctx.stroke();
  ctx.fillStyle = '#ffd23f';
  ctx.beginPath(); ctx.arc(150, -128, 12, 0.6, 5.7); ctx.arc(156, -132, 9.5, 5.6, 0.7, true); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#8a6d3f'; ctx.font = 'bold 17px Trebuchet MS, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('MASJID PASAR', -30, 92);
  ctx.restore();
}

function strokeLoop(ctx, width, style, dash = []) {
  ctx.strokeStyle = style; ctx.lineWidth = width;
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.setLineDash(dash);
  ctx.beginPath();
  ctx.moveTo(SAMPLES[0].x, SAMPLES[0].y);
  for (let i = 1; i < N; i++) ctx.lineTo(SAMPLES[i].x, SAMPLES[i].y);
  ctx.closePath(); ctx.stroke();
  ctx.setLineDash([]);
}

export function renderWorld() {
  const c = document.createElement('canvas');
  c.width = WORLD_W; c.height = WORLD_H;
  const ctx = c.getContext('2d');
  const rnd = mulberry(777);

  // Dawn-lit cobblestone plaza.
  const g = ctx.createLinearGradient(0, 0, WORLD_W, WORLD_H);
  g.addColorStop(0, '#e6c48f'); g.addColorStop(0.5, '#dbb47e'); g.addColorStop(1, '#cfa06e');
  ctx.fillStyle = g; ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  for (let i = 0; i < 5200; i++) {
    const x = rnd() * WORLD_W, y = rnd() * WORLD_H, r = 7 + rnd() * 15;
    ctx.fillStyle = rnd() < 0.5 ? 'rgba(160,115,70,.20)' : 'rgba(255,232,190,.20)';
    ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.72, rnd() * 3, 0, 7); ctx.fill();
  }
  // Patches of packed earth and grass tufts away from the road.
  for (let i = 0; i < 260; i++) {
    const x = rnd() * WORLD_W, y = rnd() * WORLD_H;
    if (nearestSample(x, y).dist < HALF_W + 30) continue;
    ctx.strokeStyle = 'rgba(90,140,60,.55)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    for (let k = 0; k < 5; k++) {
      ctx.beginPath(); ctx.moveTo(x, y);
      ctx.lineTo(x + (rnd() - 0.5) * 18, y - 6 - rnd() * 10); ctx.stroke();
    }
  }

  drawMosque(ctx);

  // Road: sandy shoulder, red/white curbs, asphalt, centre dashes.
  strokeLoop(ctx, HALF_W * 2 + 56, '#b98a58');
  strokeLoop(ctx, HALF_W * 2 + 30, '#f3ead8');
  strokeLoop(ctx, HALF_W * 2 + 30, '#d63a30', [46, 46]);
  strokeLoop(ctx, HALF_W * 2, '#4b4f5e');
  strokeLoop(ctx, HALF_W * 2 - 10, '#565b6b');
  // Asphalt speckle + tyre-polished racing line.
  for (let i = 0; i < 2600; i++) {
    const f = rnd() * N, p = pointAt(f, (rnd() - 0.5) * (HALF_W * 2 - 24));
    ctx.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.13)';
    ctx.beginPath(); ctx.arc(p.x, p.y, 2 + rnd() * 4, 0, 7); ctx.fill();
  }
  strokeLoop(ctx, 120, 'rgba(30,32,42,.20)');
  strokeLoop(ctx, 7, 'rgba(255,238,190,.85)', [38, 34]);

  // Direction chevrons so the course reads instantly.
  for (let i = 14; i < N; i += 34) {
    const a = SAMPLES[i];
    ctx.save(); ctx.translate(a.x, a.y); ctx.rotate(Math.atan2(a.ty, a.tx));
    ctx.fillStyle = 'rgba(255,210,63,.9)';
    for (const off of [-86, 86]) {
      ctx.beginPath();
      ctx.moveTo(16, off); ctx.lineTo(-10, off - 17); ctx.lineTo(-3, off); ctx.lineTo(-10, off + 17);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  // Checkered start/finish line across the road at sample 0.
  {
    const a = SAMPLES[0];
    ctx.save(); ctx.translate(a.x, a.y); ctx.rotate(Math.atan2(a.ty, a.tx));
    const sq = 24.6;
    for (let row = 0; row < 2; row++)
      for (let col = 0; col < 12; col++) {
        ctx.fillStyle = (row + col) % 2 ? '#191922' : '#fdfdfd';
        ctx.fillRect(-sq + row * sq, -HALF_W + col * sq, sq, sq);
      }
    ctx.restore();
  }

  for (const p of PROPS) if (p.kind !== 'bunting') drawProp(ctx, p);

  // Bunting: two poles and a sagging string of pennants across the road.
  for (const p of PROPS) {
    if (p.kind !== 'bunting') continue;
    const a = SAMPLES[p.seed];
    const lx = a.x - a.nx * (HALF_W + 34), ly = a.y - a.ny * (HALF_W + 34);
    const rx = a.x + a.nx * (HALF_W + 34), ry = a.y + a.ny * (HALF_W + 34);
    ctx.strokeStyle = 'rgba(70,45,25,.75)'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(lx, ly);
    ctx.quadraticCurveTo(a.x, a.y, rx, ry); ctx.stroke();
    const cols = ['#e2483d', '#ffd23f', '#2fa36b', '#2f7fc4', '#e86aa8'];
    for (let i = 1; i < 16; i++) {
      const t = i / 16;
      const x = (1 - t) * (1 - t) * lx + 2 * (1 - t) * t * a.x + t * t * rx;
      const y = (1 - t) * (1 - t) * ly + 2 * (1 - t) * t * a.y + t * t * ry;
      ctx.fillStyle = cols[i % cols.length];
      ctx.beginPath(); ctx.moveTo(x - 9, y); ctx.lineTo(x + 9, y); ctx.lineTo(x, y + 20);
      ctx.closePath(); ctx.fill();
    }
    for (const [px, py] of [[lx, ly], [rx, ry]]) {
      ctx.fillStyle = '#5d3a1e'; ctx.beginPath(); ctx.arc(px, py, 6, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffcf6e'; ctx.beginPath(); ctx.ellipse(px, py - 10, 6, 8, 0, 0, 7); ctx.fill();
    }
  }

  // Warm dawn vignette baked into the corners.
  const v = ctx.createRadialGradient(WORLD_W / 2, WORLD_H / 2, 500, WORLD_W / 2, WORLD_H / 2, 1750);
  v.addColorStop(0, 'rgba(255,170,90,0)'); v.addColorStop(1, 'rgba(120,50,60,.20)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  return c;
}
