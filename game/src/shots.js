// Screenshot scenes (?shot=cover|cast|catch|shop): each stages a real game
// state through the same fields play produces, so the frame is the game
// itself — cover shows a fish on the line, catch shows the counted catch,
// shop shows what the day was worth.
import { SPECIES } from './species.js';

const byId = id => SPECIES.find(s => s.id === id);
function catchOf(id, kg, value) {
  const species = byId(id);
  return { species, kg, cm: Math.round(14 + Math.cbrt(kg) * 26), value, trophy: kg > species.kg[0] + (species.kg[1] - species.kg[0]) * 0.86 };
}
function seedLog(w) {
  w.log = {
    minnow: { count: 6, bestKg: 0.32 }, perch: { count: 4, bestKg: 1.21 },
    darter: { count: 2, bestKg: 1.44 }, carp: { count: 3, bestKg: 2.8 },
    trout: { count: 2, bestKg: 3.1 }, koi: { count: 1, bestKg: 3.9 },
    pike: { count: 1, bestKg: 5.6 }, catfish: { count: 1, bestKg: 8.4 },
  };
  w.totalCaught = 20;
}
export function stageShot(name, w) {
  seedLog(w);
  w.day = 3; w.coins = 386; w.soldToday = 184; w.caughtToday = 4;
  w.upgrades = { rod: 2, line: 1, lure: 2, lantern: 1, creel: 1 };
  w.creel = [catchOf('perch', 1.1, 19), catchOf('trout', 2.7, 58), catchOf('carp', 2.9, 31)];
  w.bestToday = w.creel[1];
  w.mouse = { x: 1010, y: 470 };
  if (name === 'cast') {
    w.state = 'charge'; w.dayT = 118; w.power = w.idealPower() - 0.02;
    w.say('Release in the GOLD band to land in The Deep!', 99);
  } else if (name === 'catch') {
    w.state = 'catch'; w.dayT = 74;
    w.lastCatch = catchOf('koi', 4.12, 148);
    w.creel.push(w.lastCatch); w.caughtToday = 4; w.bestToday = w.lastCatch;
    w.log.koi = { count: 2, bestKg: 4.12 };
    w.message = ''; w.messageT = 0;
  } else if (name === 'shop') {
    w.state = 'aim'; w.panel = 'shop'; w.dayT = 96;
    w.creel.push(catchOf('pike', 5.6, 132));
    w.message = ''; w.messageT = 0;
  } else { // cover: a Lanternfish leaping on the line at dusk
    w.state = 'reel'; w.dayT = 42; w.zone = 2;
    w.bobber = { x: 1020, y: 414, landed: true, sink: 1 };
    w.hooked = catchOf('lantern', 1.86, 412);
    w.reel = { dist: 42, tension: 67, surge: 1, surgeDir: 1, surgeT: 9, redT: 0, slackT: 0, holding: false, leap: 0.52 };
    w.say('A Lanternfish at last light — ease off the surge!', 99);
    for (let i = 0; i < 22; i++) w.splash(w.fishX() + (w.rng() - 0.5) * 60, 2);
    w.ripples.push({ x: w.fishX(), r: 34, a: 0.8 }, { x: w.fishX(), r: 58, a: 0.5 });
  }
  // settle ambient fish / particles for a lively still frame
  for (let i = 0; i < 30; i++) { const keep = w.state; w.step(1 / 60); if (w.state !== keep && name !== 'cover') w.state = keep; }
  if (name === 'cover') { w.reel.leap = 0.52; w.reel.tension = 67; w.reel.dist = 42; }
  if (name === 'cast') { w.state = 'charge'; w.power = w.idealPower() - 0.015; }
  w.events = [];
  return w;
}
