export const $ = id => document.getElementById(id);
export const cfg = JSON.parse($('config').textContent);
export const cash = n => '$' + n.toLocaleString('en-US');
export const signed = n => (n < 0 ? '−' : n > 0 ? '+' : '') + cash(Math.abs(n));
export const color = n => n === 0 ? '#058555' : cfg.red.includes(n) ? 'var(--red)' : 'var(--black)';
export const pos = b => ({
  left: b.x / 14 * 100 + '%',
  top: b.y * 20 + '%'
});
const palettes = {
  1: ['#fff7da', '#e7dfcc', '#8a7d6c'],
  5: ['#ff7069', '#cb2234', '#891527'],
  10: ['#66aff6', '#286ed5', '#0c337a'],
  25: ['#32db9d', '#009564', '#024a37'],
  100: ['#526474', '#18232c', '#030b16'],
  500: ['#c084ed', '#833db3', '#432072'],
  gold: ['#fff1aa', '#dfa03d', '#90561c']
};
const images = new Map();

export function chip(value, amount = value) {
  const key = value + '-' + amount;
  if (images.has(key)) return images.get(key);
  const ci = document.createElement('canvas');
  ci.width = ci.height = 192;
  const c = ci.getContext('2d');
  c.translate(96, 96);
  const [hi, mid, lo] = palettes[value],
    white = value === 1 ? '#5b5b64' : '#fff7dc';
  function circle(r, paint, y = 0) {
    c.beginPath();
    c.arc(0, y, r, 0, Math.PI * 2);
    c.fillStyle = paint;
    c.fill();
  }
  function gradient(...stops) {
    const g = c.createLinearGradient(-20, -91, 14, 91);
    stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s));
    return g;
  }
  circle(92, lo, 4);
  circle(92, gradient(hi, mid, lo), -1);
  c.translate(0, -1);
  for (let i = 0; i < 8; i++) {
    c.rotate(Math.PI / 4);
    c.fillStyle = white;
    c.beginPath();
    c.moveTo(-13, -90);
    c.lineTo(13, -90);
    c.lineTo(10, -69);
    c.lineTo(-10, -69);
    c.fill();
    c.fillRect(-20, -88, 3, 16);
    c.fillRect(17, -88, 3, 16);
    circle(2.6, white, -78);
    c.fillRect(28, -73, 4, 5);
  }
  circle(71, lo);
  circle(68, white);
  circle(65, mid);
  circle(60, hi);
  circle(58, gradient(lo, mid, mid));
  c.strokeStyle = white;
  c.lineWidth = 1.3;
  c.beginPath();
  c.arc(0, 0, 52, 0, Math.PI * 2);
  c.stroke();
  c.fillStyle = value === 1 ? '#222832' : '#fffbea';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = '800 ' + (amount >= 100 ? 42 : 54) + 'px Manrope, sans-serif';
  c.fillText(amount, 0, 1, 96);
  for (const y of [-39, 39]) {
    c.save();
    c.translate(0, y);
    c.rotate(.7854);
    c.fillRect(-4, -4, 8, 8);
    c.restore();
  }
  const url = ci.toDataURL();
  if (images.size > 150) images.clear();
  images.set(key, url);
  return url;
}

export function coinStack() {
  const el = document.createElement('canvas');
  el.width = 112;
  el.height = 114;
  const c = el.getContext('2d');
  function stack(x, y, r, count) {
    const g = c.createLinearGradient(x - r, 0, x + r, 0);
    ['#8b541c', '#ffcc64', '#fff2ab', '#b77524', '#91521d', '#efb44d', '#693614'].forEach((s, i) => g.addColorStop(i / 6, s));
    for (let i = 0; i < count; i++) {
      c.lineWidth = 2;
      c.strokeStyle = '#623d12';
      c.beginPath();
      c.ellipse(x, y - i * 8, r, r * .32, 0, 0, Math.PI * 2);
      c.fillStyle = i === count - 1 ? '#ffd674' : g;
      c.fill();
      c.stroke();
      if (i === count - 1) {
        c.beginPath();
        c.ellipse(x, y - i * 8, r * .73, r * .22, 0, 0, Math.PI * 2);
        c.strokeStyle = '#b27427';
        c.stroke();
      }
    }
  }
  stack(37, 88, 34, 10);
  stack(80, 99, 30, 6);
  $('coins').innerHTML = '<img src="' + el.toDataURL() + '" alt="">';
}

