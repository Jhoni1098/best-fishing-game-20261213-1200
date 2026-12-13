// Canvas renderer: a painted dawn-to-dusk pier scene. Everything is drawn
// with paths and gradients — no image files — so the game is fully offline.
import { W, H, WATER_Y, PIER_Y, DAY_SECONDS } from './world.js';
import { SPECIES, ZONES, RARITY_COLOR, UPGRADES, upgradeCost } from './species.js';

const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
function lerp(a, b, t) { return a + (b - a) * t; }
function mix(c1, c2, t) {
  const p = c => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
  const a = p(c1), b = p(c2);
  return `rgb(${a.map((v, i) => Math.round(lerp(v, b[i], t))).join(',')})`;
}
function skyAt(frac) {
  // dawn -> midday -> golden dusk -> lantern night
  const stops = [
    { at: 0, top: '#2b3a67', mid: '#e88ca0', low: '#ffd9a0', water1: '#2e6f8e', water2: '#123a56' },
    { at: 0.35, top: '#3a7bd5', mid: '#8ec9e8', low: '#eaf6ff', water1: '#2f8fae', water2: '#14425e' },
    { at: 0.72, top: '#3b4a8a', mid: '#e07856', low: '#ffc46b', water1: '#2a6a8a', water2: '#102f4a' },
    { at: 1, top: '#101a3d', mid: '#3a3f6e', low: '#8a5a7a', water1: '#1c4a66', water2: '#081c30' },
  ];
  let i = 0;
  while (i < stops.length - 2 && frac > stops[i + 1].at) i++;
  const a = stops[i], b = stops[i + 1], t = Math.max(0, Math.min(1, (frac - a.at) / (b.at - a.at)));
  const out = {};
  for (const k of ['top', 'mid', 'low', 'water1', 'water2']) out[k] = mix(a[k], b[k], t);
  return out;
}
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function text(ctx, s, x, y, size, color, align = 'left', weight = 700) {
  ctx.font = `${weight} ${size}px ${FONT}`; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = color; ctx.fillText(s, x, y);
}
export function drawFish(ctx, x, y, size, sp, dir = 1, alpha = 1, tilt = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(tilt); ctx.scale(dir, 1); ctx.globalAlpha = alpha;
  const L = size, Hh = size * (sp.eel ? 0.2 : 0.38);
  if (sp.glow) {
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, L * 0.9);
    g.addColorStop(0, 'rgba(255,215,106,0.5)'); g.addColorStop(1, 'rgba(255,215,106,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, L * 0.9, 0, 6.29); ctx.fill();
  }
  // tail
  ctx.fillStyle = sp.fin;
  ctx.beginPath(); ctx.moveTo(-L * 0.42, 0); ctx.lineTo(-L * 0.72, -Hh * 0.75); ctx.lineTo(-L * 0.66, 0); ctx.lineTo(-L * 0.72, Hh * 0.75); ctx.closePath(); ctx.fill();
  // body
  const grad = ctx.createLinearGradient(0, -Hh, 0, Hh);
  grad.addColorStop(0, sp.body); grad.addColorStop(1, sp.belly);
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.ellipse(0, 0, L * 0.5, Hh * 0.62, 0, 0, 6.29); ctx.fill();
  // dorsal + side fin
  ctx.fillStyle = sp.fin;
  ctx.beginPath(); ctx.moveTo(-L * 0.1, -Hh * 0.55); ctx.quadraticCurveTo(L * 0.08, -Hh * 1.05, L * 0.24, -Hh * 0.5); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.ellipse(L * 0.05, Hh * 0.28, L * 0.16, Hh * 0.2, 0.6, 0, 6.29); ctx.fill();
  if (sp.spots) {
    ctx.fillStyle = sp.spots;
    for (const [sx, sy, sr] of [[-0.25, -0.15, 0.1], [0.02, 0.12, 0.13], [0.24, -0.2, 0.09], [-0.05, -0.32, 0.07]]) {
      ctx.beginPath(); ctx.arc(sx * L, sy * L, sr * L * 0.55, 0, 6.29); ctx.fill();
    }
  }
  // gill + eye + mouth
  ctx.strokeStyle = 'rgba(20,40,60,0.35)'; ctx.lineWidth = Math.max(1.5, L * 0.02);
  ctx.beginPath(); ctx.arc(L * 0.22, 0, Hh * 0.5, -1.1, 1.1); ctx.stroke();
  ctx.fillStyle = '#10222e'; ctx.beginPath(); ctx.arc(L * 0.34, -Hh * 0.18, Math.max(2, L * 0.045), 0, 6.29); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(L * 0.355, -Hh * 0.24, Math.max(1, L * 0.018), 0, 6.29); ctx.fill();
  ctx.strokeStyle = 'rgba(20,40,60,0.5)';
  ctx.beginPath(); ctx.arc(L * 0.47, Hh * 0.1, L * 0.06, 2.6, 4.4); ctx.stroke();
  if (sp.whiskers) {
    ctx.strokeStyle = sp.belly; ctx.lineWidth = 2;
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(L * 0.45, Hh * 0.15); ctx.quadraticCurveTo(L * 0.68, Hh * (0.15 + 0.3 * s), L * 0.8, Hh * (0.3 + 0.45 * s)); ctx.stroke(); }
  }
  if (sp.glow) { // lantern lure
    ctx.strokeStyle = sp.fin; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(L * 0.3, -Hh * 0.5); ctx.quadraticCurveTo(L * 0.55, -Hh * 1.15, L * 0.68, -Hh * 0.95); ctx.stroke();
    ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.arc(L * 0.68, -Hh * 0.95, L * 0.09, 0, 6.29); ctx.fill();
  }
  ctx.restore();
}

