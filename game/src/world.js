// Lantern Tide rules: one fisher, one pier, one day at a time.
// Loop: aim (mouse) -> hold to charge the cast, release in the gold band to
// land on your marker -> wait through nibbles, strike on the real bite ->
// reel against tension and surges -> catch card -> sell / upgrade in the
// shop, check the log -> beat the day quota before dusk ends the day.
import { SPECIES, RARITY_WEIGHT, UPGRADES, upgradeCost } from './species.js';

export const W = 1280, H = 720, WATER_Y = 408, PIER_Y = 392;
export const DAY_SECONDS = 180;

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

export class World {
  constructor(seed = 1) {
    this.rng = makeRng(seed);
    this.seed = seed;
    this.time = 0;
    this.state = 'title';           // title|aim|charge|fly|wait|bite|reel|catch|dayend
    this.panel = null;              // null|'log'|'shop'
    this.events = [];
    this.message = '';
    this.messageT = 0;
    this.day = 1;
    this.dayT = DAY_SECONDS;
    this.coins = 40;
    this.creel = [];                // {species, kg, cm, value}
    this.log = {};                  // id -> {count, bestKg}
    this.totalCaught = 0;
    this.soldToday = 0;
    this.caughtToday = 0;
    this.bestToday = null;
    this.upgrades = { rod: 0, line: 0, lure: 0, lantern: 0, creel: 0 };
    this.fisherX = 238;
    this.mouse = { x: 900, y: 470 };
    this.power = 0; this.powerDir = 1;
    this.bobber = { x: 0, y: 0, vx: 0, vy: 0, landed: false, sink: 0 };
    this.zone = 0;
    this.waitT = 0; this.nibblesLeft = 0; this.nibbleT = 0; this.biting = false; this.biteT = 0;
    this.hooked = null;             // {species, kg, cm, value}
    this.reel = { dist: 100, tension: 45, surge: 0, surgeDir: 0, surgeT: 0, redT: 0, slackT: 0, holding: false, leap: 0 };
    this.lastCatch = null;
    this.castQuality = '';
    this.particles = [];
    this.ripples = [];
    this.ambient = [];
    for (let i = 0; i < 14; i++) this.ambient.push(this.newAmbient(true));
    this.keys = new Set();
  }
  quota() { return 220 + (this.day - 1) * 160; }
  dayFrac() { return 1 - Math.max(0, this.dayT) / DAY_SECONDS; } // 0 dawn -> 1 dusk
  creelValue() { return this.creel.reduce((a, c) => a + c.value, 0); }
  sellValue() { return Math.round(this.creelValue() * (1 + 0.25 * this.upgrades.creel)); }
  dayWorth() { return this.soldToday + this.sellValue(); }
  emit(name, arg) { this.events.push({ name, arg }); }
  say(text, secs = 3) { this.message = text; this.messageT = secs; }

  newAmbient(anywhere = false) {
    const zone = Math.floor(this.rng() * 3);
    return {
      x: anywhere ? 420 + this.rng() * 820 : (this.rng() < 0.5 ? 400 : 1270),
      y: WATER_Y + 46 + zone * 78 + this.rng() * 52,
      zone, dir: this.rng() < 0.5 ? -1 : 1,
      speed: 14 + this.rng() * 30, size: 16 + this.rng() * 30,
      phase: this.rng() * 6.28, species: SPECIES[Math.floor(this.rng() * SPECIES.length)],
    };
  }
  rodTip() { return { x: this.fisherX + 118, y: PIER_Y - 128 }; }
  aimX() { return Math.max(430, Math.min(1246, this.mouse.x)); }
  // Power that lands exactly on the aim marker; the gold band on the meter.
  idealPower() {
    const reach = 560 + this.upgrades.rod * 55;
    return Math.max(0.06, Math.min(1, (this.aimX() - (this.fisherX + 170)) / reach));
  }
  zoneForX(x) { return x < 660 ? 0 : x < 960 ? 1 : 2; }

