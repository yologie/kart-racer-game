// draw.js — dynamic sprites drawn in code: the eight market carts with their
// drivers, floating item crates, dropped banana peels, coconut shells, drift
// smoke and finish confetti. Everything is vector shapes; no image assets.

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// One racer: a wooden market cart with a little engine, striped canopy and driver.
// `k` carries x, y, ang, colour, accent, number, name, spin/flash timers.
export function drawKart(ctx, k, time) {
  ctx.save();
  ctx.translate(k.x, k.y);
  // Soft shadow stays on the ground even while the cart spins.
  ctx.fillStyle = 'rgba(40,20,30,.34)';
  ctx.beginPath(); ctx.ellipse(5, 9, 40, 27, k.ang, 0, 7); ctx.fill();
  ctx.rotate(k.ang + (k.spinT > 0 ? Math.sin(k.spinT * 22) * 0.9 * k.spinT : 0));
  const bob = Math.sin(time * 18 + k.number * 2.1) * (k.speed > 30 ? 1.1 : 0.3);
  ctx.translate(0, bob * 0.4);

  // Wheels with pale hubs.
  for (const [wx, wy] of [[24, -25], [24, 25], [-26, -26], [-26, 26]]) {
    ctx.fillStyle = '#23232c';
    rr(ctx, wx - 10, wy - 6.5, 20, 13, 5); ctx.fill();
    ctx.fillStyle = '#cfd4dc';
    ctx.beginPath(); ctx.arc(wx, wy, 3.6, 0, 7); ctx.fill();
  }
  // Wooden cart bed with plank lines.
  ctx.fillStyle = '#8a5a33'; rr(ctx, -38, -27, 78, 54, 9); ctx.fill();
  ctx.strokeStyle = '#5d3a1e'; ctx.lineWidth = 2.4; rr(ctx, -38, -27, 78, 54, 9); ctx.stroke();
  ctx.strokeStyle = 'rgba(93,58,30,.55)'; ctx.lineWidth = 1.6;
  for (const py of [-18, -9, 0, 9, 18]) {
    ctx.beginPath(); ctx.moveTo(-35, py); ctx.lineTo(37, py); ctx.stroke();
  }
  // Painted side panels in the racer's colour, with the race number.
  ctx.fillStyle = k.colour;
  rr(ctx, -38, -27, 78, 13, 6); ctx.fill();
  rr(ctx, -38, 14, 78, 13, 6); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.92)';
  ctx.font = 'bold 12px Trebuchet MS, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(k.number), 0, -20.5);
  ctx.fillText(String(k.number), 0, 20.5);
  // Crates of produce riding in the back.
  for (const [cx, cy, col] of [[-27, -11, '#f5821f'], [-27, 8, '#e23b3b'], [-13, -2, '#7ac74f']]) {
    ctx.fillStyle = '#a06a3b'; rr(ctx, cx - 8, cy - 8, 16, 16, 3); ctx.fill();
    ctx.fillStyle = col;
    for (const [ox, oy] of [[-4, -4], [4, -4], [-4, 4], [4, 4], [0, 0]]) {
      ctx.beginPath(); ctx.arc(cx + ox, cy + oy, 3.6, 0, 7); ctx.fill();
    }
  }
  // Little engine block + exhaust at the very back.
  ctx.fillStyle = '#3a3f4a'; rr(ctx, -46, -11, 12, 22, 3); ctx.fill();
  ctx.fillStyle = '#c8ccd4'; ctx.beginPath(); ctx.arc(-40, 0, 4.5, 0, 7); ctx.fill();
  ctx.fillStyle = '#23232c'; ctx.fillRect(-52, -3, 7, 6);
  // Striped canopy over the driver.
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i % 2 ? '#fdf3e0' : k.colour;
    ctx.fillRect(-2 + i * 8.4, -24, 8.4, 48);
  }
  ctx.strokeStyle = 'rgba(60,35,15,.55)'; ctx.lineWidth = 2;
  ctx.strokeRect(-2, -24, 42, 48);
  ctx.fillStyle = k.accent;
  for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(2 + i * 8.4, 24, 4.2, 0, Math.PI); ctx.fill(); }
  // Driver: shoulders, head, cap in the accent colour, hands on the tiller.
  ctx.fillStyle = k.accent;
  ctx.beginPath(); ctx.ellipse(14, 0, 13, 15, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = k.skin; ctx.lineWidth = 5.5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(18, -11); ctx.lineTo(34, -7); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(18, 11); ctx.lineTo(34, 7); ctx.stroke();
  ctx.fillStyle = k.skin;
  ctx.beginPath(); ctx.arc(16, 0, 10.5, 0, 7); ctx.fill();
  ctx.fillStyle = k.colour;
  ctx.beginPath(); ctx.arc(14.5, 0, 10.5, Math.PI * 0.62, Math.PI * 1.38); ctx.fill();
  ctx.fillRect(20, -10.5, 9, 21);
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(21, -4, 2.1, 0, 7); ctx.arc(21, 4, 2.1, 0, 7); ctx.fill();
  ctx.fillStyle = '#23232c';
  ctx.beginPath(); ctx.arc(21.8, -4, 1.1, 0, 7); ctx.arc(21.8, 4, 1.1, 0, 7); ctx.fill();
  // Steering tiller bar.
  ctx.strokeStyle = '#5d3a1e'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(35, -10); ctx.lineTo(35, 10); ctx.stroke();

  if (k.flashT > 0) {
    ctx.fillStyle = `rgba(255,255,255,${Math.min(0.75, k.flashT * 2)})`;
    rr(ctx, -40, -29, 82, 58, 10); ctx.fill();
  }
  ctx.restore();

  // Shield umbrella: a translucent dome over the whole cart.
  if (k.shieldT > 0) {
    ctx.save(); ctx.translate(k.x, k.y);
    const pulse = 1 + Math.sin(time * 6) * 0.04;
    ctx.fillStyle = 'rgba(90,200,255,.20)';
    ctx.beginPath(); ctx.arc(0, 0, 56 * pulse, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(140,225,255,.9)'; ctx.lineWidth = 3;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + time * 0.8;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 14, Math.sin(a) * 14);
      ctx.lineTo(Math.cos(a) * 56 * pulse, Math.sin(a) * 56 * pulse);
      ctx.stroke();
    }
    ctx.restore();
  }
}