function drawScene(ctx, w) {
  const frac = w.dayFrac(), sky = skyAt(frac), t = w.time;
  const g = ctx.createLinearGradient(0, 0, 0, WATER_Y);
  g.addColorStop(0, sky.top); g.addColorStop(0.62, sky.mid); g.addColorStop(1, sky.low);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, WATER_Y + 2);
  // stars fade in at dusk
  if (frac > 0.62) {
    ctx.fillStyle = `rgba(255,255,255,${(frac - 0.62) * 2})`;
    for (let i = 0; i < 70; i++) {
      const x = (i * 173.3) % W, y = (i * 97.7) % 240;
      ctx.fillRect(x, y, 2, 2);
    }
  }
  // sun arc
  const sunX = lerp(170, 1110, frac), sunY = 330 - Math.sin(frac * Math.PI) * 240;
  const sg = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 130);
  sg.addColorStop(0, 'rgba(255,236,170,0.95)'); sg.addColorStop(0.25, 'rgba(255,205,110,0.55)'); sg.addColorStop(1, 'rgba(255,205,110,0)');
  ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(sunX, sunY, 130, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(sunX, sunY, 30, 0, 6.29); ctx.fill();
  // clouds
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (let i = 0; i < 5; i++) {
    const cx = ((i * 300 + t * (4 + i * 2)) % (W + 260)) - 130, cy = 56 + i * 38;
    for (const [ox, oy, r] of [[0, 0, 34], [36, 6, 26], [-38, 8, 24], [8, -14, 24]]) {
      ctx.beginPath(); ctx.ellipse(cx + ox, cy + oy, r * 1.5, r * 0.55, 0, 0, 6.29); ctx.fill();
    }
  }
  // far hills + lighthouse point
  ctx.fillStyle = mix('#4a6b8a', '#1c2a4a', frac * 0.7);
  ctx.beginPath(); ctx.moveTo(0, WATER_Y);
  ctx.lineTo(0, 330); ctx.quadraticCurveTo(220, 250, 430, 322); ctx.quadraticCurveTo(640, 380, 860, 318);
  ctx.quadraticCurveTo(1080, 262, 1280, 336); ctx.lineTo(1280, WATER_Y); ctx.closePath(); ctx.fill();
  ctx.fillStyle = mix('#33506e', '#141f38', frac * 0.7);
  ctx.beginPath(); ctx.moveTo(0, WATER_Y); ctx.lineTo(0, 372); ctx.quadraticCurveTo(320, 322, 620, 372);
  ctx.quadraticCurveTo(940, 410, 1280, 366); ctx.lineTo(1280, WATER_Y); ctx.closePath(); ctx.fill();
  // lighthouse
  ctx.fillStyle = '#e8e2d4'; ctx.fillRect(1158, 268, 26, 96);
  ctx.fillStyle = '#c94f42'; ctx.fillRect(1158, 292, 26, 16); ctx.fillRect(1158, 330, 26, 16);
  ctx.fillStyle = '#2c3444'; ctx.fillRect(1152, 252, 38, 18);
  if (frac > 0.55) {
    const beam = ctx.createLinearGradient(1171, 261, 760, 340);
    beam.addColorStop(0, 'rgba(255,240,180,0.5)'); beam.addColorStop(1, 'rgba(255,240,180,0)');
    ctx.fillStyle = beam;
    ctx.beginPath(); ctx.moveTo(1171, 255); ctx.lineTo(740, 318 + Math.sin(t * 0.5) * 26); ctx.lineTo(740, 372 + Math.sin(t * 0.5) * 26); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.arc(1171, 261, 7, 0, 6.29); ctx.fill();
  // birds
  ctx.strokeStyle = 'rgba(30,45,70,0.8)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const bx = ((i * 340 + t * 26) % (W + 120)) - 60, by = 92 + i * 30 + Math.sin(t * 2 + i) * 6, flap = Math.sin(t * 7 + i * 2) * 6;
    ctx.beginPath(); ctx.moveTo(bx - 13, by + flap); ctx.quadraticCurveTo(bx - 4, by - 5, bx, by);
    ctx.quadraticCurveTo(bx + 4, by - 5, bx + 13, by + flap); ctx.stroke();
  }
  // water body
  const wg = ctx.createLinearGradient(0, WATER_Y, 0, H);
  wg.addColorStop(0, sky.water1); wg.addColorStop(1, sky.water2);
  ctx.fillStyle = wg; ctx.fillRect(0, WATER_Y, W, H - WATER_Y);
  // depth zone bands + labels (right edge, readable)
  ZONES.forEach((z, i) => {
    const y = WATER_Y + 8 + i * 96;
    ctx.fillStyle = z.tint; ctx.fillRect(400, y, W - 400, 96);
    text(ctx, `${z.name} ${z.depth}`, 1268, y + 20, 15, 'rgba(230,246,255,0.75)', 'right', 600);
  });
  for (const x of [660, 960]) { // zone boundary markers on the surface
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.setLineDash([5, 7]); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x, WATER_Y + 4); ctx.lineTo(x, H - 26); ctx.stroke(); ctx.setLineDash([]);
  }
  // sun glitter path
  ctx.fillStyle = 'rgba(255,230,160,0.35)';
  for (let i = 0; i < 46; i++) {
    const gy = WATER_Y + 8 + (i * 37.7) % 270, spread = 26 + (gy - WATER_Y) * 0.55;
    const gx = sunX + Math.sin(i * 12.9 + t * 1.7) * spread;
    ctx.fillRect(gx, gy, 14 + (i % 4) * 7, 2.6);
  }
  // ambient fish (underwater, slightly translucent)
  for (const f of w.ambient) {
    const bob = Math.sin(f.phase) * 3;
    drawFish(ctx, f.x, f.y + bob, f.size * 1.45, f.species, f.dir, 0.42);
  }
  // surface waves
  for (let row = 0; row < 4; row++) {
    ctx.strokeStyle = `rgba(255,255,255,${0.34 - row * 0.06})`; ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 16) {
      const y = WATER_Y + 3 + row * 17 + Math.sin(x * 0.02 + t * (1.6 + row * 0.3) + row * 2) * 3.2;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // reeds at the left bank
  ctx.strokeStyle = '#2e6b4f'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    const x = 18 + i * 13, sway = Math.sin(t * 1.3 + i) * 7;
    ctx.beginPath(); ctx.moveTo(x, WATER_Y + 66); ctx.quadraticCurveTo(x + sway, WATER_Y - 10, x + sway * 1.7, WATER_Y - 62 - (i % 3) * 16); ctx.stroke();
    ctx.fillStyle = '#7a5230'; ctx.fillRect(x + sway * 1.7 - 3, WATER_Y - 84 - (i % 3) * 16, 6, 24);
  }
  drawPier(ctx, w);
}

