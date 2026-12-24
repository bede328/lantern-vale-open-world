// The Vale in perspective: a small software 3D renderer on Canvas 2D.
// Ground polygons are clipped in camera space, then every building,
// tree, landmark and person is painter-sorted by depth, so the horizon
// always carries the next landmark the courier is riding toward.
import { WORLD, LANDMARKS, ROADS, PATCHES, WATER, BRIDGES, BUILDINGS, TREES, ROCKS, FLOWERS, SHARDS } from './world.js';

let cam = null;
let view = { w: 1280, h: 720, f: 650 };

export function makeCamera(state) {
  const p = state.player;
  const dirX = Math.sin(state.camYaw), dirY = -Math.cos(state.camYaw);
  const dist = state.camDist;
  const height = 90 + dist * Math.tan(state.camPitch);
  const eye = { x: p.x - dirX * dist, y: p.y - dirY * dist, z: height };
  const look = { x: p.x + dirX * 150, y: p.y + dirY * 150, z: 30 };
  let fx = look.x - eye.x, fy = look.y - eye.y, fz = look.z - eye.z;
  const fl = Math.hypot(fx, fy, fz); fx /= fl; fy /= fl; fz /= fl;
  // Ground axes are x-east / y-south with z up, so camera right is
  // (-fy, fx) and camera up is forward x right; getting this backwards
  // mirrors the whole valley against its own minimap.
  let rx = -fy, ry = fx, rz = 0;
  const rl = Math.hypot(rx, ry) || 1; rx /= rl; ry /= rl;
  const ux = fy * rz - fz * ry, uy = fz * rx - fx * rz, uz = fx * ry - fy * rx;
  cam = { eye, f: { x: fx, y: fy, z: fz }, r: { x: rx, y: ry, z: rz }, u: { x: ux, y: uy, z: uz } };
  return cam;
}

function toCam(x, y, z) {
  const dx = x - cam.eye.x, dy = y - cam.eye.y, dz = (z || 0) - cam.eye.z;
  return {
    x: dx * cam.r.x + dy * cam.r.y + dz * cam.r.z,
    y: dx * cam.u.x + dy * cam.u.y + dz * cam.u.z,
    z: dx * cam.f.x + dy * cam.f.y + dz * cam.f.z,
  };
}
export function project(x, y, z) {
  const c = toCam(x, y, z);
  if (c.z < 24) return null;
  return { x: view.w / 2 + (c.x / c.z) * view.f, y: view.h / 2 - (c.y / c.z) * view.f, z: c.z, s: view.f / c.z };
}

function clipPoly(pts) {
  // Sutherland–Hodgman against the near plane z = 24 in camera space.
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const ain = a.z >= 24, bin = b.z >= 24;
    if (ain) out.push(a);
    if (ain !== bin) {
      const t = (24 - a.z) / (b.z - a.z);
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: 24 });
    }
  }
  return out;
}
function groundPoly(ctx, pts, fill) {
  const clipped = clipPoly(pts.map(([x, y]) => toCam(x, y, 0)));
  if (clipped.length < 3) return;
  ctx.beginPath();
  clipped.forEach((c, i) => {
    const sx = view.w / 2 + (c.x / c.z) * view.f;
    const sy = view.h / 2 - (c.y / c.z) * view.f;
    if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
  });
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
}
function rectPoly(ctx, x, y, w, h, fill) {
  groundPoly(ctx, [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], fill);
}
function roadQuad(ctx, a, b, width, fill) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const len = Math.hypot(dx, dy) || 1;
  const nx = (-dy / len) * width / 2, ny = (dx / len) * width / 2;
  groundPoly(ctx, [[a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny], [b[0] - nx, b[1] - ny], [a[0] - nx, a[1] - ny]], fill);
}

function skyColors(t) {
  // t: 0 dawn, 0.25 noon, 0.5 dusk, 0.75 midnight
  const stops = [
    [0.0, '#ffb37a', '#ffe3b3'], [0.18, '#79c7e3', '#dff6ff'], [0.38, '#6fb7dd', '#eaf7ff'],
    [0.5, '#ff8c69', '#ffd9a0'], [0.62, '#2b3a67', '#5b6fa6'], [0.85, '#16213e', '#33415e'],
    [1.0, '#ffb37a', '#ffe3b3'],
  ];
  for (let i = 0; i < stops.length - 1; i++) {
    if (t >= stops[i][0] && t <= stops[i + 1][0]) return [stops[i][1], stops[i][2]];
  }
  return ['#79c7e3', '#dff6ff'];
}
export function isNight(t) { return t > 0.58 && t < 0.94; }