// Name plate above a cart; the player's is bigger with a bouncing arrow.
export function drawNamePlate(ctx, k, time) {
  ctx.save();
  ctx.font = k.isPlayer ? 'bold 17px Trebuchet MS, sans-serif' : 'bold 13px Trebuchet MS, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const w = ctx.measureText(k.name).width + 18;
  const y = k.y - 58;
  ctx.fillStyle = k.isPlayer ? 'rgba(214,58,48,.92)' : 'rgba(30,26,44,.72)';
  rr(ctx, k.x - w / 2, y - 11, w, 22, 11); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.fillText(k.name, k.x, y + 0.5);
  if (k.isPlayer) {
    const bounce = Math.abs(Math.sin(time * 4.2)) * 7;
    ctx.fillStyle = '#ffd23f';
    ctx.strokeStyle = 'rgba(90,50,0,.6)'; ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(k.x - 11, y - 26 - bounce);
    ctx.lineTo(k.x + 11, y - 26 - bounce);
    ctx.lineTo(k.x, y - 12 - bounce);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

// A floating item crate: golden box, question mark, gentle bob and glow.
export function drawItemBox(ctx, box, time) {
  if (!box.active) return;
  const bob = Math.sin(time * 3.4 + box.phase) * 5;
  ctx.save(); ctx.translate(box.x, box.y + bob);
  ctx.fillStyle = 'rgba(40,20,30,.30)';
  ctx.beginPath(); ctx.ellipse(0, 26 - bob, 24, 9, 0, 0, 7); ctx.fill();
  const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 46);
  g.addColorStop(0, 'rgba(255,205,70,.55)'); g.addColorStop(1, 'rgba(255,205,70,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 46, 0, 7); ctx.fill();
  ctx.rotate(Math.sin(time * 2.2 + box.phase) * 0.16);
  const face = ctx.createLinearGradient(-22, -22, 22, 22);
  face.addColorStop(0, '#ffe08a'); face.addColorStop(0.55, '#ffb52e'); face.addColorStop(1, '#f08c1a');
  ctx.fillStyle = face; rr(ctx, -23, -23, 46, 46, 9); ctx.fill();
  ctx.strokeStyle = '#a85e08'; ctx.lineWidth = 3; rr(ctx, -23, -23, 46, 46, 9); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-23, 0); ctx.lineTo(23, 0); ctx.moveTo(0, -23); ctx.lineTo(0, 23); ctx.stroke();
  ctx.fillStyle = '#7a3c00';
  ctx.font = 'bold 34px Trebuchet MS, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('?', 0, 2);
  ctx.restore();
}

export function drawBanana(ctx, b, time) {
  ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.ang);
  ctx.fillStyle = 'rgba(40,20,30,.3)';
  ctx.beginPath(); ctx.ellipse(2, 4, 17, 9, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 6.5; ctx.lineCap = 'round';
  for (const a of [-0.9, -0.3, 0.35, 0.95]) {
    ctx.beginPath(); ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(Math.cos(a) * 13, Math.sin(a) * 13, Math.cos(a) * 19, Math.sin(a) * 19 + 3);
    ctx.stroke();
  }
  ctx.fillStyle = '#8a6d1f'; ctx.beginPath(); ctx.arc(0, 0, 4.2, 0, 7); ctx.fill();
  if (Math.sin(time * 5 + b.x) > 0.55) {
    ctx.fillStyle = 'rgba(255,255,255,.9)';
    ctx.beginPath(); ctx.arc(13, -11, 2.4, 0, 7); ctx.fill();
  }
  ctx.restore();
}

export function drawCoconut(ctx, c) {
  ctx.save(); ctx.translate(c.x, c.y);
  ctx.fillStyle = 'rgba(40,20,30,.32)';
  ctx.beginPath(); ctx.ellipse(3, 7, 15, 8, 0, 0, 7); ctx.fill();
  const g = ctx.createRadialGradient(-5, -6, 2, 0, 0, 17);
  g.addColorStop(0, '#a9713f'); g.addColorStop(1, '#5d3a1e');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 15, 0, 7); ctx.fill();
  ctx.fillStyle = '#3c2512';
  for (const [ox, oy] of [[-4, -3], [4, -3], [0, 3]]) {
    ctx.beginPath(); ctx.arc(ox, oy, 2.6, 0, 7); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
  const back = Math.atan2(-c.vy, -c.vx);
  for (const off of [-9, 0, 9]) {
    ctx.beginPath();
    ctx.moveTo(Math.cos(back) * 18 - Math.sin(back) * off, Math.sin(back) * 18 + Math.cos(back) * off);
    ctx.lineTo(Math.cos(back) * 34 - Math.sin(back) * off, Math.sin(back) * 34 + Math.cos(back) * off);
    ctx.stroke();
  }
  ctx.restore();
}

// Item icons, shared by the HUD slot and floating pickup labels.
export function drawItemIcon(ctx, item, x, y, size) {
  ctx.save(); ctx.translate(x, y);
  const s = size / 44; ctx.scale(s, s);
  if (item === 'chili') {
    ctx.rotate(0.5);
    ctx.fillStyle = '#e23b2e';
    ctx.beginPath();
    ctx.moveTo(-4, -16);
    ctx.quadraticCurveTo(16, -8, 12, 10);
    ctx.quadraticCurveTo(9, 22, -6, 20);
    ctx.quadraticCurveTo(4, 8, -2, -4);
    ctx.quadraticCurveTo(-6, -12, -4, -16);
    ctx.fill();
    ctx.strokeStyle = '#2e8b57'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-4, -15); ctx.quadraticCurveTo(-2, -23, 6, -24); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.5)';
    ctx.beginPath(); ctx.ellipse(3, 2, 3.4, 8, 0.35, 0, 7); ctx.fill();
  } else if (item === 'banana') {
    ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 8; ctx.lineCap = 'round';
    for (const a of [-2.2, -1.55, -0.9]) {
      ctx.beginPath(); ctx.moveTo(0, 8);
      ctx.quadraticCurveTo(Math.cos(a) * 15, 8 + Math.sin(a) * 15, Math.cos(a) * 21, 8 + Math.sin(a) * 21);
      ctx.stroke();
    }
    ctx.fillStyle = '#8a6d1f'; ctx.beginPath(); ctx.arc(0, 8, 5, 0, 7); ctx.fill();
  } else if (item === 'coconut') {
    const g = ctx.createRadialGradient(-6, -7, 2, 0, 0, 20);
    g.addColorStop(0, '#a9713f'); g.addColorStop(1, '#5d3a1e');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 18, 0, 7); ctx.fill();
    ctx.fillStyle = '#3c2512';
    for (const [ox, oy] of [[-5, -4], [5, -4], [0, 4]]) {
      ctx.beginPath(); ctx.arc(ox, oy, 3.2, 0, 7); ctx.fill();
    }
  } else if (item === 'shield') {
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i % 2 ? '#fdf3e0' : '#2f7fc4';
      ctx.beginPath(); ctx.moveTo(0, 2);
      ctx.arc(0, 2, 21, Math.PI + (i / 8) * Math.PI, Math.PI + ((i + 1) / 8) * Math.PI);
      ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = '#5d3a1e'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, -19); ctx.lineTo(0, 14);
    ctx.quadraticCurveTo(0, 21, 7, 20); ctx.stroke();
  }
  ctx.restore();
}

export const ITEM_LABEL = {
  chili: 'CABAI BOOST',
  banana: 'KULIT PISANG',
  coconut: 'KELAPA',
  shield: 'PAYUNG PERISAI',
};

// Particles: smoke, sparks, splash of confetti. One pooled array in main.
export function drawParticles(ctx, particles) {
  for (const p of particles) {
    const a = Math.max(0, p.life / p.maxLife);
    if (p.kind === 'confetti') {
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.globalAlpha = Math.min(1, a * 1.6);
      ctx.fillStyle = p.colour;
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      ctx.restore();
    } else if (p.kind === 'smoke') {
      ctx.globalAlpha = a * 0.4;
      ctx.fillStyle = p.colour;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1.6 - a * 0.6), 0, 7); ctx.fill();
      ctx.globalAlpha = 1;
    } else {
      ctx.globalAlpha = a;
      ctx.fillStyle = p.colour;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, 7); ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
}