function drawPier(ctx, w) {
  const t = w.time;
  // posts
  ctx.fillStyle = '#4a3626';
  for (const x of [70, 190, 310, 415]) ctx.fillRect(x, PIER_Y + 8, 17, 150);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  for (const x of [70, 190, 310, 415]) ctx.fillRect(x, WATER_Y + 40, 17, 118);
  // planks
  for (let i = 0; i < 9; i++) {
    ctx.fillStyle = i % 2 ? '#8a6844' : '#7a5a3a';
    ctx.fillRect(28 + i * 47, PIER_Y, 45, 15);
  }
  ctx.fillStyle = '#5d422c'; ctx.fillRect(24, PIER_Y + 15, 432, 9);
  // lantern posts (glow grows with lantern upgrade + dusk)
  for (const x of [52, 432]) {
    ctx.fillStyle = '#3a2c1e'; ctx.fillRect(x, PIER_Y - 92, 7, 92);
    const glow = 0.25 + w.dayFrac() * 0.75 + w.upgrades.lantern * 0.12;
    const g = ctx.createRadialGradient(x + 3, PIER_Y - 100, 2, x + 3, PIER_Y - 100, 74);
    g.addColorStop(0, `rgba(255,205,110,${0.75 * glow})`); g.addColorStop(1, 'rgba(255,205,110,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x + 3, PIER_Y - 100, 74, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#ffd76a'; rr(ctx, x - 6, PIER_Y - 112, 19, 24, 4); ctx.fill();
    ctx.strokeStyle = '#3a2c1e'; ctx.lineWidth = 2.4; rr(ctx, x - 6, PIER_Y - 112, 19, 24, 4); ctx.stroke();
  }
  // creel basket + tackle box beside the fisher
  const cx = w.fisherX - 62;
  ctx.fillStyle = '#a97c50'; ctx.beginPath();
  ctx.moveTo(cx - 26, PIER_Y); ctx.lineTo(cx - 19, PIER_Y - 34); ctx.lineTo(cx + 19, PIER_Y - 34); ctx.lineTo(cx + 26, PIER_Y); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#7a5535'; ctx.lineWidth = 2;
  for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(cx - 24 + i * 2, PIER_Y - i * 9); ctx.lineTo(cx + 24 - i * 2, PIER_Y - i * 9); ctx.stroke(); }
  if (w.creel.length) drawFish(ctx, cx, PIER_Y - 40, 52, w.creel[w.creel.length - 1].species, 1, 1, -0.25);
  ctx.fillStyle = '#b5453a'; rr(ctx, w.fisherX + 44, PIER_Y - 24, 46, 24, 4); ctx.fill();
  ctx.fillStyle = '#e8e2d4'; ctx.fillRect(w.fisherX + 44, PIER_Y - 24, 46, 6);
  drawFisher(ctx, w);
  void t;
}

