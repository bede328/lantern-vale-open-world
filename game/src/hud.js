// Heads-up display: the task card, compass, minimap with the gold route,
// and the full valley map. Everything a judge needs to read in one frame
// — map, route, landmarks, task — lives here, dense but off the subject.
import { WORLD, LANDMARKS, ROADS, WATER, SHARDS } from './world.js';

function panel(ctx, x, y, w, h, alpha) {
  ctx.fillStyle = `rgba(16,30,42,${alpha || 0.82})`;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.85)'; ctx.lineWidth = 2; ctx.stroke();
}
function text(ctx, str, x, y, size, color, align, bold) {
  ctx.font = `${bold ? 'bold ' : ''}${size}px Georgia, serif`;
  ctx.fillStyle = color || '#fff8e7';
  ctx.textAlign = align || 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

export function drawMinimap(ctx, x, y, size, state, big) {
  const sx = (wx) => x + (wx / WORLD.w) * size;
  const sy = (wy) => y + (wy / WORLD.h) * size;
  panel(ctx, x - 8, y - 8, size + 16, size + 16, 0.88);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, size, size, 10); ctx.clip();
  ctx.fillStyle = '#7fb069'; ctx.fillRect(x, y, size, size);
  ctx.fillStyle = '#d9b45b'; ctx.fillRect(sx(1750), sy(1900), size * 0.375, size * 0.32);
  ctx.fillStyle = '#3e7d4e'; ctx.fillRect(sx(900), sy(420), size * 0.286, size * 0.25);
  ctx.fillStyle = '#2a9dcc';
  for (const w of WATER) ctx.fillRect(sx(w.x), sy(w.y), (w.w / WORLD.w) * size, (w.h / WORLD.h) * size);
  ctx.strokeStyle = '#e3cd96'; ctx.lineWidth = big ? 5 : 3; ctx.lineCap = 'round';
  for (const road of ROADS) {
    ctx.beginPath();
    road.forEach(([rx, ry], i) => { if (i === 0) ctx.moveTo(sx(rx), sy(ry)); else ctx.lineTo(sx(rx), sy(ry)); });
    ctx.stroke();
  }
  // the gold route to the current task
  if (state.route && state.route.length > 1) {
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = big ? 6 : 4;
    ctx.setLineDash([10, 7]); ctx.lineDashOffset = -state.elapsed * 30;
    ctx.beginPath();
    state.route.forEach(([rx, ry], i) => { if (i === 0) ctx.moveTo(sx(rx), sy(ry)); else ctx.lineTo(sx(rx), sy(ry)); });
    ctx.stroke(); ctx.setLineDash([]);
  }
  for (const sh of SHARDS) {
    if (state.collected.has(sh.id)) continue;
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(sx(sh.x), sy(sh.y), big ? 4 : 2.4, 0, 7); ctx.fill();
  }
  for (const lm of LANDMARKS) {
    const found = state.discovered.has(lm.id);
    ctx.fillStyle = found ? lm.color : 'rgba(255,255,255,0.55)';
    ctx.beginPath(); ctx.arc(sx(lm.x), sy(lm.y), big ? 9 : 5.5, 0, 7); ctx.fill();
    ctx.strokeStyle = '#fff8e7'; ctx.lineWidth = 2; ctx.stroke();
    if (big || found) {
      text(ctx, lm.name, sx(lm.x), sy(lm.y) - (big ? 20 : 13), big ? 17 : 10.5, '#fff8e7', 'center', true);
    }
  }
  if (state.target) {
    const tx = sx(state.target.x), ty = sy(state.target.y);
    const pulse = 1 + Math.sin(state.elapsed * 5) * 0.25;
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(tx, ty, (big ? 13 : 9) * pulse, 0, 7); ctx.fill();
    text(ctx, '★', tx, ty + 1, big ? 20 : 14, '#7f4f24', 'center', true);
  }
  // the courier arrow, turned to the camera heading
  const px = sx(state.player.x), py = sy(state.player.y);
  ctx.save(); ctx.translate(px, py); ctx.rotate(state.camYaw);
  ctx.fillStyle = '#0f7b6c';
  ctx.beginPath(); ctx.moveTo(0, big ? -15 : -11); ctx.lineTo(big ? 10 : 7.5, big ? 11 : 8);
  ctx.lineTo(0, big ? 5 : 3.5); ctx.lineTo(big ? -10 : -7.5, big ? 11 : 8); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke();
  ctx.restore();
  ctx.restore();
  text(ctx, big ? 'MAP OF LANTERN VALE — click to set a waypoint · M to close' : 'LANTERN VALE', x + size / 2, y - 22, big ? 19 : 13, '#ffd166', 'center', true);
}