function grain() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 320;
  const c = canvas.getContext('2d'),
    data = c.createImageData(320, 320);
  let seed = 123;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < data.data.length; i += 4) {
    const n = rand() + rand() - 1;
    data.data[i] = data.data[i + 1] = data.data[i + 2] = n > 0 ? 245 : 0;
    data.data[i + 3] = Math.abs(n) * 59;
  }
  c.putImageData(data, 0, 0);
  c.lineWidth = .6;
  for (let i = 0; i < 18000; i++) {
    const x = rand() * 320,
      y = rand() * 320;
    c.strokeStyle = i % 2 ? '#00281756' : '#c2ffc93b';
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + rand() * 2, y - 2 * rand());
    c.stroke();
  }
  return canvas;
}
const nap = grain();
$('layout').style.setProperty('--grain', 'url(' + nap.toDataURL() + ')');

function felt(w, h, compact) {
  const el = $('felt'),
    dpr = Math.min(2, devicePixelRatio),
    c = el.getContext('2d');
  el.width = w * dpr;
  el.height = h * dpr;
  c.scale(dpr, dpr);
  c.fillStyle = c.createPattern(nap, 'repeat');
  c.globalAlpha = .48;
  c.fillRect(0, 0, w, h);
  c.globalAlpha = 1;
  for (let i of [0, 1]) {
    c.save();
    if (i) {
      c.translate(0, h);
      c.scale(1, -1);
    }
    const base = Math.min(h * .041, w * .019),
      dy = Math.min(h * .06, w * .06);
    const g = c.createLinearGradient(0, 0, w, 0);
    [0, .065, .20, .34, .5, .66, .80, .935, 1].forEach((v, i) => g.addColorStop(v, ['#ebc07c91', '#edcd85a8', '#debe7754', '#ddbd6d32', '#f8dc8b73', '#ddbd6d32', '#debe7754', '#edcd85a8', '#ebc07c91'][i]));
    c.strokeStyle = g;
    for (let off of [0, 4]) {
      c.beginPath();
      c.moveTo(-12, base + dy + off);
      c.bezierCurveTo(.19 * w, base * .35 + off, .31 * w, base * .6 + off, w * .5 - 12, base * .6 + off);
      c.moveTo(w * .5 + 12, base * .6 + off);
      c.bezierCurveTo(.69 * w, base * .6 + off, .81 * w, base * .35 + off, w + 12, base + dy + off);
      c.lineWidth = off ? .8 : 1.5;
      c.stroke();
    }
    c.translate(.5 * w, base * .6 + 2);
    c.rotate(Math.PI / 4);
    c.fillStyle = '#eecd85bb';
    c.fillRect(-3, -3, 6, 6);
    c.strokeRect(-5, -5, 10, 10);
    c.restore();
  }
}

function box(id, cx, cy, w, h) {
  const el = $(id);
  Object.assign(el.style, {
    left: cx - w / 2 + 'px',
    top: cy - h / 2 + 'px',
    width: w + 'px',
    height: h + 'px'
  });
}