function drawFisher(ctx, w) {
  const x = w.fisherX, feet = PIER_Y, t = w.time;
  const lean = w.state === 'charge' ? -0.14 - w.power * 0.1 : w.state === 'reel' ? -0.1 + Math.sin(t * 9) * 0.03 : 0.03;
  ctx.save(); ctx.translate(x, feet); ctx.rotate(lean * 0.4);
  // legs + boots
  ctx.strokeStyle = '#33415c'; ctx.lineWidth = 13; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, -58); ctx.lineTo(-13, -4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(2, -58); ctx.lineTo(17, -4); ctx.stroke();
  ctx.fillStyle = '#22252e'; ctx.fillRect(-24, -8, 24, 8); ctx.fillRect(9, -8, 24, 8);
  // coat
  const coat = ctx.createLinearGradient(0, -128, 0, -50);
  coat.addColorStop(0, '#e0a458'); coat.addColorStop(1, '#b97a35');
  ctx.fillStyle = coat;
  ctx.beginPath(); ctx.moveTo(-17, -52); ctx.quadraticCurveTo(-21, -104, -11, -122);
  ctx.lineTo(15, -122); ctx.quadraticCurveTo(23, -96, 18, -52); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#8a5a24'; ctx.fillRect(-18, -66, 37, 7);
  // scarf
  ctx.fillStyle = '#c94f42'; ctx.fillRect(-9, -128, 24, 11);
  ctx.beginPath(); ctx.moveTo(-8, -118); ctx.lineTo(-22 + Math.sin(t * 3) * 3, -92); ctx.lineTo(-11, -90); ctx.closePath(); ctx.fill();
  // head + hat
  ctx.fillStyle = '#e8b48c'; ctx.beginPath(); ctx.arc(3, -140, 15, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#5d422c'; ctx.beginPath(); ctx.ellipse(3, -152, 26, 7, 0, 0, 6.29); ctx.fill();
  ctx.fillRect(-11, -170, 28, 19);
  ctx.fillStyle = '#c94f42'; ctx.fillRect(-11, -157, 28, 6);
  ctx.fillStyle = '#22252e'; ctx.beginPath(); ctx.arc(11, -140, 2.4, 0, 6.29); ctx.fill();
  // arms to the rod grip
  const grip = { x: 46, y: -96 };
  ctx.strokeStyle = '#c98a42'; ctx.lineWidth = 11;
  ctx.beginPath(); ctx.moveTo(8, -112); ctx.quadraticCurveTo(30, -104, grip.x, grip.y); ctx.stroke();
  ctx.strokeStyle = '#b97a35';
  ctx.beginPath(); ctx.moveTo(4, -104); ctx.quadraticCurveTo(24, -92, grip.x - 6, grip.y + 9); ctx.stroke();
  ctx.fillStyle = '#e8b48c'; ctx.beginPath(); ctx.arc(grip.x, grip.y, 6, 0, 6.29); ctx.fill();
  // rod: bends with charge / tension
  const bend = w.state === 'charge' ? w.power * 46 : w.state === 'reel' ? w.reel.tension * 0.55 : w.state === 'wait' || w.state === 'bite' ? 12 : 4;
  const tipX = 118, tipY = -128 + bend * 0.55;
  ctx.strokeStyle = '#4a3626'; ctx.lineWidth = 4.6;
  ctx.beginPath(); ctx.moveTo(grip.x - 14, grip.y + 13);
  ctx.quadraticCurveTo(88, -122 + bend * 0.25, tipX, tipY); ctx.stroke();
  ctx.fillStyle = '#c9ced6'; ctx.beginPath(); ctx.arc(grip.x - 2, grip.y + 15, 8, 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#7a828e'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(grip.x - 2, grip.y + 15, 8, 0, 6.29); ctx.stroke();
  ctx.restore();
  w._rodTipDrawn = { x: x + 118, y: PIER_Y - 128 + bend * 0.55 };
}

function drawLineAndBobber(ctx, w) {
  const tip = w._rodTipDrawn || w.rodTip();
  const t = w.time;
  if (w.state === 'aim' || w.state === 'charge') {
    // aim marker + dotted preview arc
    const ax = w.aimX();
    ctx.strokeStyle = 'rgba(255,215,106,0.95)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(ax, WATER_Y + 8, 17 + Math.sin(t * 5) * 3, 0, 6.29); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(ax - 24, WATER_Y + 8); ctx.lineTo(ax + 24, WATER_Y + 8); ctx.stroke();
    text(ctx, ['Shallows', 'Midwater', 'The Deep'][w.zoneForX(ax)], ax, WATER_Y - 24, 17, '#ffe9a8', 'center');
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    for (let i = 1; i < 16; i++) {
      const f = i / 16;
      const px = tip.x + (ax - tip.x) * f, py = tip.y + (WATER_Y + 8 - tip.y) * f - Math.sin(f * Math.PI) * 150;
      ctx.beginPath(); ctx.arc(px, py, 3.6, 0, 6.29); ctx.fill();
    }
    // hanging lure from the tip
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(tip.x, tip.y); ctx.lineTo(tip.x + 4, tip.y + 44); ctx.stroke();
    ctx.fillStyle = '#e64b35'; ctx.beginPath(); ctx.arc(tip.x + 4, tip.y + 50, 7, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(tip.x + 4, tip.y + 55, 7, 0, 3.14); ctx.fill();
    return;
  }
  if (w.state === 'title' || w.state === 'dayend') return;
  const hookedSize = (w.hooked || w.lastCatch) ? 74 + Math.min(110, Math.cbrt((w.hooked || w.lastCatch).kg) * 40) : 90;
  const target = w.state === 'reel' || w.state === 'catch'
    ? { x: w.state === 'catch' ? w.fisherX + 196 : w.fishX() - hookedSize * 0.46, y: w.state === 'catch' ? PIER_Y - 58 : w.fishY() }
    : { x: w.bobber.x, y: w.state === 'fly' ? w.bobber.y : WATER_Y + 6 + Math.sin(t * 3.2) * 3 + (w.nibbleT > 0 ? 9 : 0) + (w.state === 'bite' ? 15 : 0) };
  // the line: taut straight when reeling, gentle sag while waiting
  const sag = w.state === 'reel' ? 6 : 42;
  ctx.strokeStyle = w.state === 'reel' && w.reel.tension > 80 ? 'rgba(255,120,110,0.95)' : 'rgba(255,255,255,0.92)';
  ctx.lineWidth = w.state === 'reel' ? 2.6 : 2;
  ctx.beginPath(); ctx.moveTo(tip.x, tip.y);
  ctx.quadraticCurveTo((tip.x + target.x) / 2, Math.min(tip.y, target.y) + sag, target.x, target.y);
  ctx.stroke();
  if (w.state === 'fly' || w.state === 'wait' || w.state === 'bite') {
    // bobber
    ctx.fillStyle = '#e64b35'; ctx.beginPath(); ctx.arc(target.x, target.y - 3, 10, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(target.x, target.y - 3, 10, 0, Math.PI); ctx.fill();
    ctx.fillStyle = '#ffd76a'; ctx.fillRect(target.x - 2, target.y - 24, 4, 12);
    if (w.state === 'bite') {
      const pulse = 1 + Math.sin(t * 18) * 0.16;
      ctx.save(); ctx.translate(target.x, target.y - 66); ctx.scale(pulse, pulse);
      ctx.fillStyle = '#ffd76a'; ctx.beginPath(); ctx.arc(0, 0, 27, 0, 6.29); ctx.fill();
      ctx.strokeStyle = '#8a5a17'; ctx.lineWidth = 3.4; ctx.stroke();
      text(ctx, '!', 0, 2, 40, '#7a3b12', 'center', 900);
      ctx.restore();
      text(ctx, 'STRIKE!  SPACE / CLICK', target.x, target.y - 116, 22, '#ffffff', 'center', 900);
    } else if (w.nibbleT > 0) {
      text(ctx, '…nibble…', target.x, target.y - 52, 19, 'rgba(255,255,255,0.9)', 'center', 600);
    }
  }
  if ((w.state === 'reel' || w.state === 'catch') && (w.hooked || w.lastCatch)) {
    const c = w.hooked || w.lastCatch;
    const fx = w.state === 'catch' ? target.x + hookedSize * 0.3 : target.x + hookedSize * 0.46;
    drawFish(ctx, fx, target.y, hookedSize, c.species, -1, 1, w.state === 'reel' ? Math.sin(t * 10) * 0.22 : -0.3);
  }
  // ripples + splash particles
  for (const r of w.ripples) {
    ctx.strokeStyle = `rgba(255,255,255,${Math.max(0, r.a)})`; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.ellipse(r.x, WATER_Y + 7, r.r, r.r * 0.3, 0, 0, 6.29); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(230,248,255,0.95)';
  for (const p of w.particles) { ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.29); ctx.fill(); }
}

function panel(ctx, x, y, w, h, title) {
  ctx.fillStyle = 'rgba(10,24,40,0.88)'; rr(ctx, x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(255,215,106,0.55)'; ctx.lineWidth = 2; rr(ctx, x, y, w, h, 16); ctx.stroke();
  if (title) text(ctx, title, x + w / 2, y + 30, 26, '#ffe9a8', 'center', 800);
}
function button(w, ctx, x, y, bw, bh, label, action, enabled = true, accent = false) {
  ctx.fillStyle = enabled ? (accent ? '#e0a458' : 'rgba(255,255,255,0.13)') : 'rgba(255,255,255,0.05)';
  rr(ctx, x, y, bw, bh, 10); ctx.fill();
  ctx.strokeStyle = enabled ? 'rgba(255,215,106,0.7)' : 'rgba(255,255,255,0.18)'; ctx.lineWidth = 1.8;
  rr(ctx, x, y, bw, bh, 10); ctx.stroke();
  text(ctx, label, x + bw / 2, y + bh / 2 + 1, 18, enabled ? (accent ? '#2c1c08' : '#ffffff') : 'rgba(255,255,255,0.4)', 'center', 800);
  if (enabled) w._buttons.push({ x, y, w: bw, h: bh, action });
}

function drawHud(ctx, w) {
  // top bar
  ctx.fillStyle = 'rgba(8,20,34,0.72)'; ctx.fillRect(0, 0, W, 58);
  text(ctx, '🎣 LANTERN TIDE', 20, 30, 24, '#ffe9a8', 'left', 900);
  text(ctx, `Day ${w.day}`, 300, 30, 21, '#ffffff', 'left', 800);
  // day clock: dawn -> dusk bar with sun dot
  const bx = 392, bw = 300;
  const cg = ctx.createLinearGradient(bx, 0, bx + bw, 0);
  cg.addColorStop(0, '#e88ca0'); cg.addColorStop(0.5, '#8ec9e8'); cg.addColorStop(0.85, '#e07856'); cg.addColorStop(1, '#2b3a67');
  ctx.fillStyle = cg; rr(ctx, bx, 18, bw, 16, 8); ctx.fill();
  ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(bx + bw * w.dayFrac(), 26, 10, 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#8a5a17'; ctx.lineWidth = 2; ctx.stroke();
  const mins = Math.max(0, Math.ceil(w.dayT));
  text(ctx, `${Math.floor(mins / 60)}:${String(mins % 60).padStart(2, '0')} to dusk`, bx + bw + 14, 30, 17, '#cfe3ee', 'left', 700);
  text(ctx, `🪙 ${w.coins}`, 900, 30, 22, '#ffd76a', 'left', 900);
  text(ctx, `🧺 Creel ${w.creel.length} fish · ${w.sellValue()}c`, 1010, 30, 19, '#ffffff', 'left', 800);
  // quota progress (dark backing so it reads over sky/clouds)
  ctx.fillStyle = 'rgba(8,20,34,0.62)'; rr(ctx, 12, 62, 372, 72, 12); ctx.fill();
  const q = Math.min(1, w.dayWorth() / w.quota());
  ctx.fillStyle = 'rgba(255,255,255,0.16)'; rr(ctx, 20, 66, 340, 15, 7); ctx.fill();
  ctx.fillStyle = q >= 1 ? '#7ee2a0' : '#ffd76a'; rr(ctx, 20, 66, Math.max(14, 340 * q), 15, 7); ctx.fill();
  text(ctx, `Day's worth ${w.dayWorth()} / ${w.quota()}c quota${q >= 1 ? '  ✓ MET' : ''}`, 20, 96, 17, '#ffffff', 'left', 800);
  // caught counter (the counted catch, always visible)
  text(ctx, `🐟 Caught today: ${w.caughtToday}   ·   All time: ${w.totalCaught}`, 20, 122, 17, '#cfe3ee', 'left', 700);
  // message toast
  if (w.messageT > 0 && w.message) {
    ctx.font = `800 21px ${FONT}`;
    const tw = ctx.measureText(w.message).width + 44;
    ctx.fillStyle = 'rgba(8,20,34,0.82)'; rr(ctx, (W - tw) / 2, 64, tw, 42, 12); ctx.fill();
    ctx.strokeStyle = 'rgba(255,215,106,0.6)'; ctx.lineWidth = 1.8; rr(ctx, (W - tw) / 2, 64, tw, 42, 12); ctx.stroke();
    text(ctx, w.message, W / 2, 86, 21, '#ffffff', 'center', 800);
  }
  // contextual prompt, bottom centre
  const prompts = {
    title: '', aim: 'Mouse: aim  ·  A/D: walk pier  ·  HOLD Space/click: charge cast  ·  L: log  ·  B: shop  ·  M: mute',
    charge: 'Release in the GOLD band to land on your marker!',
    fly: '', wait: 'Wait… strike only on the big !  (pressing early scares fish, pressing calmly reels in)',
    bite: 'STRIKE NOW — Space / click!', reel: 'HOLD Space/click to reel · release on surges · keep tension GREEN',
    catch: 'Space / click to cast again  ·  B: sell & upgrade  ·  L: log', dayend: '',
  };
  if (prompts[w.state] && !w.panel) {
    ctx.fillStyle = 'rgba(8,20,34,0.66)'; rr(ctx, 190, H - 44, 900, 34, 10); ctx.fill();
    text(ctx, prompts[w.state], W / 2, H - 26, 18, '#eaf6ff', 'center', 700);
  }
  // cast power meter with gold ideal band
  if (w.state === 'charge' || w.state === 'aim') {
    const mx = 440, my = H - 108, mw = 400;
    text(ctx, 'CAST POWER', mx, my - 16, 15, '#cfe3ee', 'left', 800);
    ctx.fillStyle = 'rgba(8,20,34,0.75)'; rr(ctx, mx, my, mw, 24, 8); ctx.fill();
    const ideal = w.idealPower();
    const pg = ctx.createLinearGradient(mx, 0, mx + mw, 0);
    pg.addColorStop(0, '#57c98a'); pg.addColorStop(0.7, '#ffd76a'); pg.addColorStop(1, '#e64b35');
    ctx.fillStyle = pg; rr(ctx, mx + 2, my + 2, Math.max(0, (mw - 4) * w.power), 20, 6); ctx.fill();
    ctx.fillStyle = 'rgba(255,215,106,0.85)'; ctx.fillRect(mx + mw * Math.max(0, ideal - 0.045), my + 2, mw * 0.09, 20);
    ctx.fillStyle = '#fff3c4';
    const gx = mx + mw * ideal;
    ctx.beginPath(); ctx.moveTo(gx, my - 4); ctx.lineTo(gx - 8, my - 15); ctx.lineTo(gx + 8, my - 15); ctx.closePath(); ctx.fill();
    text(ctx, 'GOLD = on marker', gx, my - 26, 14, '#ffe9a8', 'center', 800);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1.6; rr(ctx, mx, my, mw, 24, 8); ctx.stroke();
  }
  // reel tension + distance
  if (w.state === 'reel' && w.hooked) {
    const mx = 390, my = H - 122, mw = 500;
    panel(ctx, mx - 24, my - 52, mw + 48, 118);
    text(ctx, `🎣 ${w.hooked.species.name} on the line!`, W / 2, my - 30, 23, RARITY_COLOR[w.hooked.species.rarity], 'center', 900);
    // tension bar: slack | green | danger
    ctx.fillStyle = '#3a6ea8'; ctx.fillRect(mx, my, mw * 0.14, 22);
    ctx.fillStyle = '#57c98a'; ctx.fillRect(mx + mw * 0.14, my, mw * 0.62, 22);
    ctx.fillStyle = '#e64b35'; ctx.fillRect(mx + mw * 0.76, my, mw * 0.24, 22);
    const tx = mx + mw * (w.reel.tension / 100);
    ctx.fillStyle = '#ffffff'; ctx.beginPath();
    ctx.moveTo(tx, my - 7); ctx.lineTo(tx - 9, my - 20); ctx.lineTo(tx + 9, my - 20); ctx.closePath(); ctx.fill();
    ctx.fillRect(tx - 2.4, my - 4, 4.8, 30);
    text(ctx, 'SLACK', mx + 34, my + 40, 14, '#9fd8e8', 'center', 800);
    text(ctx, 'TENSION', W / 2 - 60, my + 40, 15, '#ffffff', 'center', 800);
    text(ctx, w.reel.surge > 0 ? '⚠ SURGE — EASE OFF!' : 'DANGER', mx + mw - 52, my + 40, 15, w.reel.surge > 0 ? '#ff9a8a' : '#ff9a8a', 'center', 900);
    // distance to pier
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; rr(ctx, mx, my + 52, mw, 13, 6); ctx.fill();
    ctx.fillStyle = '#6fc3ff'; rr(ctx, mx, my + 52, mw * (1 - w.reel.dist / 100), 13, 6); ctx.fill();
    text(ctx, `Reeled in ${Math.round(100 - w.reel.dist)}%`, W / 2, my + 58, 14, '#ffffff', 'center', 800);
  }
}

function drawCatchCard(ctx, w) {
  const c = w.lastCatch; if (!c) return;
  const x = 830, y = 120, cw = 400, ch = 330;
  panel(ctx, x, y, cw, ch);
  text(ctx, c.trophy ? '★ TROPHY CATCH! ★' : 'CAUGHT!', x + cw / 2, y + 36, 30, c.trophy ? '#ffd76a' : '#ffffff', 'center', 900);
  drawFish(ctx, x + cw / 2, y + 118, 190, c.species, 1);
  text(ctx, c.species.name, x + cw / 2, y + 196, 30, RARITY_COLOR[c.species.rarity], 'center', 900);
  text(ctx, `${c.species.rarity}  ·  ${ZONES[c.species.zone].name}`, x + cw / 2, y + 228, 18, '#cfe3ee', 'center', 700);
  text(ctx, `${c.kg.toFixed(2)} kg   ·   ${c.cm} cm   ·   worth ${c.value}c`, x + cw / 2, y + 260, 21, '#ffffff', 'center', 800);
  text(ctx, `🐟 Catch #${w.caughtToday} today — in the creel (${w.creel.length} fish, ${w.sellValue()}c)`, x + cw / 2, y + 294, 17, '#7ee2a0', 'center', 800);
}

function drawLog(ctx, w) {
  panel(ctx, 240, 92, 800, 536, '📖  FISHING LOG — what the days were worth');
  text(ctx, `Day ${w.day} · caught today ${w.caughtToday} · sold ${w.soldToday}c · creel ${w.creel.length} fish (${w.sellValue()}c) · day's worth ${w.dayWorth()}c / ${w.quota()}c quota`, 640, 150, 18, '#ffffff', 'center', 800);
  SPECIES.forEach((sp, i) => {
    const col = i % 2, row = Math.floor(i / 2);
    const x = 272 + col * 392, y = 196 + row * 62;
    const e = w.log[sp.id];
    ctx.fillStyle = e ? 'rgba(255,255,255,0.09)' : 'rgba(255,255,255,0.03)';
    rr(ctx, x, y - 26, 376, 54, 10); ctx.fill();
    if (e) {
      drawFish(ctx, x + 52, y + 1, 74, sp, 1);
      text(ctx, sp.name, x + 102, y - 9, 19, RARITY_COLOR[sp.rarity], 'left', 800);
      text(ctx, `${sp.rarity} · ×${e.count} caught · best ${e.bestKg.toFixed(2)} kg`, x + 102, y + 15, 15, '#cfe3ee', 'left', 600);
    } else {
      text(ctx, '? ? ?', x + 52, y + 1, 22, 'rgba(255,255,255,0.35)', 'center', 900);
      text(ctx, `Undiscovered — ${ZONES[sp.zone].name}${sp.dusk ? ', at dusk' : ''}`, x + 102, y + 1, 16, 'rgba(255,255,255,0.45)', 'left', 600);
    }
  });
  const found = Object.keys(w.log).length;
  text(ctx, `Species discovered ${found} / ${SPECIES.length}   ·   All-time catches ${w.totalCaught}   ·   Coins ${w.coins}   ·   Press L / Esc to close`, 640, 600, 17, '#ffe9a8', 'center', 800);
}
function drawShop(ctx, w) {
  panel(ctx, 240, 92, 800, 536, '🏮  PIER SHOP — sell the day, upgrade the gear');
  text(ctx, `🪙 ${w.coins} coins   ·   🧺 Creel: ${w.creel.length} fish worth ${w.sellValue()}c   ·   Day's worth so far ${w.dayWorth()}c / ${w.quota()}c`, 640, 150, 19, '#ffffff', 'center', 800);
  if (w.creel.length) {
    const names = w.creel.slice(-4).map(c => `${c.species.name} ${c.kg.toFixed(1)}kg`).join('  ·  ');
    text(ctx, `In creel: ${names}${w.creel.length > 4 ? `  +${w.creel.length - 4} more` : ''}`, 640, 180, 16, '#cfe3ee', 'center', 600);
  }
  button(w, ctx, 470, 198, 340, 46, `SELL CREEL  +${w.sellValue()}c  (S)`, 'sell', w.creel.length > 0, true);
  UPGRADES.forEach((u, i) => {
    const y = 272 + i * 62, level = w.upgrades[u.id];
    ctx.fillStyle = 'rgba(255,255,255,0.08)'; rr(ctx, 272, y - 26, 736, 54, 10); ctx.fill();
    text(ctx, `${i + 1}. ${u.name}`, 292, y - 9, 20, '#ffffff', 'left', 800);
    text(ctx, u.blurb, 292, y + 15, 15, '#cfe3ee', 'left', 600);
    for (let p = 0; p < u.max; p++) {
      ctx.fillStyle = p < level ? '#ffd76a' : 'rgba(255,255,255,0.2)';
      ctx.beginPath(); ctx.arc(660 + p * 26, y + 1, 9, 0, 6.29); ctx.fill();
    }
    const maxed = level >= u.max, cost = maxed ? 0 : upgradeCost(u, level);
    button(w, ctx, 824, y - 20, 164, 42, maxed ? 'MAX' : `BUY  ${cost}c`, `buy:${u.id}`, !maxed && w.coins >= cost);
  });
  text(ctx, 'Keys 1–5 buy · S sells · B / Esc closes · the day clock pauses in the shop', 640, 600, 17, '#ffe9a8', 'center', 700);
}

function drawTitle(ctx, w) {
  ctx.fillStyle = 'rgba(6,16,30,0.42)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, 330, 96, 620, 452);
  text(ctx, '🏮 LANTERN TIDE 🏮', 640, 152, 52, '#ffe9a8', 'center', 900);
  text(ctx, "A Fisher's Day", 640, 198, 26, '#9fd8e8', 'center', 700);
  const lines = [
    'Aim with the mouse, HOLD to charge, release in the gold',
    'band to land on your marker — deeper water, rarer fish.',
    'Wait through the nibbles. Strike on the big !',
    'Reel with tension in the green; ease off on surges.',
    'Sell the creel, upgrade your gear, beat the day quota',
    'before dusk — the lantern fish only bite at last light.',
  ];
  lines.forEach((s, i) => text(ctx, s, 640, 248 + i * 32, 20, '#ffffff', 'center', 600));
  button(w, ctx, 490, 456, 300, 56, '▶  START FISHING', 'start', true, true);
  text(ctx, 'Keyboard + mouse · L log · B shop · M mute · sound on first click', 640, 522, 16, '#cfe3ee', 'center', 600);
}
function drawDayEnd(ctx, w) {
  ctx.fillStyle = 'rgba(6,16,30,0.5)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, 340, 110, 600, 430, `🌇  DAY ${w.day} — DUSK`);
  const met = w.dayWorth() >= w.quota();
  text(ctx, met ? 'Quota met — the pier lanterns glow for you.' : 'Quota missed — the deep keeps its secrets tonight.', 640, 188, 20, met ? '#7ee2a0' : '#ff9a8a', 'center', 800);
  const rows = [
    ['Fish caught today', `${w.caughtToday}`],
    ['Sold today', `${w.soldToday}c`],
    ['Still in creel', `${w.creel.length} fish (${w.sellValue()}c)`],
    ["Day's worth", `${w.dayWorth()}c  /  ${w.quota()}c quota`],
    ['Best fish', w.bestToday ? `${w.bestToday.species.name} · ${w.bestToday.kg.toFixed(2)} kg · ${w.bestToday.value}c` : '—'],
    ['Coins in pocket', `${w.coins}c`],
    ['Species discovered', `${Object.keys(w.log).length} / ${SPECIES.length}`],
  ];
  rows.forEach(([k, v], i) => {
    text(ctx, k, 410, 240 + i * 38, 20, '#cfe3ee', 'left', 600);
    text(ctx, v, 870, 240 + i * 38, 20, '#ffffff', 'right', 800);
  });
  if (w.bestToday) drawFish(ctx, 640, 512, 110, w.bestToday.species, 1);
  button(w, ctx, 480, 552, 320, 54, `▶  DAY ${w.day + 1} — QUOTA ${220 + w.day * 160}c`, 'nextday', true, true);
}

export function render(ctx, w) {
  w._buttons = [];
  drawScene(ctx, w);
  drawLineAndBobber(ctx, w);
  drawHud(ctx, w);
  if (w.state === 'catch') drawCatchCard(ctx, w);
  if (w.panel === 'log') drawLog(ctx, w);
  else if (w.panel === 'shop') drawShop(ctx, w);
  else if (w.state === 'title') drawTitle(ctx, w);
  else if (w.state === 'dayend') drawDayEnd(ctx, w);
  void DAY_SECONDS;
}
