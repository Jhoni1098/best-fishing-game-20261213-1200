// Headless play-test + screenshots for Lantern Tide via Chrome DevTools
// Protocol over node's built-in WebSocket. Serves game/, plays a real cast,
// then captures the four staged shots at 1280x720. Fails on any page error.
import { spawn } from 'node:child_process';
import { writeFileSync, statSync } from 'node:fs';

const CHROME = '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1148/chrome-linux/headless_shell';
const PORT = 9313, SERVER_PORT = 8213;
const DIR = '/home/hatch/workspace/makefun/best-fishing-game-20261213-1200';
const SHOTS = [
  { name: '1-cover.jpg', query: '?shot=cover&seed=7' },
  { name: '2-cast.jpg', query: '?shot=cast&seed=7' },
  { name: '3-catch.jpg', query: '?shot=catch&seed=7' },
  { name: '4-shop.jpg', query: '?shot=shop&seed=7' },
];
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function main() {
  const server = spawn('node', ['serve.ts', '--port', String(SERVER_PORT)], { cwd: DIR, stdio: 'ignore' });
  await sleep(1400);
  const served = await fetch(`http://127.0.0.1:${SERVER_PORT}/`).then(r => r.text());
  if (!served.includes('Lantern Tide')) throw new Error('port serves another game');
  console.log('server guard ok');
  const chrome = spawn(CHROME, ['--headless=new', '--no-sandbox', '--disable-gpu',
    `--remote-debugging-port=${PORT}`, '--window-size=1280,720', '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
  let targets = null;
  for (let i = 0; i < 30 && !targets; i++) {
    await sleep(500);
    try { targets = await fetch(`http://127.0.0.1:${PORT}/json`).then(r => r.json()); } catch { targets = null; }
  }
  if (!targets) throw new Error('chrome debugging port never came up');
  const page = targets.find(t => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let id = 0; const pending = new Map(); const errors = []; const netUrls = [];
  ws.onmessage = ev => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
    if (msg.method === 'Runtime.exceptionThrown') errors.push('exception: ' + (msg.params.exceptionDetails.exception?.description ?? msg.params.exceptionDetails.text));
    if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') errors.push('console.error');
    if (msg.method === 'Network.requestWillBeSent') netUrls.push(msg.params.request.url);
    if (msg.method === 'Network.loadingFailed') errors.push('network failed: ' + msg.params.errorText);
  };
  const send = (method, params = {}) => new Promise(res => { const mid = ++id; pending.set(mid, res); ws.send(JSON.stringify({ id: mid, method, params })); });
  await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });

  // Live play: start, aim deep, charge ~0.9s, release, wait for landing.
  await send('Page.navigate', { url: `http://127.0.0.1:${SERVER_PORT}/?seed=7` });
  await sleep(2200);
  const key = async (type, code, k, vk) => send('Input.dispatchKeyEvent', { type, code, key: k, windowsVirtualKeyCode: vk });
  await key('keyDown', 'Enter', 'Enter', 13); await key('keyUp', 'Enter', 'Enter', 13);
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 1010, y: 470 });
  await key('keyDown', 'Space', ' ', 32); await sleep(950); await key('keyUp', 'Space', ' ', 32);
  await sleep(1600);
  const status = await send('Runtime.evaluate', { expression: `document.getElementById('status').textContent`, returnByValue: true });
  console.log('live status after cast:', status.result?.result?.value);
  const live = await send('Page.captureScreenshot', { format: 'jpeg', quality: 85 });
  writeFileSync('/tmp/lantern-tide-live.jpg', Buffer.from(live.result.data, 'base64'));
  // open log + shop live to prove panels render without errors
  await key('keyDown', 'KeyL', 'l', 76); await key('keyUp', 'KeyL', 'l', 76); await sleep(400);
  await key('keyDown', 'KeyB', 'b', 66); await key('keyUp', 'KeyB', 'b', 66); await sleep(400);

  for (const shot of SHOTS) {
    await send('Page.navigate', { url: `http://127.0.0.1:${SERVER_PORT}/${shot.query}` });
    let ready = false;
    for (let i = 0; i < 40 && !ready; i++) {
      await sleep(250);
      const r = await send('Runtime.evaluate', { expression: 'window.__shotReady === true', returnByValue: true });
      ready = r.result?.result?.value === true;
    }
    if (!ready) throw new Error(`shot ${shot.name} never ready`);
    const snap = await send('Page.captureScreenshot', { format: 'jpeg', quality: 86 });
    const path = `${DIR}/screenshots/${shot.name}`;
    writeFileSync(path, Buffer.from(snap.result.data, 'base64'));
    console.log('saved', shot.name, statSync(path).size, 'bytes');
  }
  const external = netUrls.filter(u => !u.startsWith(`http://127.0.0.1:${SERVER_PORT}`) && !u.startsWith('data:'));
  console.log('network requests:', netUrls.length, 'external:', external.length, external);
  ws.close(); chrome.kill(); server.kill();
  await sleep(400);
  if (errors.length) { console.error('PAGE ERRORS:', errors); process.exitCode = 1; }
  else console.log('NO PAGE ERRORS');
}
main().catch(e => { console.error(e); process.exit(1); });
