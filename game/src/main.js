// Lantern Vale — game loop, input, quests and routing. Wren the courier
// carries ten parcels across one open valley; every system here exists
// to make choosing a route interesting: roads vs cross-country, bridges
// vs wading, scooter vs boots, timer bonus vs shard detours.
import { WORLD, LANDMARKS, ROADS, BUILDINGS, NPCS, QUESTS, UPGRADES, SHARDS, landmark, dist, inWater } from './world.js';
import { drawWorld } from './render.js';
import { drawHud, drawBigMap, drawOverlay } from './hud.js';
import { ensureAudio, toggleMute, sfx, ambience } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
let W = 1280, H = 720;
function resize() {
  W = window.innerWidth; H = window.innerHeight;
  canvas.width = W; canvas.height = H;
}
window.addEventListener('resize', resize);
resize();

const params = new URLSearchParams(location.search);
const scene = params.get('scene');

const state = {
  player: { x: 1400, y: 2180, phase: 0, moving: false, jumpZ: 0, jumpV: 0 },
  vehicle: { x: 1460, y: 2140 },
  riding: false,
  camYaw: 0.35, camPitch: 0.42, camDist: 360,
  elapsed: 0, timeOfDay: 0.3, weather: 'clear', weatherTimer: 70,
  questIndex: 0, phase: 'pickup', questTimeLeft: QUESTS[0].mins * 60,
  coins: 20, xp: 0, level: 1, stamina: 1, speed: 0,
  collected: new Set(), discovered: new Set(['emberwick']),
  upgrades: new Set(), npcs: NPCS.map((n) => ({ ...n, hx: n.x, hy: n.y, phase: Math.random() * 6, moving: false, tx: n.x, ty: n.y, wait: Math.random() * 3 })),
  target: null, targetName: '', targetDist: 0, route: [],
  prompt: '', toast: null, dialogue: null,
  showMap: false, showHelp: false, paused: false, won: false, wonUntil: 0,
  quest: QUESTS[0],
};
let stepTimer = 0;
let splashTimer = 0;

function toast(text, secs) { state.toast = { text, until: state.elapsed + (secs || 3.2) }; }
function say(who, line, secs) { state.dialogue = { who, line, until: state.elapsed + (secs || 5) }; }

// --- routing: Dijkstra over the road graph, so the gold line on the
// minimap is a real road route the player may follow or ignore.
const graph = new Map();
function nodeKey(x, y) { return `${x},${y}`; }
for (const road of ROADS) {
  for (let i = 0; i < road.length; i++) {
    const [x, y] = road[i];
    if (!graph.has(nodeKey(x, y))) graph.set(nodeKey(x, y), { x, y, edges: [] });
    if (i > 0) {
      const [px, py] = road[i - 1];
      const w = dist(x, y, px, py);
      graph.get(nodeKey(x, y)).edges.push({ to: nodeKey(px, py), w });
      graph.get(nodeKey(px, py)).edges.push({ to: nodeKey(x, y), w });
    }
  }
}
function nearestNode(x, y) {
  let best = null, bd = 1e18;
  for (const [k, n] of graph) { const d = dist(x, y, n.x, n.y); if (d < bd) { bd = d; best = k; } }
  return best;
}
function computeRoute() {
  if (!state.target) { state.route = []; return; }
  const start = nearestNode(state.player.x, state.player.y);
  const goal = nearestNode(state.target.x, state.target.y);
  const dists = new Map([[start, 0]]), prev = new Map(), seen = new Set();
  while (true) {
    let cur = null, cd = 1e18;
    for (const [k, d] of dists) if (!seen.has(k) && d < cd) { cd = d; cur = k; }
    if (!cur || cur === goal) break;
    seen.add(cur);
    for (const e of graph.get(cur).edges) {
      const nd = cd + e.w;
      if (nd < (dists.get(e.to) ?? 1e18)) { dists.set(e.to, nd); prev.set(e.to, cur); }
    }
  }
  const path = [];
  let cur = goal;
  while (cur) { const n = graph.get(cur); path.unshift([n.x, n.y]); cur = prev.get(cur); }
  state.route = [[state.player.x, state.player.y], ...path, [state.target.x, state.target.y]];
}