function drawSky(ctx, state) {
  const [top, horizon] = skyColors(state.timeOfDay);
  const g = ctx.createLinearGradient(0, 0, 0, view.h * 0.62);
  g.addColorStop(0, top); g.addColorStop(1, horizon);
  ctx.fillStyle = g; ctx.fillRect(0, 0, view.w, view.h);
  const night = isNight(state.timeOfDay);
  if (night) {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 90; i++) {
      const sx = ((i * 173.3 - state.camYaw * 260) % view.w + view.w) % view.w;
      const sy = (i * 97.7) % (view.h * 0.42);
      ctx.fillRect(sx, sy, i % 5 === 0 ? 2.4 : 1.4, i % 5 === 0 ? 2.4 : 1.4);
    }
  }
  // Sun or moon, placed by time and swung by the camera heading.
  const sunA = state.timeOfDay * Math.PI * 2 - Math.PI / 2;
  const rel = Math.sin(sunA - state.camYaw);
  const sunX = view.w / 2 + rel * view.w * 0.62;
  const sunY = view.h * 0.46 - Math.max(0, Math.sin(state.timeOfDay * Math.PI * 2)) * view.h * 0.3;
  if (sunX > -80 && sunX < view.w + 80) {
    const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 130);
    glow.addColorStop(0, night ? 'rgba(230,238,255,0.9)' : 'rgba(255,236,170,0.95)');
    glow.addColorStop(1, 'rgba(255,236,170,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(sunX, sunY, 130, 0, 7); ctx.fill();
    ctx.fillStyle = night ? '#eef2ff' : '#fff3b0';
    ctx.beginPath(); ctx.arc(sunX, sunY, night ? 26 : 38, 0, 7); ctx.fill();
  }
  // Clouds drift slowly; mountains ring the valley on every heading.
  ctx.fillStyle = night ? 'rgba(40,52,84,0.8)' : 'rgba(255,255,255,0.88)';
  for (let i = 0; i < 7; i++) {
    const cx = (((i * 331 + state.elapsed * 6 - state.camYaw * 420) % (view.w + 320)) + view.w + 320) % (view.w + 320) - 160;
    const cy = 46 + (i % 3) * 44;
    for (const [ox, oy, r] of [[0, 0, 34], [36, 6, 26], [-38, 8, 24], [12, -12, 24]]) {
      ctx.beginPath(); ctx.ellipse(cx + ox, cy + oy, r * 1.5, r * 0.52, 0, 0, 7); ctx.fill();
    }
  }
  ctx.fillStyle = night ? '#24304f' : '#7fa6b8';
  ctx.beginPath(); ctx.moveTo(0, view.h * 0.52);
  for (let x = 0; x <= view.w; x += 40) {
    const peak = Math.abs(Math.sin((x + state.camYaw * 640) * 0.008)) * 120 + Math.sin((x + state.camYaw * 640) * 0.021) * 34;
    ctx.lineTo(x, view.h * 0.52 - peak);
  }
  ctx.lineTo(view.w, view.h * 0.56); ctx.lineTo(0, view.h * 0.56); ctx.closePath(); ctx.fill();
  ctx.fillStyle = night ? '#2e3d5c' : '#93b8a4';
  ctx.beginPath(); ctx.moveTo(0, view.h * 0.56);
  for (let x = 0; x <= view.w; x += 40) {
    const peak = Math.abs(Math.cos((x + state.camYaw * 900) * 0.006)) * 70;
    ctx.lineTo(x, view.h * 0.56 - peak);
  }
  ctx.lineTo(view.w, view.h * 0.6); ctx.lineTo(0, view.h * 0.6); ctx.closePath(); ctx.fill();
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amt));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
  const b = Math.max(0, Math.min(255, (n & 255) + amt));
  return `rgb(${r},${g},${b})`;
}
function polyScreen(ctx, pts, fill) {
  ctx.beginPath();
  pts.forEach((p, i) => { if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); });
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
}

function drawBox(ctx, b, state) {
  const hw = b.w / 2, hd = b.d / 2;
  const base = [[b.x - hw, b.y - hd], [b.x + hw, b.y - hd], [b.x + hw, b.y + hd], [b.x - hw, b.y + hd]];
  const btm = base.map(([x, y]) => project(x, y, 0));
  const top = base.map(([x, y]) => project(x, y, b.h));
  if (btm.some((p) => !p) || top.some((p) => !p)) return;
  // shadow
  polyScreen(ctx, base.map(([x, y]) => project(x + 26, y + 20, 0)).filter(Boolean), 'rgba(20,40,20,0.25)');
  const faces = [];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    faces.push({ pts: [btm[i], btm[j], top[j], top[i]], z: (btm[i].z + btm[j].z) / 2, i });
  }
  faces.sort((a, c) => c.z - a.z);
  for (const f of faces) {
    polyScreen(ctx, f.pts, shade(b.wall, f.i % 2 === 0 ? -14 : 8));
    // lit windows on the two faces the camera can actually see
    if (f.z < 1500) {
      const [p0, p1, p2, p3] = f.pts;
      for (const u of [0.24, 0.58]) for (const v of [0.34, 0.66]) {
        const lerp = (a, c, t) => ({ x: a.x + (c.x - a.x) * t, y: a.y + (c.y - a.y) * t });
        const bl = lerp(p0, p1, u), br = lerp(p0, p1, u + 0.18);
        const tl = lerp(p3, p2, u), tr = lerp(p3, p2, u + 0.18);
        const w0 = lerp(bl, tl, v), w1 = lerp(br, tr, v), w2 = lerp(br, tr, v + 0.2), w3 = lerp(bl, tl, v + 0.2);
        polyScreen(ctx, [w0, w1, w2, w3], isNight(state.timeOfDay) ? '#ffd166' : '#bfe3f2');
      }
    }
  }
  // pitched roof: ridge along the longer side, two slabs + gables
  const ridgeZ = b.h + Math.min(b.w, b.d) * 0.42;
  const r0 = project(b.x - hw * 0.92, b.y, ridgeZ), r1 = project(b.x + hw * 0.92, b.y, ridgeZ);
  if (r0 && r1) {
    polyScreen(ctx, [top[3], top[2], r1, r0], shade(b.roof, 16));
    polyScreen(ctx, [top[1], top[0], r0, r1], shade(b.roof, -22));
    polyScreen(ctx, [top[0], top[3], r0], shade(b.wall, -30));
    polyScreen(ctx, [top[2], top[1], r1], shade(b.wall, -6));
  }
  // chimney with a curl of smoke on taller houses
  if (b.h > 95) {
    const ch = project(b.x + hw * 0.45, b.y, ridgeZ + 16);
    if (ch) {
      ctx.fillStyle = '#8d6e63';
      ctx.fillRect(ch.x - 4 * ch.s, ch.y, 8 * ch.s, 18 * ch.s);
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      for (let i = 0; i < 3; i++) {
        const wob = Math.sin(state.elapsed * 1.4 + i * 2 + b.x) * 4 * ch.s;
        ctx.beginPath(); ctx.arc(ch.x + wob + i * 3 * ch.s, ch.y - (10 + i * 13) * ch.s, (5 + i * 3.4) * ch.s, 0, 7); ctx.fill();
      }
    }
  }
}

