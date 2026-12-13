// Boot, input and the fixed-step loop. Keyboard and mouse both drive the
// same press/release verbs in world.js: hold to charge / reel, release to
// cast / ease off. Panels (log, shop) pause the day clock.
import { World, W, H } from './world.js';
import { render } from './render.js';
import { SoundBank } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 7;
const shot = params.get('shot');
const world = new World(seed);
const sound = new SoundBank();
if (shot) stageShot(shot, world);

let view = { scale: 1, ox: 0, oy: 0 };
function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(innerWidth * dpr);
  canvas.height = Math.round(innerHeight * dpr);
  const scale = Math.min(canvas.width / W, canvas.height / H);
  view = { scale, ox: (canvas.width - W * scale) / 2, oy: (canvas.height - H * scale) / 2 };
}
addEventListener('resize', resize);
resize();

function toGame(e) {
  const rect = canvas.getBoundingClientRect();
  const px = (e.clientX - rect.left) * (canvas.width / rect.width);
  const py = (e.clientY - rect.top) * (canvas.height / rect.height);
  return { x: (px - view.ox) / view.scale, y: (py - view.oy) / view.scale };
}
function drainEvents() {
  for (const ev of world.events) sound.play(ev.name, ev.arg);
  world.events = [];
  if (world.message && status.textContent !== world.message) status.textContent = world.message;
}
function draw() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#07131f'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(view.scale, 0, 0, view.scale, view.ox, view.oy);
  render(ctx, world);
}
function pressAt(p) {
  sound.ensure();
  const hit = (world._buttons || []).find(b => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
  if (hit) {
    if (hit.action === 'start') world.press();
    else if (hit.action === 'nextday') world.nextDay();
    else if (hit.action === 'sell') world.sellAll();
    else if (hit.action.startsWith('buy:')) world.buy(hit.action.slice(4));
    drainEvents(); draw();
    return true;
  }
  return false;
}
canvas.addEventListener('pointermove', e => { world.mouse = toGame(e); });
canvas.addEventListener('pointerdown', e => {
  world.mouse = toGame(e);
  if (!pressAt(world.mouse)) world.press();
  drainEvents();
});
addEventListener('pointerup', () => { world.release(); drainEvents(); });

const PANEL_STATES = ['title', 'aim', 'catch', 'dayend'];
addEventListener('keydown', e => {
  if (e.code === 'Space') e.preventDefault();
  if (e.repeat) return;
  world.keys.add(e.code);
  sound.ensure();
  if (e.code === 'KeyM') { world.say(sound.toggleMute() ? 'Sound off (M)' : 'Sound on (M)', 1.6); return; }
  if (e.code === 'Escape') { world.panel = null; return; }
  if (e.code === 'KeyL' && PANEL_STATES.includes(world.state)) { world.panel = world.panel === 'log' ? null : 'log'; return; }
  if (e.code === 'KeyB' && PANEL_STATES.includes(world.state)) { world.panel = world.panel === 'shop' ? null : 'shop'; return; }
  if (world.panel === 'shop') {
    if (e.code === 'KeyS') world.sellAll();
    const ids = ['rod', 'line', 'lure', 'lantern', 'creel'];
    const n = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5'].indexOf(e.code);
    if (n >= 0) world.buy(ids[n]);
    drainEvents(); return;
  }
  if (world.panel) return;
  if (e.code === 'Space' || e.code === 'Enter') world.press();
  drainEvents();
});
addEventListener('keyup', e => {
  world.keys.delete(e.code);
  if (e.code === 'Space') { world.release(); drainEvents(); }
});

if (shot) {
  draw();
  window.__shotReady = true;
} else {
  let last = performance.now(), acc = 0;
  const STEP = 1 / 60;
  function frame(now) {
    acc += Math.min(0.1, (now - last) / 1000);
    last = now;
    while (acc >= STEP) { world.step(STEP); acc -= STEP; }
    drainEvents();
    draw();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
