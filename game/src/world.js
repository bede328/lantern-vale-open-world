// Lantern Vale — the world itself: one hand-built valley, its roads,
// landmarks, townsfolk and the courier's delivery chain. Pure data plus
// small deterministic helpers; rendering lives in render.js.

export const WORLD = { w: 2800, h: 2800 };

// Landmarks are the valley's compass: each one is tall, coloured unlike
// its neighbours, and named on the map so a route can be planned by eye.
export const LANDMARKS = [
  { id: 'emberwick', name: 'Emberwick Town', x: 1400, y: 2050, kind: 'town', color: '#e2703a', blurb: 'Chimneys, market bells and the courier office.' },
  { id: 'windmill', name: 'Tallow Windmill', x: 760, y: 1500, kind: 'windmill', color: '#f2c14e', blurb: 'Its sails turn for every wind in the Vale.' },
  { id: 'observatory', name: 'Vesper Observatory', x: 2050, y: 620, kind: 'observatory', color: '#7fd4c1', blurb: 'A brass dome that charts the lantern stars.' },
  { id: 'keep', name: 'Thornkeep', x: 2250, y: 1500, kind: 'keep', color: '#b388eb', blurb: 'Old stone, new banners, one very proud gate.' },
  { id: 'lighthouse', name: 'Gullspire Light', x: 420, y: 520, kind: 'lighthouse', color: '#ff5d5d', blurb: 'The beam sweeps the lake road all night.' },
  { id: 'harbor', name: 'Minnow Harbor', x: 620, y: 980, kind: 'harbor', color: '#4ea8de', blurb: 'Boats, nets and the smell of smoked trout.' },
  { id: 'market', name: 'Bramble Market', x: 1650, y: 1650, kind: 'market', color: '#95d46a', blurb: 'Tents, upgrades and gossip by the crate.' },
  { id: 'grove', name: 'Eldergrove', x: 1150, y: 760, kind: 'grove', color: '#2ec4b6', blurb: 'The oldest tree in the Vale, hung with lanterns.' },
  { id: 'farm', name: 'Saffron Farm', x: 1950, y: 2250, kind: 'farm', color: '#ffb703', blurb: 'Golden rows that wave at passing couriers.' },
  { id: 'falls', name: 'Mirror Falls', x: 1500, y: 380, kind: 'falls', color: '#90e0ef', blurb: 'A waterfall that doubles every sunset.' },
];

// Roads join the landmarks; the route line the courier follows is drawn
// along these, so choosing a road is a real decision, not decoration.
export const ROADS = [
  [[1400, 2050], [1650, 1650], [2250, 1500]],
  [[1400, 2050], [760, 1500], [620, 980], [420, 520]],
  [[1650, 1650], [1150, 760], [1500, 380], [2050, 620]],
  [[1400, 2050], [1950, 2250]],
  [[760, 1500], [1150, 760]],
  [[2250, 1500], [2050, 620]],
  [[620, 980], [1150, 760]],
  [[1650, 1650], [2050, 620]],
];

// Ground patches: fields, forest floor, sand and rock, laid under roads.
export const PATCHES = [
  { x: 0, y: 0, w: 2800, h: 2800, color: '#69a84f' },
  { x: 0, y: 0, w: 900, h: 1250, color: '#5d9c8f' },
  { x: 1750, y: 1900, w: 1050, h: 900, color: '#d9b45b' },
  { x: 900, y: 420, w: 800, h: 700, color: '#3e7d4e' },
  { x: 1900, y: 0, w: 900, h: 1100, color: '#7d8f69' },
  { x: 0, y: 1900, w: 1100, h: 900, color: '#86b364' },
  { x: 1150, y: 1750, w: 700, h: 650, color: '#c9a86a' },
];

// The lake and river are crossable by the two bridges; everywhere else
// the water slows a courier to a wade, so the bridges matter.
export const WATER = [
  { x: 0, y: 300, w: 560, h: 900, color: '#2a9dcc' },
  { x: 1380, y: 0, w: 150, h: 1250, color: '#35b6d9' },
];
export const BRIDGES = [
  { x: 560, y: 900, w: 260, h: 90, angle: 0 },
  { x: 1330, y: 820, w: 260, h: 90, angle: 0 },
];

