// hud.js — screen-space interface: lap/position/timer panels, speedometer,
// item slot, minimap with racer dots, and the title / countdown / finish /
// pause overlays. Drawn last, in 1280x720 screen coordinates.

import { SAMPLES, N, WORLD_W, WORLD_H } from './track.js';
import { drawItemIcon, ITEM_LABEL } from './draw.js';

export const VIEW_W = 1280;
export const VIEW_H = 720;

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(26,20,40,.78)';
  rr(ctx, x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,210,120,.55)'; ctx.lineWidth = 2;
  rr(ctx, x, y, w, h, 14); ctx.stroke();
}

export function fmtTime(sec) {
  if (!isFinite(sec) || sec < 0) sec = 0;
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
}

function checkerStrip(ctx, x, y, w, sq) {
  const cols = Math.ceil(w / sq);
  for (let col = 0; col < cols; col++) {
    ctx.fillStyle = col % 2 ? '#191922' : '#fdfdfd';
    ctx.fillRect(x + col * sq, y, sq, sq);
  }
}

// The big race banner across the top: title on the grid, FINISH at the end.
export function drawBanner(ctx, title, sub) {
  const w = 660, x = (VIEW_W - w) / 2, y = 22, h = 114;
  ctx.save();
  ctx.fillStyle = 'rgba(26,20,40,.86)';
  rr(ctx, x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3; rr(ctx, x, y, w, h, 16); ctx.stroke();
  checkerStrip(ctx, x + 16, y + 9, w - 32, 14);
  checkerStrip(ctx, x + 16, y + h - 23, w - 32, 14);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 39px Trebuchet MS, sans-serif';
  ctx.fillText(title, VIEW_W / 2, y + 50);
  if (sub) {
    ctx.fillStyle = '#ffe9c4';
    ctx.font = 'bold 17px Trebuchet MS, sans-serif';
    ctx.fillText(sub, VIEW_W / 2, y + 79);
  }
  ctx.restore();
}

export function drawHud(ctx, g) {
  const p = g.player;
  ctx.save();
  ctx.textBaseline = 'middle';

  // Top-left: lap + race clock + best lap.
  panel(ctx, 22, 22, 252, 104);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 38px Trebuchet MS, sans-serif';
  ctx.fillText(`LAP ${Math.min(g.lap, 3)}/3`, 42, 58);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 21px Trebuchet MS, sans-serif';
  ctx.fillText(fmtTime(g.raceTime), 42, 96);
  ctx.fillStyle = 'rgba(255,233,196,.85)';
  ctx.font = '15px Trebuchet MS, sans-serif';
  ctx.fillText(g.bestLap ? `terbaik ${fmtTime(g.bestLap)}` : '3 lap · 8 gerobak', 140, 97);

  // Top-right: position, huge.
  panel(ctx, VIEW_W - 232, 22, 210, 104);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 19px Trebuchet MS, sans-serif';
  ctx.fillText('POSISI', VIEW_W - 127, 48);
  ctx.fillStyle = g.position === 1 ? '#7dff8a' : '#ffd23f';
  ctx.font = 'bold 54px Trebuchet MS, sans-serif';
  ctx.fillText(`POS ${g.position}/8`, VIEW_W - 127, 92);

  // Bottom-right: speedometer arc + km/h.
  const sx = VIEW_W - 128, sy = VIEW_H - 108;
  panel(ctx, sx - 96, sy - 78, 192, 156);
  ctx.strokeStyle = 'rgba(255,255,255,.22)'; ctx.lineWidth = 13; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(sx, sy + 12, 62, Math.PI * 0.78, Math.PI * 2.22); ctx.stroke();
  const frac = Math.min(1, Math.abs(p.speed) / 560);
  ctx.strokeStyle = p.boostT > 0 ? '#ff7a2e' : '#ffd23f';
  ctx.beginPath(); ctx.arc(sx, sy + 12, 62, Math.PI * 0.78, Math.PI * (0.78 + 1.44 * frac)); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 44px Trebuchet MS, sans-serif';
  ctx.fillText(String(Math.round(Math.abs(p.speed) * 0.24)), sx, sy + 8);
  ctx.fillStyle = 'rgba(255,233,196,.9)';
  ctx.font = 'bold 15px Trebuchet MS, sans-serif';
  ctx.fillText(p.boostT > 0 ? 'BOOST! km/j' : 'km/j', sx, sy + 40);

  // Bottom-left: item slot.
  panel(ctx, 22, VIEW_H - 168, 150, 146);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 16px Trebuchet MS, sans-serif';
  ctx.fillText('ITEM · [SPASI]', 97, VIEW_H - 146);
  if (p.item) {
    const pulse = 1 + Math.sin(g.time * 5) * 0.05;
    ctx.save(); ctx.translate(97, VIEW_H - 98); ctx.scale(pulse, pulse); ctx.translate(-97, -(VIEW_H - 98));
    ctx.fillStyle = 'rgba(255,210,63,.20)';
    ctx.beginPath(); ctx.arc(97, VIEW_H - 98, 40, 0, 7); ctx.fill();
    drawItemIcon(ctx, p.item, 97, VIEW_H - 98, 66);
    ctx.restore();
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 14px Trebuchet MS, sans-serif';
    ctx.fillText(ITEM_LABEL[p.item], 97, VIEW_H - 44);
  } else {
    ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 2.5;
    ctx.setLineDash([7, 7]);
    rr(ctx, 62, VIEW_H - 132, 70, 70, 12); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255,255,255,.55)';
    ctx.font = 'bold 30px Trebuchet MS, sans-serif';
    ctx.fillText('?', 97, VIEW_H - 96);
    ctx.font = '13px Trebuchet MS, sans-serif';
    ctx.fillText('ambil peti emas', 97, VIEW_H - 44);
  }

  drawMinimap(ctx, g);

  // Centre flash message (lap 2, final lap, item pickup, wrong way…).
  if (g.flash && g.flashT > 0) {
    const a = Math.min(1, g.flashT);
    ctx.globalAlpha = a;
    ctx.textAlign = 'center';
    ctx.font = 'bold 46px Trebuchet MS, sans-serif';
    ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(26,20,40,.85)';
    ctx.strokeText(g.flash, VIEW_W / 2, 196);
    ctx.fillStyle = '#ffd23f';
    ctx.fillText(g.flash, VIEW_W / 2, 196);
    ctx.globalAlpha = 1;
  }

  // Controls footer, small and unobtrusive.
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,244,220,.78)';
  ctx.font = 'bold 15px Trebuchet MS, sans-serif';
  ctx.fillText('↑/W gas · ←→ setir · ↓ rem · SHIFT drift · SPASI item · R respawn · P jeda · M suara', VIEW_W / 2, VIEW_H - 18);
  ctx.restore();
}