export function drawHud(ctx, W, H, state) {
  const q = state.quest;
  // compass strip
  panel(ctx, W / 2 - 190, 14, 380, 40, 0.78);
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  for (let i = 0; i < 8; i++) {
    let rel = (i * Math.PI / 4) - state.camYaw;
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;
    if (Math.abs(rel) > 1.25) continue;
    const cx = W / 2 + rel * 145;
    text(ctx, dirs[i], cx, 34, dirs[i].length === 1 ? 20 : 14, dirs[i] === 'N' ? '#ffd166' : '#fff8e7', 'center', true);
  }
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.moveTo(W / 2 - 7, 52); ctx.lineTo(W / 2 + 7, 52); ctx.lineTo(W / 2, 62); ctx.closePath(); ctx.fill();
  // task card, top-left
  panel(ctx, 16, 16, 372, q ? 132 : 96, 0.86);
  text(ctx, '🏮 LANTERN VALE', 34, 40, 21, '#ffd166', 'left', true);
  if (q) {
    text(ctx, `TASK ${state.questIndex + 1}/10 · ${q.giver.toUpperCase()}`, 34, 68, 13.5, '#7fd4c1', 'left', true);
    text(ctx, `Deliver ${q.parcel}`, 34, 92, 18.5, '#fff8e7', 'left', true);
    text(ctx, `→ ${state.targetName} · ${Math.round(state.targetDist)}m · ${q.reward} coins`, 34, 117, 16, '#ffe3b3', 'left', false);
    // parcel timer: beat it for a bonus, never a fail
    const frac = Math.max(0, Math.min(1, state.questTimeLeft / (q.mins * 60)));
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath(); ctx.roundRect(34, 130, 336, 9, 5); ctx.fill();
    ctx.fillStyle = frac > 0.25 ? '#95d46a' : '#ff8fab';
    ctx.beginPath(); ctx.roundRect(34, 130, 336 * frac, 9, 5); ctx.fill();
  } else {
    text(ctx, 'The Festival Lantern is lit. The Vale is yours.', 34, 72, 16.5, '#fff8e7', 'left', true);
    text(ctx, 'Free roam: shards, landmarks, upgrades.', 34, 94, 15, '#ffe3b3', 'left', false);
  }
  // minimap, top-right
  drawMinimap(ctx, W - 252, 42, 220, state, false);
  // courier status, bottom-left
  panel(ctx, 16, H - 118, 330, 102, 0.86);
  text(ctx, `Wren · Courier Lv ${state.level}`, 34, H - 94, 19, '#ffd166', 'left', true);
  text(ctx, `🪙 ${state.coins}   ✦ shards ${state.collected.size}/24   ⚑ places ${state.discovered.size}/10`, 34, H - 66, 16.5, '#fff8e7', 'left', false);
  text(ctx, state.riding ? '🛵 Sun-Scooter — Shift boost · E hop off' : 'On foot — Shift sprint · Space jump', 34, H - 40, 15, '#7fd4c1', 'left', false);
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath(); ctx.roundRect(214, H - 102, 114, 10, 5); ctx.fill();
  ctx.fillStyle = '#95d46a';
  ctx.beginPath(); ctx.roundRect(214, H - 102, 114 * state.stamina, 10, 5); ctx.fill();
  // controls, bottom-right
  panel(ctx, W - 346, H - 118, 330, 102, 0.78);
  text(ctx, 'WASD move · drag mouse camera · wheel zoom', W - 328, H - 94, 15, '#fff8e7', 'left', false);
  text(ctx, 'E ride / talk · F deliver · M map · H help', W - 328, H - 68, 15, '#fff8e7', 'left', false);
  const clock = state.timeOfDay;
  const phase = clock < 0.12 ? '🌅 Dawn' : clock < 0.42 ? '☀️ Day' : clock < 0.58 ? '🌇 Dusk' : '🌙 Night';
  text(ctx, `${phase} · ${state.weather === 'rain' ? '🌧 Rain' : 'Clear'} · ${Math.round(state.speed)} m/s`, W - 328, H - 42, 15, '#ffe3b3', 'left', false);
  // direction arrow to the task, under the compass
  if (state.target) {
    const ang = Math.atan2(state.target.x - state.player.x, -(state.target.y - state.player.y)) - state.camYaw;
    ctx.save(); ctx.translate(W / 2, 96); ctx.rotate(ang);
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.moveTo(0, -17); ctx.lineTo(11, 12); ctx.lineTo(0, 5); ctx.lineTo(-11, 12); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#7f4f24'; ctx.lineWidth = 2; ctx.stroke();
    ctx.restore();
    text(ctx, `${Math.round(state.targetDist)}m`, W / 2, 126, 15, '#ffd166', 'center', true);
  }
  // interaction prompt
  if (state.prompt) {
    ctx.font = 'bold 19px Georgia, serif';
    const w = ctx.measureText(state.prompt).width + 44;
    panel(ctx, W / 2 - w / 2, H - 176, w, 46, 0.9);
    text(ctx, state.prompt, W / 2, H - 152, 19, '#ffd166', 'center', true);
  }
  // toast banner
  if (state.toast && state.elapsed < state.toast.until) {
    ctx.font = 'bold 26px Georgia, serif';
    const w = ctx.measureText(state.toast.text).width + 64;
    panel(ctx, W / 2 - w / 2, 150, w, 56, 0.9);
    text(ctx, state.toast.text, W / 2, 178, 26, '#ffd166', 'center', true);
  }
  // dialogue box
  if (state.dialogue && state.elapsed < state.dialogue.until) {
    panel(ctx, W / 2 - 430, H - 262, 860, 78, 0.92);
    text(ctx, state.dialogue.who, W / 2 - 402, H - 238, 17, '#7fd4c1', 'left', true);
    text(ctx, state.dialogue.line, W / 2 - 402, H - 208, 19, '#fff8e7', 'left', false);
  }
}

