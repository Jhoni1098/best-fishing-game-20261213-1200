// The twelve original species of Lantern Tide, by depth zone. Rarity drives
// weight, value, fight strength and the colour of the catch card. `dusk`
// species only bite in the last third of the day (or sooner with a lantern).
export const SPECIES = [
  { id:'minnow',  name:'Puddle Minnow',    zone:0, rarity:'Common',    kg:[0.05,0.4],  coins:6,   fight:0.35, body:'#9fd8e8', fin:'#5aa7c4', belly:'#e8f7fb' },
  { id:'perch',   name:'Sunperch',         zone:0, rarity:'Common',    kg:[0.3,1.4],   coins:14,  fight:0.55, body:'#f2b544', fin:'#d96c2c', belly:'#ffe9b8' },
  { id:'darter',  name:'Reed Darter',      zone:0, rarity:'Uncommon',  kg:[0.4,1.8],   coins:26,  fight:0.8,  body:'#57c98a', fin:'#1f7a4d', belly:'#dff5e6' },
  { id:'koi',     name:'Ember Koi',        zone:0, rarity:'Rare',      kg:[1.2,4.5],   coins:85,  fight:1.15, body:'#f6f0e6', fin:'#e64b35', belly:'#ffffff', spots:'#e64b35' },
  { id:'carp',    name:'Velvet Carp',      zone:1, rarity:'Common',    kg:[0.8,3.2],   coins:22,  fight:0.9,  body:'#b08968', fin:'#7f5539', belly:'#e6ccb2' },
  { id:'trout',   name:'Mist Trout',       zone:1, rarity:'Uncommon',  kg:[0.7,3.8],   coins:44,  fight:1.1,  body:'#7fb3c8', fin:'#e88ca0', belly:'#f4e9ec', spots:'#33566b' },
  { id:'pike',    name:'Thorn Pike',       zone:1, rarity:'Rare',      kg:[2.0,7.5],   coins:110, fight:1.5,  body:'#4e7a51', fin:'#2d4a32', belly:'#d9e6c3' },
  { id:'eel',     name:'Glass Eel',        zone:1, rarity:'Epic',      kg:[0.6,2.6],   coins:190, fight:1.35, body:'#bfe9ff', fin:'#6fc3df', belly:'#ffffff', eel:true },
  { id:'catfish', name:'Mudfather Catfish',zone:2, rarity:'Uncommon',  kg:[3.0,11.0],  coins:70,  fight:1.6,  body:'#5b5f7a', fin:'#33364d', belly:'#c9cbdd', whiskers:true },
  { id:'sturgeon',name:'Starfall Sturgeon',zone:2, rarity:'Rare',      kg:[4.0,16.0],  coins:210, fight:1.9,  body:'#46617e', fin:'#22384f', belly:'#d7e6f2', spots:'#ffd76a' },
  { id:'lantern', name:'Lanternfish',      zone:2, rarity:'Epic',      kg:[0.5,2.2],   coins:320, fight:1.5,  body:'#2c3e70', fin:'#57e6c9', belly:'#b8fff2', glow:true, dusk:true },
  { id:'levi',    name:'Gilded Leviathan', zone:2, rarity:'Legendary', kg:[12.0,38.0], coins:900, fight:2.6,  body:'#d9a441', fin:'#8a5a17', belly:'#ffe9a8', glow:true, dusk:true },
];
export const RARITY_COLOR = { Common:'#cfe3ee', Uncommon:'#7ee2a0', Rare:'#6fc3ff', Epic:'#c792ff', Legendary:'#ffd76a' };
export const RARITY_WEIGHT = { Common:100, Uncommon:42, Rare:15, Epic:5, Legendary:1.2 };
export const ZONES = [
  { name:'Shallows', depth:'0–3 m',  tint:'rgba(140,220,230,0.10)' },
  { name:'Midwater', depth:'3–9 m',  tint:'rgba(40,110,180,0.12)' },
  { name:'The Deep', depth:'9 m +',  tint:'rgba(8,20,70,0.22)' },
];
export const UPGRADES = [
  { id:'rod',     name:'Cedar Rod',      max:5, base:60,  blurb:'+cast reach, calmer tension' },
  { id:'line',    name:'Silk Line',      max:5, base:50,  blurb:'line forgives red tension longer' },
  { id:'lure',    name:'Firefly Lure',   max:5, base:70,  blurb:'faster bites, rarer fish' },
  { id:'lantern', name:'Pier Lantern',   max:3, base:90,  blurb:'dusk fish bite earlier each level' },
  { id:'creel',   name:'Woven Creel',    max:5, base:45,  blurb:'+25% sale value per level' },
];
export function upgradeCost(u, level) { return Math.round(u.base * Math.pow(1.85, level)); }