function drawMinimap(ctx, g) {
  const w = 238, h = 176, x = VIEW_W - w - 22, y = 142;
  panel(ctx, x, y, w, h);
  const pad = 16;
  const mx = (wx) => x + pad + (wx / WORLD_W) * (w - pad * 2);
  const my = (wy) => y + pad + (wy / WORLD_H) * (h - pad * 2);
  ctx.save();
  ctx.strokeStyle = 'rgba(255,240,210,.92)'; ctx.lineWidth = 9; ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(mx(SAMPLES[0].x), my(SAMPLES[0].y));
  for (let i = 4; i < N; i += 4) ctx.lineTo(mx(SAMPLES[i].x), my(SAMPLES[i].y));
  ctx.closePath(); ctx.stroke();
  ctx.strokeStyle = '#565b6b'; ctx.lineWidth = 5;
  ctx.stroke();
  // Start tick.
  ctx.fillStyle = '#fff';
  ctx.fillRect(mx(SAMPLES[0].x) - 2, my(SAMPLES[0].y) - 7, 4, 14);
  for (const k of g.karts) {
    if (k.isPlayer) continue;
    ctx.fillStyle = k.colour;
    ctx.beginPath(); ctx.arc(mx(k.x), my(k.y), 5.5, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.lineWidth = 1.4; ctx.stroke();
  }
  const p = g.player;
  ctx.fillStyle = '#ff3b30';
  ctx.beginPath(); ctx.arc(mx(p.x), my(p.y), 8, 0, 7); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.6; ctx.stroke();
  ctx.restore();
}

export function drawCountdown(ctx, n) {
  ctx.save();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const label = n > 0 ? String(n) : 'GO!';
  ctx.font = 'bold 150px Trebuchet MS, sans-serif';
  ctx.lineWidth = 16; ctx.strokeStyle = 'rgba(26,20,40,.88)';
  ctx.strokeText(label, VIEW_W / 2, VIEW_H / 2 - 30);
  ctx.fillStyle = n > 0 ? '#ffd23f' : '#7dff8a';
  ctx.fillText(label, VIEW_W / 2, VIEW_H / 2 - 30);
  ctx.font = 'bold 24px Trebuchet MS, sans-serif';
  ctx.fillStyle = '#fff4dc';
  ctx.fillText(n > 0 ? 'siap-siap… tahan ↑ buat start mulus' : 'GAS! kejar gerobak di depan!', VIEW_W / 2, VIEW_H / 2 + 66);
  ctx.restore();
}

export function drawTitle(ctx, g) {
  ctx.save();
  ctx.fillStyle = 'rgba(30,16,38,.42)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawBanner(ctx, 'BALAP GEROBAK PASAR', 'balapan fajar keliling pasar · 3 lap · 8 gerobak');
  const w = 660, x = (VIEW_W - w) / 2, y = 420;
  panel(ctx, x, y, w, 238);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 23px Trebuchet MS, sans-serif';
  ctx.fillText('Kamu start dari POS 8/8 — salip semua gerobak rival!', VIEW_W / 2, y + 40);
  ctx.font = '19px Trebuchet MS, sans-serif';
  ctx.fillStyle = '#ffe9c4';
  const lines = [
    '↑ / W gas · ← → / A D setir · ↓ / S rem & mundur',
    'SHIFT drift di tikungan, lepas buat boost · SPASI pakai item',
    'Peti emas: cabai boost, kulit pisang, kelapa, payung perisai',
    'Keluar aspal ke batu pasar = pelan. R respawn · P jeda',
  ];
  lines.forEach((s, i) => ctx.fillText(s, VIEW_W / 2, y + 84 + i * 32));
  const pulse = 0.75 + Math.sin(g.time * 4.5) * 0.25;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#7dff8a';
  ctx.font = 'bold 30px Trebuchet MS, sans-serif';
  ctx.fillText('▶  TEKAN ENTER / KLIK BUAT BALAPAN', VIEW_W / 2, y + 206);
  ctx.restore();
}

export function drawFinish(ctx, g) {
  ctx.save();
  ctx.fillStyle = 'rgba(30,16,38,.30)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawBanner(ctx, `FINISH — POS ${g.finalPos}`, g.finalPos === 1 ? 'JUARA PASAR! gerobakmu paling kencang 🏆' : 'balapan selesai — coba lagi buat rebut podium!');
  const w = 560, x = (VIEW_W - w) / 2, y = 330;
  panel(ctx, x, y, w, 252);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 30px Trebuchet MS, sans-serif';
  ctx.fillText('HASIL AKHIR', VIEW_W / 2, y + 38);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 24px Trebuchet MS, sans-serif';
  ctx.fillText(`Waktu total  ${fmtTime(g.raceTime)}`, VIEW_W / 2, y + 88);
  ctx.fillText(`Lap terbaik  ${fmtTime(g.bestLap)}`, VIEW_W / 2, y + 126);
  ctx.fillStyle = '#ffe9c4';
  ctx.font = '19px Trebuchet MS, sans-serif';
  const podium = g.standings.slice(0, 3).map((k, i) => `${i + 1}. ${k.name}`).join('   ·   ');
  ctx.fillText(podium, VIEW_W / 2, y + 170);
  const pulse = 0.75 + Math.sin(g.time * 4.5) * 0.25;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#7dff8a';
  ctx.font = 'bold 26px Trebuchet MS, sans-serif';
  ctx.fillText('ENTER / KLIK — BALAPAN LAGI', VIEW_W / 2, y + 218);
  ctx.restore();
}

export function drawPause(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(30,16,38,.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 72px Trebuchet MS, sans-serif';
  ctx.fillText('JEDA', VIEW_W / 2, VIEW_H / 2 - 30);
  ctx.fillStyle = '#fff4dc';
  ctx.font = 'bold 23px Trebuchet MS, sans-serif';
  ctx.fillText('P / ESC lanjut · ENTER mulai ulang balapan', VIEW_W / 2, VIEW_H / 2 + 34);
  ctx.restore();
}
