// Start playback only after interaction, and suspend it when the table is hidden.
const root = new URL('./', import.meta.url);
const file = name => new URL(name + '.mp3', root).href;
let started = false,
  ctx;

function loop(name) {
  const a = new Audio();
  a.preload = 'none';
  a.loop = true;
  a.src = file(name);
  return a;
}
const lounge = loop('velvet-ace'),
  room = loop('card-room'),
  clips = {};
const defaults = {
  music: 27,
  ambience: 30,
  effects: 80,
  muted: false,
  motion: true,
  quality: 'auto',
  felt: 'Emerald'
};
export const prefs = {
  ...defaults
};
try {
  Object.assign(prefs, JSON.parse(localStorage.getItem('roulette.prefs.v1') || '{}'));
} catch {}

export function apply() {
  try {
    localStorage.setItem('roulette.prefs.v1', JSON.stringify(prefs));
  } catch {}
  document.querySelector('#volume use').setAttribute('href', prefs.muted ? '#mute' : '#sound');
  for (const [a, vol] of [[lounge, prefs.music], [room, prefs.ambience]]) {
    a.volume = vol / 100;
    if (started && !document.hidden && !prefs.muted && vol) {
      if (a.paused) a.play().catch(() => {});
    } else a.pause();
  }
  if (ctx && document.hidden) ctx.suspend().catch(() => {});else if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
}

export function startSound() {
  if (started) {
    if (!prefs.muted && (prefs.music && lounge.paused || prefs.ambience && room.paused)) apply();
    return;
  }
  started = true;
  try {
    ctx = new AudioContext();
    for (const key of ['chip', 'roll']) fetch(file(key)).then(r => r.arrayBuffer()).then(b => ctx.decodeAudioData(b)).then(b => clips[key] = b).catch(() => {});
  } catch {}
  apply();
}

export function effect(name, delay = 0, gain = 1) {
  if (!prefs.effects || prefs.muted || document.hidden || !ctx || !clips[name]) return;
  const s = ctx.createBufferSource(),
    amp = ctx.createGain();
  s.buffer = clips[name];
  amp.gain.value = gain * prefs.effects / 100;
  s.connect(amp);
  amp.connect(ctx.destination);
  s.start(ctx.currentTime + delay);
}
document.addEventListener('visibilitychange', apply);
window.addEventListener('pagehide', () => {
  lounge.pause();
  room.pause();
});
window.addEventListener('pageshow', apply);
window.addEventListener('pointerdown', startSound, {
  capture: true
});
window.addEventListener('keydown', startSound, {
  capture: true
});
apply();