function refreshQuest() {
  state.quest = QUESTS[state.questIndex] || null;
  if (!state.quest) { state.target = null; state.route = []; return; }
  const lm = landmark(state.phase === 'pickup' ? state.quest.from : state.quest.to);
  state.target = { x: lm.x, y: lm.y };
  state.targetName = lm.name;
  computeRoute();
}

function save() {
  if (scene) return;
  try {
    localStorage.setItem('lantern-vale', JSON.stringify({
      questIndex: state.questIndex, phase: state.phase, coins: state.coins, xp: state.xp,
      collected: [...state.collected], discovered: [...state.discovered], upgrades: [...state.upgrades],
      x: state.player.x, y: state.player.y,
    }));
  } catch (e) { /* private mode: the Vale simply forgets */ }
}
function load() {
  if (scene || params.has('fresh')) return;
  try {
    const s = JSON.parse(localStorage.getItem('lantern-vale') || 'null');
    if (!s) return;
    state.questIndex = Math.min(s.questIndex || 0, QUESTS.length);
    state.phase = s.phase || 'pickup';
    state.coins = s.coins ?? 20; state.xp = s.xp || 0;
    state.collected = new Set(s.collected || []);
    state.discovered = new Set(s.discovered || ['emberwick']);
    state.upgrades = new Set(s.upgrades || []);
    state.player.x = s.x ?? 1400; state.player.y = s.y ?? 2180;
    state.level = 1 + Math.floor(state.xp / 150);
  } catch (e) { /* a fresh Vale */ }
}

// Screenshot scenes stage real gameplay states (same code paths a player
// reaches), so the cover shows the game exactly as it plays.
function stageScene(name) {
  const scenes = {
    cover: { x: 1615, y: 1845, yaw: 0.12, pitch: 0.38, dist: 330, quest: 0, phase: 'deliver', riding: true, time: 0.47, coins: 145 },
    harbor: { x: 820, y: 1085, yaw: -0.85, pitch: 0.4, dist: 330, quest: 3, phase: 'deliver', riding: false, time: 0.24, coins: 230 },
    observatory: { x: 1875, y: 880, yaw: 0.62, pitch: 0.4, dist: 350, quest: 5, phase: 'deliver', riding: true, time: 0.66, coins: 410 },
    falls: { x: 1385, y: 640, yaw: 0.18, pitch: 0.4, dist: 330, quest: 9, phase: 'deliver', riding: false, time: 0.08, coins: 640 },
  };
  const s = scenes[name];
  if (!s) return;
  state.player.x = s.x; state.player.y = s.y;
  state.vehicle.x = s.riding ? s.x : s.x + 105; state.vehicle.y = s.riding ? s.y : s.y - 60;
  state.staged = true;
  state.camYaw = s.yaw; state.camPitch = s.pitch; state.camDist = s.dist;
  state.questIndex = s.quest; state.phase = s.phase;
  state.riding = s.riding; state.timeOfDay = s.time; state.coins = s.coins;
  state.elapsed = 12.5;
  state.questTimeLeft = QUESTS[s.quest].mins * 60 * 0.72;
  state.discovered = new Set(LANDMARKS.slice(0, 7).map((l) => l.id));
  state.collected = new Set([0, 1, 2, 4, 7, 11]);
  state.level = 3;
  state.player.moving = true; state.player.phase = 2.2;
  refreshQuest();
}