export function fit() {
  const arena = $('arena'),
    w = arena.clientWidth,
    h = arena.clientHeight,
    compact = w / h < 1.29;
  const recent = !$('recent').hidden;
  let ww, bw, bh, wx, wy, bx, by, titleY, ty, fs;
  if (!compact) {
    const span = Math.min(w, h * 2.54);
    ww = Math.min(span * .413, h * (recent ? .897 : .998));
    wx = w / 2 - span * .281;
    wy = h * (recent ? .462 : .495);
    bw = Math.min(span * .539, h * 1.48);
    bx = w / 2 + span * .194;
    bh = Math.min(h * .559, bw * .468);
    by = h * .537;
    fs = Math.min(h * .083, bw * .073);
    titleY = by - bh / 2 - Math.min(h * .121, fs * 1.56);
    ty = by + bh / 2 + Math.min(h * .092, bw * .086);
  } else {
    bw = Math.min(w * .944, h * .986);
    bx = wx = w / 2;
    const mobile = w < 630;
    fs = Math.min(h * .047, bw * .068);
    bh = Math.min(bw * .57, h * (mobile ? .335 : .354));
    ty = h - Math.max(26, h * .054);
    by = ty - Math.max(27, h * .062) - bh / 2;
    titleY = h * .067;
    const top = h * .119,
      bottom = by - bh / 2 - (recent ? Math.min(41, h * .066) : h * .014);
    ww = Math.min(w * .965, (bottom - top) / .9);
    wy = (top + bottom) / 2;
  }
  const ch = bh / 5,
    cw = bw / 14;
  for (const [k, v] of Object.entries({
    cw,
    ch,
    wheel: ww,
    title: fs
  })) arena.style.setProperty('--' + k, v + 'px');
  box('lettering', bx, titleY, bw, fs * 1.61);
  box('wheelZone', wx, wy, ww, ww * .924);
  box('layout', bx, by, bw, bh);
  box('tools', bx, ty, bw, Math.max(25, Math.min(h * .088, 48)));
  const ry = compact ? by - bh / 2 - Math.min(22, h * .035) : Math.min(h * .908, wy + ww * .486 + 12);
  box('recent', wx, ry, ww, 32);
  felt(w, h, compact);
}

export function point(el) {
  const b = el.getBoundingClientRect();
  return {
    x: b.x + b.width / 2,
    y: b.y + b.height / 2,
    w: b.width
  };
}

export function fly(src, from, to, ms = 370, delay = 0) {
  const el = new Image();
  el.className = 'flight';
  el.src = src;
  const style = (a, s = 1) => 'translate(' + a.x + 'px,' + a.y + 'px) translate(-50%,-50%) scale(' + a.w / 64 * s + ')';
  el.style.cssText = 'position:fixed;left:0;top:0;width:64px;z-index:9;pointer-events:none;filter:drop-shadow(0 5px 4px #0007);opacity:0';
  $('app').append(el);
  const a = el.animate([{
    transform: style(from),
    opacity: .9
  }, {
    transform: style({
      x: (from.x + to.x) / 2,
      y: (from.y + to.y) / 2 - Math.min(76, innerHeight * .09),
      w: (from.w + to.w) / 2
    }, 1.14) + ' rotate(84deg)',
    opacity: 1,
    offset: .49
  }, {
    transform: style(to) + ' rotate(180deg)',
    opacity: .93
  }], {
    duration: ms,
    easing: 'cubic-bezier(.3,0,.22,1)',
    delay
  });
  a.onfinish = a.oncancel = () => el.remove();
}

export function celebration(big) {
  const el = $('fx'),
    c = el.getContext('2d'),
    w = el.width = innerWidth,
    h = el.height = innerHeight;
  const origin = point($('wheelZone')),
    start = performance.now();
  const parts = Array.from({
    length: big ? 145 : 63
  }, (_, i) => {
    const a = Math.random() * 6.28,
      v = (.16 + Math.random() * .75) * Math.min(h, w);
    return {
      x: origin.x,
      y: origin.y,
      vx: Math.sin(a) * v,
      vy: Math.cos(a) * v - h * .32,
      d: Math.random() * 180,
      r: 2 + Math.random() * 5,
      color: ['#ffe1a2', '#f8b346', '#fff8e4', '#ffdf63', '#53deb3'][i % 5]
    };
  });
  function draw(t) {
    c.clearRect(0, 0, w, h);
    for (const p of parts) {
      const u = (t - start - p.d) / 1000;
      if (u < 0 || u > 1.48) continue;
      c.save();
      c.translate(p.x + p.vx * u, p.y + p.vy * u + h * .6 * u * u);
      c.rotate(u * p.r * 3);
      c.fillStyle = p.color;
      c.globalAlpha = Math.min(1, (1.48 - u) * 2);
      c.fillRect(-p.r / 2, -p.r, p.r * Math.sin(u * 12), 2 * p.r);
      c.restore();
    }
    if (t - start < 1700) requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);
}