// Buildings: x, y, footprint w/d, height, wall, roof. Towns are clusters
// around their landmark; a few lone cottages reward leaving the road.
function house(x, y, w, d, h, wall, roof) { return { x, y, w, d, h, wall, roof }; }
export const BUILDINGS = [
  // Emberwick Town
  house(1280, 1980, 90, 80, 95, '#f4e3c1', '#c1443c'), house(1400, 1960, 100, 85, 120, '#ffe8d6', '#9d4edd'),
  house(1520, 1990, 85, 80, 85, '#e9f5db', '#386641'), house(1310, 2140, 95, 80, 105, '#fff3b0', '#bc6c25'),
  house(1480, 2150, 90, 85, 90, '#fde2e4', '#c1443c'), house(1400, 2280, 110, 90, 130, '#e0fbfc', '#3d5a80'),
  house(1210, 2080, 75, 70, 75, '#fefae0', '#606c38'), house(1590, 2090, 80, 75, 95, '#faedcd', '#9d4edd'),
  // Bramble Market tents and stalls
  house(1560, 1580, 80, 70, 60, '#ffcf56', '#e2703a'), house(1740, 1580, 80, 70, 60, '#95d46a', '#386641'),
  house(1560, 1740, 80, 70, 60, '#4ea8de', '#3d5a80'), house(1740, 1740, 80, 70, 60, '#ff8fab', '#c1443c'),
  house(1650, 1490, 95, 80, 80, '#fff3b0', '#bc6c25'),
  // Minnow Harbor
  house(660, 900, 85, 75, 80, '#caf0f8', '#0077b6'), house(700, 1060, 80, 70, 70, '#ffe5d9', '#e2703a'),
  house(560, 1120, 75, 70, 65, '#e9f5db', '#386641'),
  // Saffron Farm barns
  house(1880, 2180, 110, 85, 85, '#e76f51', '#9d0208'), house(2040, 2320, 90, 75, 70, '#f4a261', '#bc6c25'),
  // Lone cottages
  house(980, 1180, 80, 70, 75, '#fefae0', '#606c38'), house(2350, 950, 85, 75, 90, '#e0fbfc', '#3d5a80'),
  house(1050, 2450, 85, 75, 80, '#fde2e4', '#c1443c'), house(2450, 1950, 80, 70, 75, '#fff3b0', '#386641'),
];