  press() {
    if (this.panel) return;
    if (this.state === 'title') { this.state = 'aim'; this.say('Aim with the mouse. Hold SPACE or mouse to charge your cast.', 4); return; }
    if (this.state === 'dayend') { this.nextDay(); return; }
    if (this.state === 'aim') { this.state = 'charge'; this.power = 0; this.powerDir = 1; return; }
    if (this.state === 'wait') {
      if (this.nibbleT > 0) { // struck at a nibble: scare the fish off
        this.say('Too soon — that was only a nibble. The fish scattered!', 3);
        this.emit('escape'); this.scheduleBite(2.5); this.nibbleT = 0; this.splash(this.bobber.x, 10);
      } else { this.say('Reeled in empty. Cast again!', 2); this.state = 'aim'; }
      return;
    }
    if (this.state === 'bite') { this.hookFish(); return; }
    if (this.state === 'catch') { this.state = 'aim'; this.lastCatch = null; return; }
    if (this.state === 'reel') this.reel.holding = true;
  }
  release() {
    if (this.state === 'charge') this.cast();
    if (this.state === 'reel') this.reel.holding = false;
  }
  cast() {
    const reach = 560 + this.upgrades.rod * 55;
    const targetX = Math.min(1252, this.fisherX + 170 + this.power * reach);
    const err = Math.abs(this.power - this.idealPower());
    this.castQuality = err < 0.045 ? 'PERFECT CAST!' : err < 0.12 ? 'Nice cast' : this.power < this.idealPower() ? 'Short of the marker' : 'Overshot the marker';
    const tip = this.rodTip();
    this.bobber = { x: tip.x, y: tip.y, landed: false, sink: 0, t: 0, fromX: tip.x, fromY: tip.y, targetX };
    this.state = 'fly';
    this.emit('cast');
  }
  landBobber() {
    this.bobber.landed = true;
    this.bobber.y = WATER_Y + 6;
    this.zone = this.zoneForX(this.bobber.x);
    this.splash(this.bobber.x, 26);
    this.ripples.push({ x: this.bobber.x, r: 6, a: 0.8 });
    this.emit('splash');
    this.say(`${this.castQuality}  ·  ${['Shallows', 'Midwater', 'The Deep'][this.zone]} — wait for the bite…`, 3.2);
    this.state = 'wait';
    this.scheduleBite(0);
  }
  scheduleBite(extra) {
    const lure = this.upgrades.lure;
    this.waitT = extra + Math.max(1.6, 5.5 - lure * 0.55) * (0.55 + this.rng() * 0.9);
    this.nibblesLeft = Math.floor(this.rng() * 3); // 0-2 fake nibbles first
    this.biting = false;
  }
  pickSpecies() {
    const duskAt = 0.66 - this.upgrades.lantern * 0.14;
    const isDusk = this.dayFrac() >= duskAt;
    const pool = SPECIES.filter(s => s.zone === this.zone && (!s.dusk || isDusk));
    let total = 0;
    const weights = pool.map(s => {
      let w = RARITY_WEIGHT[s.rarity];
      if (s.rarity !== 'Common') w *= 1 + this.upgrades.lure * 0.45;
      if (isDusk && s.dusk) w *= 2.2;
      total += w; return w;
    });
    let roll = this.rng() * total, species = pool[0];
    for (let i = 0; i < pool.length; i++) { roll -= weights[i]; if (roll <= 0) { species = pool[i]; break; } }
    const t = Math.pow(this.rng(), 1.6); // most fish modest, a few huge
    const kg = species.kg[0] + t * (species.kg[1] - species.kg[0]);
    const cm = Math.round(14 + Math.cbrt(kg) * 26 + this.rng() * 6);
    const value = Math.max(3, Math.round(species.coins * (0.55 + t * 1.15)));
    return { species, kg: Math.round(kg * 100) / 100, cm, value, trophy: t > 0.86 };
  }
  hookFish() {
    this.hooked = this.pickSpecies();
    this.state = 'reel';
    this.reel = { dist: 100, tension: 48, surge: 0, surgeDir: 0, surgeT: 1.2, redT: 0, slackT: 0, holding: false, leap: 0 };
    this.splash(this.bobber.x, 34);
    this.emit('hook');
    this.say('HOOKED! Hold to reel — keep tension in the green, ease off on surges!', 3.5);
  }
  landFish() {
    const c = this.hooked;
    this.creel.push(c);
    this.totalCaught++; this.caughtToday++;
    if (!this.bestToday || c.value > this.bestToday.value) this.bestToday = c;
    const entry = this.log[c.species.id] || { count: 0, bestKg: 0 };
    entry.count++; entry.bestKg = Math.max(entry.bestKg, c.kg);
    this.log[c.species.id] = entry;
    this.lastCatch = c;
    this.hooked = null;
    this.state = 'catch';
    this.splash(this.fisherX + 150, 40);
    this.emit('catch', c.species.rarity);
  }
  loseFish(reason) {
    this.hooked = null;
    this.state = 'aim';
    this.say(reason, 3.5);
  }
  sellAll() {
    if (!this.creel.length) { this.emit('deny'); this.say('Creel is empty — catch something first!', 2.5); return 0; }
    const got = this.sellValue();
    this.coins += got; this.soldToday += got; this.creel = [];
    this.emit('coin');
    this.say(`Sold the creel for ${got} coins.`, 3);
    return got;
  }
  buy(id) {
    const u = UPGRADES.find(x => x.id === id);
    const level = this.upgrades[id];
    if (level >= u.max) { this.emit('deny'); return false; }
    const cost = upgradeCost(u, level);
    if (this.coins < cost) { this.emit('deny'); this.say(`Need ${cost} coins for ${u.name}. Sell fish first!`, 2.5); return false; }
    this.coins -= cost; this.upgrades[id]++;
    this.emit('buy');
    this.say(`${u.name} is now level ${this.upgrades[id]}.`, 2.5);
    return true;
  }
  nextDay() {
    this.day++; this.dayT = DAY_SECONDS;
    this.soldToday = 0; this.caughtToday = 0; this.bestToday = null;
    this.state = 'aim'; this.panel = null;
    this.say(`Day ${this.day}: quota ${this.quota()} coins before dusk.`, 4);
  }
  splash(x, n) {
    for (let i = 0; i < n; i++) this.particles.push({
      x: x + (this.rng() - 0.5) * 26, y: WATER_Y + 4,
      vx: (this.rng() - 0.5) * 170, vy: -60 - this.rng() * 190,
      life: 0.5 + this.rng() * 0.5, r: 1.5 + this.rng() * 2.6,
    });
  }