// --- input
const keys = new Set();
let dragging = false, lastMX = 0, lastMY = 0;
window.addEventListener('keydown', (e) => {
  ensureAudio();
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  if (k === 'm') state.showMap = !state.showMap;
  if (k === 'h') state.showHelp = !state.showHelp;
  if (k === 'p') state.paused = !state.paused;
  if (k === 'n') toast(toggleMute() ? '🔇 Sound off' : '🔊 Sound on', 1.6);
  if (k === 'r') restart();
  if (k === 'e') interact();
  if (k === 'f') handOver();
  if (k === 'b') buyUpgrade();
  if (k === ' ' && state.player.jumpZ === 0 && !state.riding) { state.player.jumpV = 300; sfx.jump(); }
  keys.add(k);
});
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
canvas.addEventListener('pointerdown', (e) => {
  ensureAudio();
  if (state.showHelp) { state.showHelp = false; return; }
  if (state.showMap) {
    const size = Math.min(W, H) - 150;
    const mx = (W - size) / 2, my = (H - size) / 2 + 24;
    if (e.clientX > mx && e.clientX < mx + size && e.clientY > my && e.clientY < my + size) {
      state.waypoint = { x: ((e.clientX - mx) / size) * WORLD.w, y: ((e.clientY - my) / size) * WORLD.h };
      state.target = state.waypoint; state.targetName = 'Waypoint';
      computeRoute(); toast('⚑ Waypoint set — follow the gold route', 2.4);
      state.showMap = false;
    }
    return;
  }
  dragging = true; lastMX = e.clientX; lastMY = e.clientY;
});
window.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  state.camYaw += (e.clientX - lastMX) * 0.005;
  state.camPitch = Math.max(0.16, Math.min(0.85, state.camPitch + (e.clientY - lastMY) * 0.003));
  lastMX = e.clientX; lastMY = e.clientY;
});
window.addEventListener('pointerup', () => { dragging = false; });
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  state.camDist = Math.max(210, Math.min(560, state.camDist + Math.sign(e.deltaY) * 36));
}, { passive: false });

function restart() {
  state.questIndex = 0; state.phase = 'pickup'; state.coins = 20; state.xp = 0; state.level = 1;
  state.collected = new Set(); state.discovered = new Set(['emberwick']); state.upgrades = new Set();
  state.player.x = 1400; state.player.y = 2180; state.vehicle.x = 1460; state.vehicle.y = 2140;
  state.riding = false; state.won = false;
  state.questTimeLeft = QUESTS[0].mins * 60;
  refreshQuest(); save();
  toast('🏮 A new courier season begins in Emberwick', 3);
  say('Mabel · Postmistress', QUESTS[0].line);
}

function nearestNpc(maxD) {
  let best = null, bd = maxD;
  for (const n of state.npcs) { const d = dist(state.player.x, state.player.y, n.x, n.y); if (d < bd) { bd = d; best = n; } }
  return best;
}
function interact() {
  const vd = dist(state.player.x, state.player.y, state.vehicle.x, state.vehicle.y);
  if (state.riding) { state.riding = false; toast('🛵 Parked the Sun-Scooter', 1.8); return; }
  if (vd < 95) { state.riding = true; sfx.mount(); toast('🛵 Sun-Scooter — Shift to boost', 2); return; }
  const npc = nearestNpc(110);
  if (npc) { say(`${npc.name} · ${npc.role}`, npc.line); sfx.accept(); }
}
function buyUpgrade() {
  const fen = state.npcs.find((n) => n.name === 'Fen');
  if (dist(state.player.x, state.player.y, fen.x, fen.y) > 150) return;
  const next = UPGRADES.find((u) => !state.upgrades.has(u.id));
  if (!next) { say('Fen · Market Trader', 'You own the whole stall, courier.'); return; }
  if (state.coins < next.cost) { sfx.denied(); say('Fen · Market Trader', `${next.name} is ${next.cost} coins. Deliver a few more parcels.`); return; }
  state.coins -= next.cost; state.upgrades.add(next.id); sfx.buy();
  toast(`✦ Bought ${next.name}: ${next.desc}`, 3.4); save();
}
function handOver() {
  if (!state.quest || !state.target) return;
  if (dist(state.player.x, state.player.y, state.target.x, state.target.y) > 165) return;
  const q = state.quest;
  if (state.phase === 'pickup') {
    state.phase = 'deliver';
    state.questTimeLeft = q.mins * 60;
    sfx.accept();
    say(`${q.giver}`, q.line);
    toast(`✉ Carrying ${q.parcel} → ${landmark(q.to).name}`, 3.4);
  } else {
    let reward = q.reward;
    if (state.upgrades.has('satchel')) reward = Math.round(reward * 1.5);
    const bonus = state.questTimeLeft > 0 ? Math.round(reward * 0.4 * (state.questTimeLeft / (q.mins * 60))) : 0;
    state.coins += reward + bonus;
    state.xp += reward;
    const newLevel = 1 + Math.floor(state.xp / 150);
    sfx.deliver();
    toast(`✉ Delivered! +${reward} coins${bonus ? ` +${bonus} swift bonus` : ''}`, 3.6);
    if (newLevel > state.level) { state.level = newLevel; setTimeout(() => toast(`⭐ Courier Level ${newLevel}!`, 3), 900); }
    state.questIndex += 1;
    state.phase = 'pickup';
    if (state.questIndex >= QUESTS.length) {
      state.won = true; state.wonUntil = state.elapsed + 14;
      say('Mabel · Postmistress', 'The Festival Lantern burns, Wren. The Vale rides home by its light.');
    } else {
      const nq = QUESTS[state.questIndex];
      say(nq.giver, `Next parcel waits at ${landmark(nq.from).name}.`);
    }
  }
  refreshQuest(); save();
}