// Deterministic scatter so every visit finds the same valley.
function mulberry(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rng = mulberry(20261224);
export const TREES = [];
for (let i = 0; i < 340; i++) {
  const x = 60 + rng() * 2680, y = 60 + rng() * 2680;
  if (x < 580 && y > 280 && y < 1220) continue;           // not in the lake
  if (Math.abs(x - 1455) < 110 && y < 1270) continue;     // not in the river
  TREES.push({ x, y, s: 0.75 + rng() * 0.9, pine: rng() < 0.55, hue: rng() });
}
export const ROCKS = [];
for (let i = 0; i < 90; i++) ROCKS.push({ x: 60 + rng() * 2680, y: 60 + rng() * 2680, s: 0.5 + rng() * 1.3 });
export const FLOWERS = [];
for (let i = 0; i < 260; i++) FLOWERS.push({ x: 40 + rng() * 2720, y: 40 + rng() * 2720, c: ['#ffd166', '#ff8fab', '#ffffff', '#c77dff'][i % 4] });

// Lantern shards: the collectible that pulls couriers off the road.
export const SHARDS = [
  [900, 1850], [1150, 1300], [1850, 1350], [2100, 1050], [700, 700], [1300, 560],
  [1750, 850], [2400, 1250], [1000, 2250], [2200, 2450], [500, 1650], [1550, 1150],
  [1250, 950], [1950, 1750], [850, 2450], [2500, 700], [350, 1350], [1650, 450],
  [1150, 2050], [2050, 2050], [650, 2050], [2350, 2250], [1450, 1450], [950, 450],
].map(([x, y], i) => ({ id: i, x, y }));

// Townsfolk wander small loops and always have one line worth hearing.
export const NPCS = [
  { name: 'Mabel', role: 'Postmistress', x: 1400, y: 2030, color: '#c1443c', line: 'Every parcel in the Vale rides on your scarf, Wren.' },
  { name: 'Old Tam', role: 'Ferryman', x: 680, y: 980, color: '#0077b6', line: 'Lake is calm. The gulls are plotting something.' },
  { name: 'Pru', role: 'Miller', x: 800, y: 1540, color: '#bc6c25', line: 'Windmill turns, flour falls, bread rises. Simple.' },
  { name: 'Cassian', role: 'Stargazer', x: 2010, y: 680, color: '#3d5a80', line: 'Tonight the lantern stars spell a road home.' },
  { name: 'Brida', role: 'Gatekeeper', x: 2210, y: 1560, color: '#7b2cbf', line: 'Thornkeep stands. Mostly. Mind the banner.' },
  { name: 'Fen', role: 'Market Trader', x: 1650, y: 1680, color: '#386641', line: 'Upgrades! Boots, boosters, and one suspicious compass.' },
  { name: 'Saffra', role: 'Farmer', x: 1960, y: 2220, color: '#e76f51', line: 'Saffron rows wave at couriers. Wave back.' },
  { name: 'Lio', role: 'Lampkeeper', x: 470, y: 600, color: '#d00000', line: 'Gullspire never sleeps, so neither do I. Much.' },
];

// The delivery chain: ten parcels, each leg teaching a new road.
export const QUESTS = [
  { from: 'emberwick', to: 'market', parcel: 'a crate of plum jam', reward: 30, mins: 3, giver: 'Mabel', line: 'Fen at Bramble Market is out of plum jam. Again.' },
  { from: 'market', to: 'windmill', parcel: 'a sack of copper gears', reward: 40, mins: 4, giver: 'Fen', line: 'Pru needs gears before the sails learn to sulk.' },
  { from: 'windmill', to: 'harbor', parcel: 'a barrel of fine flour', reward: 45, mins: 4, giver: 'Pru', line: 'Old Tam bakes harbor bread with this. Do not drop it in the lake.' },
  { from: 'harbor', to: 'lighthouse', parcel: 'a tin of lamp oil', reward: 55, mins: 4, giver: 'Old Tam', line: 'Lio keeps the light. You keep Lio supplied.' },
  { from: 'lighthouse', to: 'grove', parcel: 'a bundle of wick cord', reward: 60, mins: 5, giver: 'Lio', line: 'The Eldergrove lanterns are thirsty for cord.' },
  { from: 'grove', to: 'observatory', parcel: 'a star chart in a tube', reward: 75, mins: 5, giver: 'the Grove Keeper', line: 'Cassian charts what the lanterns already know.' },
  { from: 'observatory', to: 'keep', parcel: 'a brass telescope lens', reward: 85, mins: 5, giver: 'Cassian', line: 'Brida wants to see trouble coming. Politely.' },
  { from: 'keep', to: 'farm', parcel: 'a sealed seed order', reward: 80, mins: 5, giver: 'Brida', line: 'Saffra plants what Thornkeep protects.' },
  { from: 'farm', to: 'emberwick', parcel: 'a hamper of saffron buns', reward: 90, mins: 5, giver: 'Saffra', line: 'Mabel has earned every bun in this hamper.' },
  { from: 'emberwick', to: 'falls', parcel: 'the Festival Lantern', reward: 160, mins: 7, giver: 'Mabel', line: 'Light Mirror Falls, Wren. The whole Vale is watching.' },
];

export const UPGRADES = [
  { id: 'boots', name: 'Swift Boots', cost: 60, desc: '+25% running speed' },
  { id: 'booster', name: 'Scooter Booster', cost: 120, desc: '+35% scooter speed' },
  { id: 'satchel', name: 'Bottomless Satchel', cost: 90, desc: '+50% delivery rewards' },
];

export function landmark(id) { return LANDMARKS.find((l) => l.id === id); }
export function dist(ax, ay, bx, by) { return Math.hypot(bx - ax, by - ay); }
export function inWater(x, y) {
  for (const b of BRIDGES) if (Math.abs(x - (b.x + b.w / 2)) < b.w / 2 && Math.abs(y - (b.y + b.h / 2)) < b.h / 2 + 14) return false;
  return WATER.some((w) => x > w.x && x < w.x + w.w && y > w.y && y < w.y + w.h);
}