  step(dt) {
    this.time += dt;
    if (this.messageT > 0) this.messageT -= dt;
    // Ambient fish always swim; the curious one drifts to the bobber.
    for (const f of this.ambient) {
      f.phase += dt * 6;
      if ((this.state === 'wait' || this.state === 'bite') && Math.abs(f.x - this.bobber.x) < 300 && f.zone === this.zone) {
        f.x += Math.sign(this.bobber.x - f.x) * 26 * dt;
        f.dir = this.bobber.x >= f.x ? 1 : -1;
      } else {
        f.x += f.dir * f.speed * dt;
        if (f.x < 390) f.dir = 1; if (f.x > 1265) f.dir = -1;
      }
      f.y += Math.sin(f.phase * 0.6) * 4 * dt;
    }
    for (const p of this.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 620 * dt; p.life -= dt; }
    this.particles = this.particles.filter(p => p.life > 0 && p.y < WATER_Y + 30);
    for (const r of this.ripples) { r.r += 42 * dt; r.a -= dt * 0.55; }
    this.ripples = this.ripples.filter(r => r.a > 0);
    if (this.state === 'wait' && this.rng() < dt * 0.7) this.ripples.push({ x: this.bobber.x, r: 5, a: 0.55 });

    if (this.panel || this.state === 'title' || this.state === 'dayend') return;
    // The day clock runs except while a catch card is being admired.
    if (this.state !== 'catch') this.dayT -= dt;
    if (this.dayT <= 0 && this.state !== 'reel' && this.state !== 'catch') {
      this.state = 'dayend'; this.panel = null; this.emit('dayend'); return;
    }
    // Walk the pier while aiming.
    if (this.state === 'aim' || this.state === 'charge') {
      if (this.keys.has('ArrowLeft') || this.keys.has('KeyA')) this.fisherX = Math.max(150, this.fisherX - 190 * dt);
      if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) this.fisherX = Math.min(360, this.fisherX + 190 * dt);
    }
    if (this.state === 'charge') {
      this.power += this.powerDir * dt * 0.85;
      if (this.power >= 1) { this.power = 1; this.powerDir = -1; }
      if (this.power <= 0) { this.power = 0; this.powerDir = 1; }
    } else if (this.state === 'fly') {
      const b = this.bobber; b.t += dt / 0.85;
      const t = Math.min(1, b.t);
      b.x = b.fromX + (b.targetX - b.fromX) * t;
      b.y = b.fromY + (WATER_Y + 6 - b.fromY) * t - Math.sin(t * Math.PI) * 190;
      if (t >= 1) this.landBobber();
    } else if (this.state === 'wait') {
      this.bobber.sink = Math.min(1, this.bobber.sink + dt * 0.5);
      if (this.nibbleT > 0) this.nibbleT -= dt;
      this.waitT -= dt;
      if (this.waitT <= 0) {
        if (this.nibblesLeft > 0) {
          this.nibblesLeft--; this.nibbleT = 0.55;
          this.waitT = 1.1 + this.rng() * 1.8;
          this.ripples.push({ x: this.bobber.x, r: 5, a: 0.8 });
          this.emit('nibble');
        } else {
          this.state = 'bite'; this.biteT = 0.9; this.biting = true;
          this.splash(this.bobber.x, 16); this.emit('bite');
        }
      }
    } else if (this.state === 'bite') {
      this.biteT -= dt;
      if (this.biteT <= 0) {
        this.state = 'wait'; this.biting = false;
        this.say('It spat the hook… wait for the next bite.', 2.5);
        this.scheduleBite(1);
      }
    } else if (this.state === 'reel') {
      const r = this.reel, fight = this.hooked.species.fight;
      r.surgeT -= dt;
      if (r.surgeT <= 0) {
        r.surge = r.surge > 0 ? 0 : (0.7 + this.rng() * 0.7);
        r.surgeDir = this.rng() < 0.5 ? -1 : 1;
        r.surgeT = r.surge > 0 ? 0.8 + this.rng() * 0.9 : 1.1 + this.rng() * 1.4;
        if (r.surge > 0) { r.leap = 1; this.splash(this.fishX(), 14); }
      }
      const rodCalm = 1 - this.upgrades.rod * 0.09;
      if (r.holding) {
        r.tension += (19 + fight * 11 + r.surge * 42) * rodCalm * dt;
        r.dist -= (17.5 - fight * 1.7) * (r.surge > 0 ? 0.35 : 1) * dt;
        if (this.rng() < dt * 9) this.emit('reel');
      } else {
        r.tension -= 42 * dt;
        r.dist += (1.5 + fight * 1.7 + r.surge * 4) * dt; // fish takes line back
      }
      r.tension = Math.max(0, Math.min(100, r.tension));
      r.dist = Math.max(0, Math.min(108, r.dist));
      r.leap = Math.max(0, r.leap - dt * 1.6);
      if (r.tension > 92) r.redT += dt; else r.redT = Math.max(0, r.redT - dt * 2);
      if (r.tension < 12) r.slackT += dt; else r.slackT = Math.max(0, r.slackT - dt * 2);
      if (r.redT > 0.55 + this.upgrades.line * 0.35) { this.emit('snap'); this.loseFish('SNAP! The line broke — ease off when tension is red.'); }
      else if (r.slackT > 1.6) { this.emit('escape'); this.loseFish('Too much slack — the fish shook the hook free.'); }
      else if (r.dist <= 0) this.landFish();
      else if (r.dist >= 108) { this.emit('escape'); this.loseFish('It ran to the deep and was gone.'); }
    }
  }
  fishX() {
    if (!this.hooked) return this.bobber.x;
    const near = this.fisherX + 165;
    return near + (this.bobber.x - near) * (this.reel.dist / 100);
  }
  fishY() {
    const depth = WATER_Y + 26 + this.zone * 62;
    const leapY = WATER_Y - 66 * Math.sin(Math.min(1, this.reel.leap) * Math.PI);
    return this.reel.leap > 0.05 ? leapY : depth + Math.sin(this.time * 7) * 7;
  }
}