function collide(x, y) {
  for (const b of BUILDINGS) {
    const hw = b.w / 2 + 16, hd = b.d / 2 + 16;
    if (Math.abs(x - b.x) < hw && Math.abs(y - b.y) < hd) {
      const pushX = hw - Math.abs(x - b.x), pushY = hd - Math.abs(y - b.y);
      if (pushX < pushY) x = b.x + Math.sign(x - b.x || 1) * hw;
      else y = b.y + Math.sign(y - b.y || 1) * hd;
    }
  }
  return [Math.max(40, Math.min(WORLD.w - 40, x)), Math.max(40, Math.min(WORLD.h - 40, y))];
}

function update(dt) {
  state.elapsed += dt;
  state.timeOfDay = (state.timeOfDay + dt / 360) % 1;
  state.weatherTimer -= dt;
  if (state.weatherTimer <= 0) {
    state.weatherTimer = 65 + Math.random() * 50;
    state.weather = Math.random() < 0.28 ? 'rain' : 'clear';
    if (state.weather === 'rain') toast('🌧 Rain over the Vale — roads still run true', 2.6);
  }
  ambience(dt, state.timeOfDay > 0.58 && state.timeOfDay < 0.94);
  if (state.quest && state.phase === 'deliver') state.questTimeLeft = Math.max(0, state.questTimeLeft - dt);

  // movement, camera-relative so W always rides away from the viewer
  let mx = 0, my = 0;
  if (keys.has('w') || keys.has('arrowup')) my -= 1;
  if (keys.has('s') || keys.has('arrowdown')) my += 1;
  if (keys.has('a') || keys.has('arrowleft')) mx -= 1;
  if (keys.has('d') || keys.has('arrowright')) mx += 1;
  const moving = (mx !== 0 || my !== 0);
  const p = state.player;
  p.moving = moving;
  const sprint = keys.has('shift') && state.stamina > 0.02;
  if (moving) {
    const sin = Math.sin(state.camYaw), cos = Math.cos(state.camYaw);
    // forward on the ground is (sin yaw, -cos yaw); right is (cos yaw, sin yaw)
    let dx = sin * -my + cos * mx;
    let dy = -cos * -my + sin * mx;
    const len = Math.hypot(dx, dy) || 1; dx /= len; dy /= len;
    let speed = state.riding ? 430 : 235;
    if (state.riding && state.upgrades.has('booster')) speed *= 1.35;
    if (!state.riding && state.upgrades.has('boots')) speed *= 1.25;
    if (sprint) { speed *= state.riding ? 1.55 : 1.45; state.stamina = Math.max(0, state.stamina - dt * 0.32); }
    if (inWater(p.x, p.y) && !state.riding) {
      speed *= 0.45;
      splashTimer -= dt;
      if (splashTimer <= 0) { splashTimer = 0.4; sfx.splash(); }
    }
    const [nx, ny] = collide(p.x + dx * speed * dt, p.y + dy * speed * dt);
    p.x = nx; p.y = ny;
    p.phase += dt * (state.riding ? 4 : sprint ? 13 : 10);
    state.speed = speed / 14;
    stepTimer -= dt;
    if (!state.riding && stepTimer <= 0) { stepTimer = sprint ? 0.26 : 0.36; sfx.step(); }
  } else {
    state.speed = Math.max(0, state.speed - dt * 30);
    state.stamina = Math.min(1, state.stamina + dt * 0.22);
  }
  if (state.riding) { state.vehicle.x = p.x; state.vehicle.y = p.y; }
  if (p.jumpV !== 0 || p.jumpZ > 0) {
    p.jumpZ += p.jumpV * dt; p.jumpV -= 900 * dt;
    if (p.jumpZ <= 0) { p.jumpZ = 0; p.jumpV = 0; }
  }
  // townsfolk wander their home patch
  for (const n of state.npcs) {
    n.wait -= dt;
    const d = dist(n.x, n.y, n.tx, n.ty);
    if (d < 8) {
      n.moving = false;
      if (n.wait <= 0) { n.tx = n.hx + (Math.random() - 0.5) * 260; n.ty = n.hy + (Math.random() - 0.5) * 260; n.wait = 2 + Math.random() * 4; }
    } else {
      n.moving = true; n.phase += dt * 8;
      n.x += ((n.tx - n.x) / d) * 52 * dt;
      n.y += ((n.ty - n.y) / d) * 52 * dt;
    }
  }
  // discovery and shards (staged screenshot scenes stay clean)
  for (const lm of state.staged ? [] : LANDMARKS) {
    if (!state.discovered.has(lm.id) && dist(p.x, p.y, lm.x, lm.y) < 300) {
      state.discovered.add(lm.id); state.coins += 25; sfx.discover();
      toast(`⚑ Discovered ${lm.name} · +25 coins`, 3.6);
      say(lm.name, lm.blurb, 4); save();
    }
  }
  for (const sh of state.staged ? [] : SHARDS) {
    if (!state.collected.has(sh.id) && dist(p.x, p.y, sh.x, sh.y) < 62) {
      state.collected.add(sh.id); state.coins += 10; sfx.pickup();
      toast(`✦ Lantern shard ${state.collected.size}/24 · +10 coins`, 2.4); save();
    }
  }
  // prompt + target bookkeeping, route refreshed as the courier moves
  if (state.target) {
    state.targetDist = dist(p.x, p.y, state.target.x, state.target.y);
    if (!update.routeTimer || state.elapsed > update.routeTimer) {
      update.routeTimer = state.elapsed + 0.8;
      computeRoute();
    }
  }
  state.prompt = '';
  const vd = dist(p.x, p.y, state.vehicle.x, state.vehicle.y);
  if (state.quest && state.target && state.targetDist < 165) {
    state.prompt = state.phase === 'pickup'
      ? `F — Collect ${state.quest.parcel} from ${state.quest.giver}`
      : `F — Deliver ${state.quest.parcel} at ${state.targetName}`;
  } else if (state.riding) state.prompt = '';
  else if (vd < 95) state.prompt = 'E — Ride the Sun-Scooter';
  else {
    const npc = nearestNpc(110);
    if (npc) {
      state.prompt = npc.name === 'Fen'
        ? `E — Talk to Fen · B — Buy upgrade (${(UPGRADES.find((u) => !state.upgrades.has(u.id)) || {}).cost ?? '—'} coins)`
        : `E — Talk to ${npc.name}, ${npc.role}`;
    }
  }
}

load();
refreshQuest();
if (scene) stageScene(scene);
else if (state.questIndex === 0 && state.phase === 'pickup') say('Mabel · Postmistress', QUESTS[0].line, 7);
document.getElementById('boot').style.opacity = '0';
window.__vale = state; // play-test hook: lets a tester read the world state

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!state.paused && !state.showMap && !state.showHelp) update(dt);
  else state.elapsed += dt * 0.25;
  drawWorld(ctx, W, H, state);
  drawHud(ctx, W, H, state);
  if (state.showMap) drawBigMap(ctx, W, H, state);
  drawOverlay(ctx, W, H, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