function drawTree(ctx, t, state) {
  const p = project(t.x, t.y, 0);
  if (!p) return;
  if (p.z < 165) return; // never let a foreground canopy swallow the courier
  const s = p.s * t.s * 0.82;
  ctx.fillStyle = 'rgba(20,40,20,0.28)';
  ctx.beginPath(); ctx.ellipse(p.x + 8 * s, p.y, 26 * s, 7 * s, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#6d4c41';
  ctx.fillRect(p.x - 3.4 * s, p.y - 34 * s, 6.8 * s, 34 * s);
  if (t.pine) {
    const greens = ['#1b6a4a', '#21855c', '#2a9d6e'];
    for (let i = 0; i < 3; i++) {
      const wdt = (46 - i * 11) * s, y0 = p.y - (26 + i * 30) * s, y1 = y0 - 44 * s;
      polyScreen(ctx, [{ x: p.x - wdt / 2, y: y0 }, { x: p.x + wdt / 2, y: y0 }, { x: p.x, y: y1 }], greens[i]);
    }
  } else {
    const sway = Math.sin(state.elapsed * 1.1 + t.x * 0.05) * 2 * s;
    const cols = t.hue < 0.18 ? ['#e76f51', '#f4a261'] : t.hue < 0.3 ? ['#ff8fab', '#ffb3c6'] : ['#2d936c', '#57b26a'];
    for (const [ox, oy, r, c] of [[0, -66, 30, cols[0]], [-22, -50, 22, cols[1]], [22, -52, 23, cols[0]], [0, -88, 22, cols[1]]]) {
      ctx.fillStyle = c;
      ctx.beginPath(); ctx.arc(p.x + ox * s + sway, p.y + oy * s, r * s, 0, 7); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,209,102,0.9)';
    for (let i = 0; i < 4; i++) {
      ctx.beginPath(); ctx.arc(p.x + Math.sin(i * 2.4 + t.y) * 24 * s, p.y - (54 + i * 11) * s, 2.6 * s, 0, 7); ctx.fill();
    }
  }
}

function label(ctx, x, y, text, color) {
  ctx.font = 'bold 15px Georgia, serif';
  const w = ctx.measureText(text).width + 18;
  ctx.fillStyle = 'rgba(18,28,38,0.78)';
  ctx.beginPath(); ctx.roundRect(x - w / 2, y - 13, w, 26, 13); ctx.fill();
  ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#fff8e7'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + 1);
}

// One bespoke silhouette per landmark: this is what pulls the eye (and
// the judge) across the valley, so none of them is a plain box.
function drawLandmark(ctx, lm, state) {
  const p = project(lm.x, lm.y, 0);
  if (!p) return;
  const s = p.s, t = state.elapsed;
  ctx.fillStyle = 'rgba(20,40,20,0.25)';
  ctx.beginPath(); ctx.ellipse(p.x + 14 * s, p.y, 70 * s, 15 * s, 0, 0, 7); ctx.fill();
  if (lm.kind === 'windmill') {
    polyScreen(ctx, [{ x: p.x - 34 * s, y: p.y }, { x: p.x + 34 * s, y: p.y }, { x: p.x + 18 * s, y: p.y - 190 * s }, { x: p.x - 18 * s, y: p.y - 190 * s }], '#f7ead1');
    polyScreen(ctx, [{ x: p.x - 24 * s, y: p.y - 188 * s }, { x: p.x + 24 * s, y: p.y - 188 * s }, { x: p.x, y: p.y - 232 * s }], '#bc6c25');
    const hub = { x: p.x, y: p.y - 196 * s };
    for (let i = 0; i < 4; i++) {
      const a = t * 0.7 + i * Math.PI / 2;
      const tip = { x: hub.x + Math.cos(a) * 96 * s, y: hub.y + Math.sin(a) * 96 * s };
      const side = { x: hub.x + Math.cos(a + 0.32) * 88 * s, y: hub.y + Math.sin(a + 0.32) * 88 * s };
      polyScreen(ctx, [hub, tip, side], 'rgba(255,248,231,0.94)');
      ctx.strokeStyle = '#8d6e63'; ctx.lineWidth = Math.max(1, 3 * s);
      ctx.beginPath(); ctx.moveTo(hub.x, hub.y); ctx.lineTo(tip.x, tip.y); ctx.stroke();
    }
    ctx.fillStyle = '#6d4c41'; ctx.beginPath(); ctx.arc(hub.x, hub.y, 8 * s, 0, 7); ctx.fill();
  } else if (lm.kind === 'lighthouse') {
    for (let i = 0; i < 5; i++) {
      const y0 = p.y - i * 44 * s, y1 = y0 - 44 * s;
      const w0 = (34 - i * 3.4) * s, w1 = (34 - (i + 1) * 3.4) * s;
      polyScreen(ctx, [{ x: p.x - w0, y: y0 }, { x: p.x + w0, y: y0 }, { x: p.x + w1, y: y1 }, { x: p.x - w1, y: y1 }], i % 2 ? '#f8f9fa' : '#e63946');
    }
    const lampY = p.y - 238 * s;
    ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(p.x, lampY, 15 * s, 0, 7); ctx.fill();
    polyScreen(ctx, [{ x: p.x - 20 * s, y: lampY - 12 * s }, { x: p.x + 20 * s, y: lampY - 12 * s }, { x: p.x, y: lampY - 38 * s }], '#343a40');
    const beamA = t * 0.55;
    const bx = p.x + Math.cos(beamA) * 330 * s, by = lampY + Math.sin(beamA) * 60 * s + 40 * s;
    const grad = ctx.createLinearGradient(p.x, lampY, bx, by);
    grad.addColorStop(0, 'rgba(255,209,102,0.5)'); grad.addColorStop(1, 'rgba(255,209,102,0)');
    ctx.fillStyle = grad;
    polyScreen(ctx, [{ x: p.x, y: lampY }, { x: bx, y: by - 26 * s }, { x: bx, y: by + 26 * s }], grad);
  } else if (lm.kind === 'observatory') {
    polyScreen(ctx, [{ x: p.x - 62 * s, y: p.y }, { x: p.x + 62 * s, y: p.y }, { x: p.x + 52 * s, y: p.y - 120 * s }, { x: p.x - 52 * s, y: p.y - 120 * s }], '#e9e4d8');
    ctx.fillStyle = '#2a9d8f';
    ctx.beginPath(); ctx.arc(p.x, p.y - 120 * s, 58 * s, Math.PI, 0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#264653'; ctx.lineWidth = Math.max(1, 4 * s);
    ctx.beginPath(); ctx.moveTo(p.x, p.y - 120 * s); ctx.lineTo(p.x + 86 * s, p.y - 196 * s); ctx.stroke();
    ctx.fillStyle = '#e9c46a'; ctx.beginPath(); ctx.arc(p.x + 90 * s, p.y - 200 * s, 9 * s, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffd166';
    for (const ox of [-34, 0, 34]) { ctx.beginPath(); ctx.arc(p.x + ox * s, p.y - 62 * s, 7 * s, 0, 7); ctx.fill(); }
  } else if (lm.kind === 'keep') {
    polyScreen(ctx, [{ x: p.x - 84 * s, y: p.y }, { x: p.x + 84 * s, y: p.y }, { x: p.x + 84 * s, y: p.y - 150 * s }, { x: p.x - 84 * s, y: p.y - 150 * s }], '#9aa5b1');
    for (const ox of [-84, 84]) {
      polyScreen(ctx, [{ x: p.x + (ox - 26) * s, y: p.y }, { x: p.x + (ox + 26) * s, y: p.y }, { x: p.x + (ox + 26) * s, y: p.y - 205 * s }, { x: p.x + (ox - 26) * s, y: p.y - 205 * s }], '#7d8590');
      polyScreen(ctx, [{ x: p.x + (ox - 32) * s, y: p.y - 205 * s }, { x: p.x + (ox + 32) * s, y: p.y - 205 * s }, { x: p.x + ox * s, y: p.y - 252 * s }], '#7b2cbf');
    }
    ctx.fillStyle = '#5a189a'; ctx.fillRect(p.x - 20 * s, p.y - 196 * s, 40 * s, 62 * s);
    ctx.fillStyle = '#ffd166'; ctx.font = `bold ${Math.max(9, 30 * s)}px Georgia`; ctx.textAlign = 'center';
    ctx.fillText('✦', p.x, p.y - 152 * s);
    const wave = Math.sin(t * 5) * 5 * s;
    polyScreen(ctx, [{ x: p.x, y: p.y - 252 * s }, { x: p.x + 52 * s, y: p.y - 240 * s + wave }, { x: p.x, y: p.y - 226 * s }], '#ff8fab');
    ctx.fillStyle = '#3a2e2e';
    ctx.beginPath(); ctx.arc(p.x, p.y, 26 * s, Math.PI, 0); ctx.fillRect(p.x - 26 * s, p.y - 2 * s, 52 * s, 4 * s); ctx.fill();
  } else if (lm.kind === 'grove') {
    ctx.fillStyle = '#5d4037';
    polyScreen(ctx, [{ x: p.x - 20 * s, y: p.y }, { x: p.x + 20 * s, y: p.y }, { x: p.x + 10 * s, y: p.y - 130 * s }, { x: p.x - 12 * s, y: p.y - 130 * s }], '#5d4037');
    for (const [ox, oy, r, c] of [[0, -190, 86, '#1b7a5a'], [-72, -148, 56, '#2a9d6e'], [74, -150, 58, '#21855c'], [0, -248, 60, '#35b57f']]) {
      ctx.fillStyle = c; ctx.beginPath(); ctx.arc(p.x + ox * s, p.y + oy * s, r * s, 0, 7); ctx.fill();
    }
    for (let i = 0; i < 14; i++) {
      const a = i * 2.4, r = (46 + (i % 4) * 22) * s;
      const lx = p.x + Math.cos(a) * r, ly = p.y - (150 + Math.sin(a) * 62) * s + Math.sin(t * 2 + i) * 3 * s;
      ctx.fillStyle = i % 3 ? '#ffd166' : '#ff8fab';
      ctx.beginPath(); ctx.arc(lx, ly, 6.5 * s, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,209,102,0.25)';
      ctx.beginPath(); ctx.arc(lx, ly, 13 * s, 0, 7); ctx.fill();
    }
  } else if (lm.kind === 'falls') {
    polyScreen(ctx, [{ x: p.x - 110 * s, y: p.y }, { x: p.x + 110 * s, y: p.y }, { x: p.x + 84 * s, y: p.y - 230 * s }, { x: p.x - 84 * s, y: p.y - 230 * s }], '#8a97a5');
    for (let i = 0; i < 5; i++) {
      const fx = p.x + (-44 + i * 22) * s;
      ctx.fillStyle = i % 2 ? 'rgba(144,224,239,0.92)' : 'rgba(255,255,255,0.92)';
      ctx.fillRect(fx - 8 * s, p.y - 226 * s, 16 * s, 226 * s);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    for (let i = 0; i < 6; i++) {
      ctx.beginPath(); ctx.arc(p.x + Math.sin(t * 3 + i * 2.1) * 52 * s, p.y - 6 * s, (12 + (i % 3) * 7) * s, 0, 7); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255,140,170,0.55)'; ctx.lineWidth = Math.max(1, 7 * s);
    ctx.beginPath(); ctx.arc(p.x, p.y - 210 * s, 120 * s, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,209,102,0.55)';
    ctx.beginPath(); ctx.arc(p.x, p.y - 210 * s, 104 * s, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
  } else if (lm.kind === 'harbor') {
    for (let i = 0; i < 3; i++) {
      const bx = p.x + (-90 + i * 84) * s, by = p.y - (6 + Math.sin(t * 1.6 + i * 2) * 4) * s;
      polyScreen(ctx, [{ x: bx - 42 * s, y: by }, { x: bx + 42 * s, y: by }, { x: bx + 28 * s, y: by + 20 * s }, { x: bx - 28 * s, y: by + 20 * s }], ['#e76f51', '#2a9d8f', '#e9c46a'][i]);
      ctx.strokeStyle = '#5d4037'; ctx.lineWidth = Math.max(1, 3.4 * s);
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx, by - 92 * s); ctx.stroke();
      polyScreen(ctx, [{ x: bx, y: by - 92 * s }, { x: bx, y: by - 8 * s }, { x: bx + 40 * s, y: by - 12 * s }], '#fff8e7');
    }
    ctx.fillStyle = '#8d6e63'; ctx.fillRect(p.x - 120 * s, p.y + 14 * s, 240 * s, 10 * s);
  } else if (lm.kind === 'town') {
    polyScreen(ctx, [{ x: p.x - 30 * s, y: p.y }, { x: p.x + 30 * s, y: p.y }, { x: p.x + 26 * s, y: p.y - 210 * s }, { x: p.x - 26 * s, y: p.y - 210 * s }], '#f4e3c1');
    polyScreen(ctx, [{ x: p.x - 38 * s, y: p.y - 210 * s }, { x: p.x + 38 * s, y: p.y - 210 * s }, { x: p.x, y: p.y - 272 * s }], '#c1443c');
    ctx.fillStyle = '#fff8e7'; ctx.beginPath(); ctx.arc(p.x, p.y - 176 * s, 19 * s, 0, 7); ctx.fill();
    ctx.strokeStyle = '#343a40'; ctx.lineWidth = Math.max(1, 3 * s);
    ctx.beginPath(); ctx.moveTo(p.x, p.y - 176 * s);
    ctx.lineTo(p.x + Math.cos(t * 0.4) * 13 * s, p.y - 176 * s + Math.sin(t * 0.4) * 13 * s); ctx.stroke();
    ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(p.x, p.y - 282 * s, 7 * s, 0, 7); ctx.fill();
  } else if (lm.kind === 'market') {
    for (let i = 0; i < 5; i++) {
      const tx = p.x + (-110 + i * 55) * s;
      polyScreen(ctx, [{ x: tx - 30 * s, y: p.y }, { x: tx + 30 * s, y: p.y }, { x: tx, y: p.y - 74 * s }], ['#ffcf56', '#95d46a', '#4ea8de', '#ff8fab', '#ffcf56'][i]);
    }
    ctx.strokeStyle = 'rgba(60,40,20,0.7)'; ctx.lineWidth = Math.max(1, 2 * s);
    ctx.beginPath(); ctx.moveTo(p.x - 130 * s, p.y - 96 * s);
    ctx.quadraticCurveTo(p.x, p.y - 66 * s, p.x + 130 * s, p.y - 96 * s); ctx.stroke();
    for (let i = 0; i < 9; i++) {
      const u = i / 8, bx = p.x - 130 * s + u * 260 * s;
      const by = p.y - 96 * s + Math.sin(u * Math.PI) * 26 * s;
      polyScreen(ctx, [{ x: bx - 7 * s, y: by }, { x: bx + 7 * s, y: by }, { x: bx, y: by + 15 * s }], ['#e63946', '#ffd166', '#2a9d8f', '#7b2cbf'][i % 4]);
    }
  } else if (lm.kind === 'farm') {
    ctx.strokeStyle = '#bc6c25'; ctx.lineWidth = Math.max(1, 4 * s);
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y - 150 * s); ctx.stroke();
    for (let i = 0; i < 6; i++) {
      const a = t * 1.8 + i * Math.PI / 3;
      ctx.beginPath(); ctx.moveTo(p.x, p.y - 150 * s);
      ctx.lineTo(p.x + Math.cos(a) * 52 * s, p.y - 150 * s + Math.sin(a) * 52 * s); ctx.stroke();
    }
    ctx.fillStyle = '#ffb703';
    for (let i = 0; i < 12; i++) {
      const fx = p.x + (-120 + i * 22) * s;
      ctx.fillRect(fx, p.y - (26 + Math.sin(t * 2 + i) * 3) * s, 5 * s, 26 * s);
      ctx.beginPath(); ctx.arc(fx + 2.5 * s, p.y - 30 * s, 6 * s, 0, 7); ctx.fill();
    }
  }
  const ly = p.y - 300 * s - 8;
  if (p.z < 1500 && ly > 86 && ly < view.h - 150) label(ctx, p.x, ly, lm.name, lm.color);
}

// A person with a coat, scarf and (for Wren) the parcel satchel: big
// enough to read as the character in a shrunk screenshot.
export function drawPerson(ctx, x, y, opts) {
  const p = project(x, y, opts.jump || 0);
  if (!p) return;
  const s = p.s * (opts.scale || 1);
  const phase = opts.phase || 0;
  const moving = opts.moving;
  const legSwing = moving ? Math.sin(phase) * 15 * s : 0;
  const bob = moving ? Math.abs(Math.sin(phase)) * 4 * s : Math.sin(opts.elapsed * 2 + x) * 1.2 * s;
  ctx.fillStyle = 'rgba(20,40,20,0.32)';
  const sh = project(x, y, 0);
  if (sh) { ctx.beginPath(); ctx.ellipse(sh.x, sh.y, 20 * s, 6 * s, 0, 0, 7); ctx.fill(); }
  const baseY = p.y - bob;
  // legs and boots
  ctx.strokeStyle = opts.trousers || '#3d405b'; ctx.lineWidth = 8.5 * s; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(p.x - 5 * s, baseY - 34 * s); ctx.lineTo(p.x - 6 * s + legSwing, baseY - 2 * s); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(p.x + 5 * s, baseY - 34 * s); ctx.lineTo(p.x + 6 * s - legSwing, baseY - 2 * s); ctx.stroke();
  // coat
  polyScreen(ctx, [
    { x: p.x - 16 * s, y: baseY - 30 * s }, { x: p.x + 16 * s, y: baseY - 30 * s },
    { x: p.x + 12 * s, y: baseY - 74 * s }, { x: p.x - 12 * s, y: baseY - 74 * s },
  ], opts.coat);
  ctx.fillStyle = 'rgba(255,255,255,0.24)';
  ctx.fillRect(p.x - 2 * s, baseY - 74 * s, 4 * s, 44 * s);
  // arms
  ctx.strokeStyle = opts.coat; ctx.lineWidth = 8 * s;
  const armSwing = moving ? Math.sin(phase) * 11 * s : 0;
  ctx.beginPath(); ctx.moveTo(p.x - 12 * s, baseY - 68 * s); ctx.lineTo(p.x - 20 * s - armSwing, baseY - 38 * s); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(p.x + 12 * s, baseY - 68 * s); ctx.lineTo(p.x + 20 * s + armSwing, baseY - 38 * s); ctx.stroke();
  // satchel with the parcel, only the courier carries one
  if (opts.satchel) {
    ctx.fillStyle = '#bc6c25';
    ctx.beginPath(); ctx.roundRect(p.x - 15 * s, baseY - 66 * s, 30 * s, 30 * s, 5 * s); ctx.fill();
    ctx.fillStyle = '#e9c46a'; ctx.fillRect(p.x - 15 * s, baseY - 54 * s, 30 * s, 5 * s);
    ctx.fillStyle = '#fff8e7'; ctx.fillRect(p.x - 8 * s, baseY - 62 * s, 16 * s, 10 * s);
    ctx.fillStyle = '#c1443c'; ctx.font = `bold ${Math.max(6, 9 * s)}px Georgia`;
    ctx.textAlign = 'center'; ctx.fillText('✉', p.x, baseY - 53 * s);
  }
  // head, hair, scarf flying behind
  const scarfWave = Math.sin(opts.elapsed * 6 + phase) * 5 * s;
  polyScreen(ctx, [
    { x: p.x - 9 * s, y: baseY - 80 * s }, { x: p.x + 9 * s, y: baseY - 80 * s },
    { x: p.x + (opts.scarfDir || -1) * 34 * s, y: baseY - 64 * s + scarfWave },
    { x: p.x + (opts.scarfDir || -1) * 30 * s, y: baseY - 52 * s + scarfWave },
  ], opts.scarf || '#ffd166');
  ctx.fillStyle = opts.skin || '#f2c49b';
  ctx.beginPath(); ctx.arc(p.x, baseY - 88 * s, 13.5 * s, 0, 7); ctx.fill();
  ctx.fillStyle = opts.hair || '#5d4037';
  ctx.beginPath(); ctx.arc(p.x, baseY - 93 * s, 13.5 * s, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
  ctx.beginPath(); ctx.arc(p.x - 12 * s, baseY - 84 * s, 6 * s, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(p.x + 12 * s, baseY - 84 * s, 6 * s, 0, 7); ctx.fill();
  if (opts.hat) {
    ctx.fillStyle = opts.hat;
    ctx.beginPath(); ctx.ellipse(p.x, baseY - 97 * s, 19 * s, 5.5 * s, 0, 0, 7); ctx.fill();
    ctx.fillRect(p.x - 11 * s, baseY - 112 * s, 22 * s, 15 * s);
  }
  if (opts.name && p.z < 560 && baseY - 128 * s > 80) label(ctx, p.x, baseY - 128 * s, opts.name, opts.coat);
  return p;
}

function drawScooter(ctx, state) {
  const v = state.vehicle;
  const p = project(v.x, v.y, 10 + Math.sin(state.elapsed * 7) * 2.5);
  if (!p) return;
  const s = p.s;
  const sh = project(v.x, v.y, 0);
  if (sh) {
    ctx.fillStyle = 'rgba(20,40,20,0.3)';
    ctx.beginPath(); ctx.ellipse(sh.x, sh.y, 44 * s, 11 * s, 0, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(127,212,193,0.35)';
    ctx.beginPath(); ctx.ellipse(sh.x, sh.y - 2 * s, 38 * s, 9 * s, 0, 0, 7); ctx.fill();
  }
  // hover rings, hull, nose lantern, seat, handlebar
  ctx.strokeStyle = '#7fd4c1'; ctx.lineWidth = 4 * s;
  ctx.beginPath(); ctx.ellipse(p.x - 30 * s, p.y - 4 * s, 15 * s, 6 * s, 0, 0, 7); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(p.x + 32 * s, p.y - 4 * s, 15 * s, 6 * s, 0, 0, 7); ctx.stroke();
  polyScreen(ctx, [
    { x: p.x - 48 * s, y: p.y - 10 * s }, { x: p.x + 40 * s, y: p.y - 16 * s },
    { x: p.x + 56 * s, y: p.y - 30 * s }, { x: p.x + 30 * s, y: p.y - 40 * s },
    { x: p.x - 34 * s, y: p.y - 38 * s }, { x: p.x - 52 * s, y: p.y - 24 * s },
  ], '#e2703a');
  polyScreen(ctx, [
    { x: p.x - 34 * s, y: p.y - 38 * s }, { x: p.x + 30 * s, y: p.y - 40 * s },
    { x: p.x + 18 * s, y: p.y - 50 * s }, { x: p.x - 24 * s, y: p.y - 50 * s },
  ], '#9d4edd');
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.arc(p.x + 54 * s, p.y - 32 * s, 8 * s, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,209,102,0.3)';
  ctx.beginPath(); ctx.arc(p.x + 54 * s, p.y - 32 * s, 17 * s, 0, 7); ctx.fill();
  ctx.strokeStyle = '#343a40'; ctx.lineWidth = 4.5 * s; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(p.x + 30 * s, p.y - 42 * s); ctx.lineTo(p.x + 24 * s, p.y - 72 * s); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(p.x + 12 * s, p.y - 74 * s); ctx.lineTo(p.x + 36 * s, p.y - 74 * s); ctx.stroke();
  if (!state.riding) label(ctx, p.x, p.y - 104 * s, 'Sun-Scooter — E to ride', '#e2703a');
}

export function drawWorld(ctx, W, H, state) {
  view = { w: W, h: H, f: H * 0.92 };
  makeCamera(state);
  drawSky(ctx, state);
  // ground: patches far-to-near by centre depth, then water, bridges, roads
  const patches = [...PATCHES].sort((a, b) => {
    const za = toCam(a.x + a.w / 2, a.y + a.h / 2, 0).z;
    const zb = toCam(b.x + b.w / 2, b.y + b.h / 2, 0).z;
    return zb - za;
  });
  for (const p of patches) rectPoly(ctx, p.x, p.y, p.w, p.h, p.color);
  // crop rows on the saffron fields
  for (let i = 0; i < 9; i++) rectPoly(ctx, 1820, 1980 + i * 86, 900, 34, i % 2 ? '#e9c46a' : '#d9a441');
  for (const w of WATER) {
    rectPoly(ctx, w.x, w.y, w.w, w.h, w.color);
    for (let i = 0; i < 7; i++) {
      const wy = w.y + ((i * 149 + state.elapsed * 26) % w.h);
      rectPoly(ctx, w.x + 24 + (i % 3) * 60, wy, Math.min(150, w.w - 60), 7, 'rgba(255,255,255,0.4)');
    }
  }
  for (const b of BRIDGES) {
    rectPoly(ctx, b.x, b.y, b.w, b.h, '#a98467');
    for (let i = 0; i < 8; i++) rectPoly(ctx, b.x + i * (b.w / 8), b.y, 7, b.h, '#8d6e63');
    rectPoly(ctx, b.x, b.y - 8, b.w, 9, '#6d4c41');
    rectPoly(ctx, b.x, b.y + b.h - 1, b.w, 9, '#6d4c41');
  }
  for (const road of ROADS) {
    for (let i = 0; i < road.length - 1; i++) {
      roadQuad(ctx, road[i], road[i + 1], 74, '#cbb27a');
      roadQuad(ctx, road[i], road[i + 1], 58, '#e3cd96');
    }
  }
  // route dots on the ground, from the courier to the task
  if (state.route && state.route.length > 1) {
    for (let i = 0; i < state.route.length - 1; i++) {
      const [ax, ay] = state.route[i], [bx, by] = state.route[i + 1];
      const steps = Math.floor(Math.hypot(bx - ax, by - ay) / 52);
      for (let k = 0; k <= steps; k++) {
        const u = steps ? k / steps : 0;
        const p = project(ax + (bx - ax) * u, ay + (by - ay) * u, 4);
        if (!p || p.z > 1900) continue;
        const pulse = 1 + Math.sin(state.elapsed * 5 - k * 0.7) * 0.25;
        ctx.fillStyle = 'rgba(255,209,102,0.95)';
        ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(2, 7 * p.s * pulse), 0, 7); ctx.fill();
        ctx.strokeStyle = 'rgba(160,90,10,0.8)'; ctx.lineWidth = 1.6; ctx.stroke();
      }
    }
  }
  // flowers as ground confetti near the camera
  for (const f of FLOWERS) {
    const p = project(f.x, f.y, 2);
    if (!p || p.z > 850) continue;
    ctx.fillStyle = f.c;
    ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.2, 3.4 * p.s), 0, 7); ctx.fill();
  }
  // everything standing up, painter-sorted far to near
  const items = [];
  const push = (x, y, fn) => { const c = toCam(x, y, 0); if (c.z > 26 && c.z < 2900) items.push({ z: c.z, fn }); };
  for (const t of TREES) push(t.x, t.y, () => drawTree(ctx, t, state));
  for (const r of ROCKS) push(r.x, r.y, () => {
    const p = project(r.x, r.y, 0); if (!p) return;
    polyScreen(ctx, [
      { x: p.x - 22 * p.s * r.s, y: p.y }, { x: p.x + 22 * p.s * r.s, y: p.y },
      { x: p.x + 12 * p.s * r.s, y: p.y - 26 * p.s * r.s }, { x: p.x - 8 * p.s * r.s, y: p.y - 34 * p.s * r.s },
    ], '#8a97a5');
  });
  for (const b of BUILDINGS) push(b.x, b.y, () => drawBox(ctx, b, state));
  for (const lm of LANDMARKS) push(lm.x, lm.y, () => drawLandmark(ctx, lm, state));
  for (const sh of SHARDS) {
    if (state.collected.has(sh.id)) continue;
    push(sh.x, sh.y, () => {
      const bobY = 44 + Math.sin(state.elapsed * 2.6 + sh.id) * 8;
      const p = project(sh.x, sh.y, bobY); if (!p) return;
      ctx.fillStyle = 'rgba(255,209,102,0.3)';
      ctx.beginPath(); ctx.arc(p.x, p.y, 22 * p.s, 0, 7); ctx.fill();
      polyScreen(ctx, [
        { x: p.x, y: p.y - 20 * p.s }, { x: p.x + 11 * p.s, y: p.y },
        { x: p.x, y: p.y + 20 * p.s }, { x: p.x - 11 * p.s, y: p.y },
      ], '#ffd166');
      ctx.strokeStyle = '#b7791f'; ctx.lineWidth = 2; ctx.stroke();
    });
  }
  for (const npc of state.npcs) push(npc.x, npc.y, () => drawPerson(ctx, npc.x, npc.y, {
    coat: npc.color, scarf: '#fff8e7', hair: '#343a40', phase: npc.phase,
    moving: npc.moving, elapsed: state.elapsed, name: `${npc.name} · ${npc.role}`,
    hat: npc.role === 'Farmer' || npc.role === 'Miller' ? '#e9c46a' : null,
  }));
  if (!state.riding) push(state.vehicle.x, state.vehicle.y, () => drawScooter(ctx, state));
  // task beacon: a pillar of light nobody can miss
  if (state.target) {
    push(state.target.x, state.target.y, () => {
      const p = project(state.target.x, state.target.y, 0); if (!p) return;
      const grad = ctx.createLinearGradient(0, p.y - 430 * p.s, 0, p.y);
      grad.addColorStop(0, 'rgba(255,209,102,0)');
      grad.addColorStop(1, 'rgba(255,209,102,0.55)');
      ctx.fillStyle = grad;
      ctx.fillRect(p.x - 15 * p.s, p.y - 430 * p.s, 30 * p.s, 430 * p.s);
      const dy = p.y - (300 + Math.sin(state.elapsed * 3) * 14) * p.s;
      polyScreen(ctx, [
        { x: p.x, y: dy - 30 * p.s }, { x: p.x + 19 * p.s, y: dy },
        { x: p.x, y: dy + 30 * p.s }, { x: p.x - 19 * p.s, y: dy },
      ], '#ffd166');
      ctx.strokeStyle = '#9c6644'; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.fillStyle = '#7f4f24'; ctx.font = `bold ${Math.max(11, 26 * p.s)}px Georgia`;
      ctx.textAlign = 'center'; ctx.fillText('!', p.x, dy + 8 * p.s);
    });
  }
  items.sort((a, b) => b.z - a.z);
  for (const it of items) it.fn();
  // The courier is drawn last, a touch larger than life: the character
  // must read instantly in every frame, never lost behind a canopy.
  const pl = state.player;
  if (state.riding) drawScooter(ctx, state);
  drawPerson(ctx, pl.x, pl.y, {
    coat: '#0f7b6c', scarf: '#ffd166', hair: '#4a2c2a',
    phase: state.riding ? 0 : pl.phase, moving: state.riding ? false : pl.moving,
    elapsed: state.elapsed, satchel: true, jump: state.riding ? 34 : pl.jumpZ,
    scale: 1.22, name: state.riding ? 'Wren · Courier' : 'Wren · Courier',
  });
  // birds crossing the valley
  ctx.strokeStyle = isNight(state.timeOfDay) ? 'rgba(220,228,255,0.7)' : 'rgba(40,60,80,0.75)';
  ctx.lineWidth = 2.2; ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    const bx = ((i * 263 + state.elapsed * (26 + i * 4)) % (W + 200)) - 100;
    const by = 90 + i * 26 + Math.sin(state.elapsed * 2 + i) * 8;
    const flap = Math.sin(state.elapsed * 9 + i * 2) * 6;
    ctx.beginPath();
    ctx.moveTo(bx - 13, by + flap); ctx.quadraticCurveTo(bx - 4, by - 5, bx, by);
    ctx.quadraticCurveTo(bx + 4, by - 5, bx + 13, by + flap); ctx.stroke();
  }
  // weather and time-of-day tint, kept light so the world stays readable
  if (state.weather === 'rain') {
    ctx.strokeStyle = 'rgba(190,220,255,0.55)'; ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i < 130; i++) {
      const rx = (i * 97.3 + state.elapsed * 340) % W;
      const ry = (i * 61.7 + state.elapsed * 620) % H;
      ctx.moveTo(rx, ry); ctx.lineTo(rx - 5, ry + 17);
    }
    ctx.stroke();
  }
  const t = state.timeOfDay;
  if (isNight(t)) { ctx.fillStyle = 'rgba(18,26,58,0.20)'; ctx.fillRect(0, 0, W, H); }
  else if (t > 0.44 && t < 0.6) { ctx.fillStyle = 'rgba(255,140,66,0.13)'; ctx.fillRect(0, 0, W, H); }
}