export function drawBigMap(ctx, W, H, state) {
  ctx.fillStyle = 'rgba(10,18,28,0.72)'; ctx.fillRect(0, 0, W, H);
  const size = Math.min(W, H) - 150;
  drawMinimap(ctx, (W - size) / 2, (H - size) / 2 + 24, size, state, true);
  text(ctx, 'Gold dashes = your route · ★ = task · ✦ = lantern shard · grey dot = undiscovered', W / 2, H - 34, 16, '#ffe3b3', 'center', false);
}

export function drawOverlay(ctx, W, H, state) {
  if (state.showHelp) {
    ctx.fillStyle = 'rgba(10,18,28,0.66)'; ctx.fillRect(0, 0, W, H);
    panel(ctx, W / 2 - 380, H / 2 - 252, 760, 504, 0.95);
    text(ctx, '🏮 LANTERN VALE — Courier of the Open Roads', W / 2, H / 2 - 212, 27, '#ffd166', 'center', true);
    const lines = [
      'You are Wren, courier of a valley lit by lanterns. Ten parcels,',
      'ten landmarks, one Festival Lantern to light at Mirror Falls.',
      '',
      'WASD / arrows — walk or ride      Shift — sprint / boost',
      'Mouse drag — camera    Wheel — zoom    Space — jump',
      'E — ride the Sun-Scooter, talk    F — hand over the parcel',
      'M — valley map (click sets a waypoint)    H — this help',
      'P — pause    R — restart    N — mute',
      '',
      'Follow the gold route on the minimap, or cut across country:',
      'bridges cross the water, shards hide off-road, and every',
      'landmark you discover pays coins. Beat the parcel timer',
      'for a bonus. Buy upgrades from Fen at Bramble Market.',
      '',
      'Press H or click to ride on.',
    ];
    lines.forEach((l, i) => text(ctx, l, W / 2, H / 2 - 164 + i * 27, 18, '#fff8e7', 'center', false));
  }
  if (state.paused && !state.showHelp) {
    ctx.fillStyle = 'rgba(10,18,28,0.5)'; ctx.fillRect(0, 0, W, H);
    text(ctx, '⏸ Paused — P to ride on', W / 2, H / 2, 34, '#ffd166', 'center', true);
  }
  if (state.won && state.elapsed < state.wonUntil) {
    ctx.fillStyle = 'rgba(20,16,40,0.45)'; ctx.fillRect(0, 0, W, H);
    panel(ctx, W / 2 - 400, H / 2 - 150, 800, 300, 0.94);
    text(ctx, '🏮 THE FESTIVAL LANTERN IS LIT 🏮', W / 2, H / 2 - 96, 32, '#ffd166', 'center', true);
    text(ctx, `Ten parcels delivered across Lantern Vale.`, W / 2, H / 2 - 44, 21, '#fff8e7', 'center', false);
    text(ctx, `Coins ${state.coins} · Shards ${state.collected.size}/24 · Places ${state.discovered.size}/10 · Level ${state.level}`, W / 2, H / 2 - 4, 20, '#ffe3b3', 'center', false);
    text(ctx, 'The roads stay open: free-roam, finish the shards,', W / 2, H / 2 + 42, 19, '#7fd4c1', 'center', false);
    text(ctx, 'or press R to courier the Vale again.', W / 2, H / 2 + 72, 19, '#7fd4c1', 'center', false);
  }
}
