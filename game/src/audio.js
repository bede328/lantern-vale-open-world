// Synthesized sound: no audio files, everything is a small oscillator
// recipe. The Vale hums a soft two-note pad under birdsong chirps.
let ctx = null;
let muted = false;
let padTimer = 0;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ctx = null; }
}
export function toggleMute() { muted = !muted; return muted; }
export function isMuted() { return muted; }

function tone(freq, dur, type, gain, slideTo) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(gain || 0.08, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t); osc.stop(t + dur + 0.02);
}

export const sfx = {
  step() { tone(140 + Math.random() * 40, 0.07, 'triangle', 0.025); },
  pickup() { tone(880, 0.14, 'sine', 0.07, 1320); setTimeout(() => tone(1760, 0.18, 'sine', 0.05), 70); },
  deliver() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.32, 'triangle', 0.09), i * 95)); },
  accept() { tone(659, 0.16, 'triangle', 0.08); setTimeout(() => tone(988, 0.22, 'triangle', 0.08), 90); },
  discover() { [392, 587, 880].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'sine', 0.07), i * 120)); },
  buy() { tone(1175, 0.12, 'square', 0.04); setTimeout(() => tone(1568, 0.2, 'square', 0.04), 80); },
  mount() { tone(220, 0.25, 'sawtooth', 0.04, 440); },
  splash() { tone(320, 0.2, 'sine', 0.05, 140); },
  jump() { tone(300, 0.16, 'sine', 0.05, 560); },
  denied() { tone(196, 0.22, 'square', 0.05, 147); },
};

// Called every frame; keeps a gentle pad + occasional bird chirp alive.
export function ambience(dt, isNight) {
  if (!ctx || muted) return;
  padTimer -= dt;
  if (padTimer <= 0) {
    padTimer = 4.5;
    const base = isNight ? 196 : 262;
    tone(base, 4.2, 'sine', 0.022);
    tone(base * 1.5, 4.2, 'sine', 0.016);
    if (!isNight && Math.random() < 0.7) {
      const f = 2100 + Math.random() * 900;
      setTimeout(() => tone(f, 0.09, 'sine', 0.03, f * 1.25), 600);
      setTimeout(() => tone(f * 1.1, 0.09, 'sine', 0.025, f * 0.9), 780);
    }
  }
}
