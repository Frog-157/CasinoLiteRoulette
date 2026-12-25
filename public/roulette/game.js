import { createWheel } from './wheel.js';
import { requestTable, guestBrowser, sendSpin } from './connection.js';
import { $, cfg, chip, coinStack, cash, signed, color, pos, fit, point, fly, celebration } from './art.js';
import { prefs, apply, effect } from './audio.js';
const {
  bets,
  modes,
  chips,
  maxBet
} = cfg;
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const reduced = () => !prefs.motion || matchMedia('(prefers-reduced-motion: reduce)').matches;
const nameOf = n => n === 0 ? 'Green' : cfg.red.includes(n) ? 'Red' : 'Black';
const kinds = {
  Straight: 'Straight up',
  Split: 'Split',
  Street: 'Street',
  Corner: 'Corner',
  Line: 'Six line'
};
const surfaces = {
  Emerald: ['#056349', '#138361', '#003c2f'],
  Sapphire: ['#174c76', '#2373a4', '#082737'],
  Burgundy: ['#6a2134', '#903449', '#351623'],
  Midnight: ['#222e41', '#394763', '#101626'],
  Violet: ['#482e66', '#724589', '#221936']
};
let wheel,
  mode = 'classic',
  state = null,
  selected = 5,
  kind = 'Straight',
  placed = [],
  busy = true,
  offline = false,
  hover = '',
  outcome = null,
  lesson = 0,
  noticeTimer,
  fadeTimer;
try {
  const m = localStorage.getItem('roulette.mode');
  if (m && Object.hasOwn(modes, m)) mode = m;
  const coin = Number(localStorage.getItem('roulette.coin'));
  if (chips.includes(coin)) selected = coin;
} catch {}
const table = () => state?.table;
const total = () => placed.reduce((sum, e) => sum + e[1], 0);
const bank = () => lesson ? 1000 : table()?.bank || 0;
const limit = () => Math.min(maxBet, bank());
const last = () => table()?.history[0];
const group = () => {
  const entries = new Map();
  for (const [id, v] of placed) entries.set(id, (entries.get(id) || 0) + v);
  return [...entries];
};

function betValue(entries, n) {
  return entries.reduce((sum, [key, amount]) => sum + (bets[key].nums.includes(n) ? amount * (1 + bets[key].pays) : 0), 0);
}
const canPlay = () => !busy && !offline && (lesson || !table()?.done);

function message(s, time = 2400) {
  clearTimeout(noticeTimer);
  $('notice').textContent = s;
  $('notice').hidden = false;
  noticeTimer = setTimeout(() => $('notice').hidden = true, time);
}

function node(tag, txt = '', cls = '') {
  const el = document.createElement(tag);
  el.className = cls;
  el.textContent = txt;
  return el;
}

function pocket(n) {
  const a = node('span', n, 'pocket');
  a.style.setProperty('--outcome', color(n));
  a.title = n + ' ' + nameOf(n);
  return a;
}

function setSurface() {
  const palette = surfaces[prefs.felt] || surfaces.Emerald;
  ['--base', '--light', '--shade'].forEach((k, i) => $('arena').style.setProperty(k, palette[i]));
}

function updateRecent() {
  const history = lesson ? [] : table()?.history || [];
  const bar = $('recent');
  const before = bar.hidden;
  bar.hidden = !history.length;
  bar.replaceChildren();
  if (history.length) {
    bar.append(node('small', 'Last spins'));
    const count = innerWidth < 600 ? 6 : innerHeight < 500 ? 5 : 8;
    for (const r of history.slice(0, count)) bar.append(pocket(r.number));
  }
  if (before !== bar.hidden) fit();
}

function showHint() {
  let s = 'Place your bets';
  if (offline) s = 'Connection lost';else if (lesson) s = lesson === 1 ? 'Tap the red diamond' : lesson === 2 ? 'Press Spin' : 'Practice spin';else if (busy) s = state ? 'No more bets' : 'Setting the table…';else if (table()?.done) s = table().done === 'won' ? 'Challenge complete' : 'Challenge ended';else if (!bank()) s = 'Out of play chips';else if (hover && bets[hover]) {
    const b = bets[hover];
    s = b.label + ' · ' + b.pays + ' to 1';
  } else if (mode === 'practice' && total()) {
    const entries = group(),
      pays = cfg.wheel.map(n => betValue(entries, n));
    s = pays.filter(v => v > 0).length + '/37 covered · Best ' + signed(Math.max(...pays) - total());
  } else if (outcome) s = outcome.number + ' ' + nameOf(outcome.number) + ' · ' + (outcome.net === 0 ? 'Even' : signed(outcome.net));else if (kind !== 'Straight') s = 'Tap a gold marker';else if (modes[mode].limit) s = modes[mode].limit - table().count + ' spins left · ' + {
    bull: 'Hit a number',
    climb: 'Reach $150',
    trio: table().wins + '/3 wins'
  }[mode];else if (total()) s = 'Bets open · ' + cash(total());
  $('hint').textContent = s;
}

function update() {
  const sum = total(),
    available = bank() - sum,
    ready = canPlay();
  $('endLesson').disabled = busy;
  $('cash').textContent = state ? cash(available) : '—';
  $('total').textContent = cash(sum);
  $('bank').querySelector('small').textContent = lesson ? 'Demo' : mode === 'practice' ? 'Practice' : 'Balance';
  $('undo').disabled = $('clear').disabled = !ready || !placed.length || !!lesson;
  $('rebet').disabled = !ready || !!lesson || !last() || !!sum || last().stake > bank();
  $('kind').disabled = !ready || !!lesson;
  $('guide').disabled = busy || offline || !!lesson;
  $('ticket').disabled = busy || offline || !!lesson;
  $('modes').querySelector('span').textContent = modes[mode].name;
  $('kind').querySelector('span').textContent = kinds[kind];
  for (const b of $('chips').children) {
    const value = Number(b.dataset.value);
    b.disabled = !ready || !!lesson || value > limit() - sum;
    b.classList.toggle('chosen', value === selected);
    b.setAttribute('aria-pressed', String(value === selected));
  }
  $('spin').disabled = busy || !!(lesson === 1);
  $('spin').classList.toggle('busy', busy && !!state);
  $('spin').querySelector('span').textContent = offline ? 'Retry' : busy && state ? 'Spinning' : !lesson && table()?.done ? 'Restart' : !lesson && state && !bank() ? 'Refill' : 'Spin';
  $('lesson').hidden = !lesson;
  if (lesson) $('lesson').querySelector('span').textContent = lesson === 1 ? 'Try a free demo. Place $5 on red using the red diamond.' : lesson === 2 ? 'Red covers 18 numbers. Press Spin to see the payout.' : 'Watch the ball drop into a red pocket.';
  for (const b of $('squares').children) {
    const id = b.dataset.id;
    b.classList.toggle('lessonTarget', lesson === 1 && id === 'red');
    b.disabled = !ready || !!lesson && (lesson !== 1 || id !== 'red');
  }
  for (const b of $('marks').children) b.disabled = !ready;
  for (const id of ['modes', 'club', 'history', 'rules']) $(id).disabled = busy || !!lesson || offline;
  showHint();
}

function clearResult() {
  outcome = null;
  clearTimeout(fadeTimer);
  $('result').hidden = true;
  document.querySelectorAll('.cell.hit,.cell.lit').forEach(el => el.classList.remove('hit', 'lit'));
}

function light(id, enabled) {
  if (busy || lesson) return;
  hover = enabled ? id : '';
  const nums = enabled ? bets[id].nums : [];
  for (const b of $('squares').children) if (b.dataset.id[0] === 'n') b.classList.toggle('lit', nums.includes(+b.dataset.id.slice(1)));
  showHint();
}

function spot(id, cls, label) {
  const b = node('button', label, cls),
    bet = bets[id];
  b.dataset.id = id;
  b.setAttribute('aria-label', bet.label + ', pays ' + bet.pays + ' to 1');
  b.onpointerenter = e => {
    if (e.pointerType === 'mouse') light(id, true);
  };
  b.onpointerleave = () => light(id, false);
  b.oncontextmenu = e => {
    e.preventDefault();
    remove(id);
  };
  b.onclick = e => place(id, e);
  return b;
}

function makeLayout() {
  const area = $('squares');
  for (const [id, b] of Object.entries(bets)) {
    if (b.kind !== 'Straight' && Object.hasOwn(kinds, b.kind)) continue;
    const single = b.kind === 'Straight',
      zero = id === 'n0',
      col = b.kind === 'Column',
      dz = b.kind === 'Dozen',
      tone = id === 'red' || id === 'black';
    const el = spot(id, 'cell ' + (zero ? 'zero' : single ? 'num' : col ? 'col' : dz ? 'dozen' : 'out') + (['dz0', 'low'].includes(id) ? ' first' : ''), single ? b.nums[0] : col ? '2 : 1' : tone ? '' : b.label);
    const colspan = dz ? 4 : single || col ? 1 : 2;
    el.style.gridColumn = b.x - colspan / 2 + 1 + ' / span ' + colspan;
    el.style.gridRow = zero ? '1 / span 3' : String(b.y + .5);
    if (single || tone) el.style.setProperty('--pocket', single ? color(b.nums[0]) : 'var(--' + id + ')');
    if (tone) el.append(node('span', '', 'diamond'));
    area.append(el);
  }
}

function updateMarks() {
  $('marks').replaceChildren();
  $('layout').classList.toggle('aim', kind !== 'Straight');
  if (kind !== 'Straight') for (const [id, b] of Object.entries(bets)) {
    if (b.kind !== kind) continue;
    const el = spot(id, 'mark', '');
    Object.assign(el.style, pos(b));
    $('marks').append(el);
  }
  hover = '';
  light('', false);
}

function stack(id, value, amount) {
  const pile = node('div', '', 'token');
  pile.dataset.id = id;
  Object.assign(pile.style, pos(bets[id]));
  const count = placed.filter(e => e[0] === id).length;
  for (let i = 0; i < Math.min(4, count); i++) {
    const img = new Image();
    img.alt = '';
    img.src = chip(value, amount);
    img.style.top = -i * 7 + '%';
    pile.append(img);
  }
  return pile;
}

function paintBets() {
  const box = $('tokens');
  box.replaceChildren();
  for (const [key, amt] of group()) {
    const value = placed.findLast(e => e[0] === key)[1];
    box.append(stack(key, value, amt));
  }
  for (const el of $('marks').children) el.classList.toggle('selected', placed.some(e => e[0] === el.dataset.id));
}
const tokenEl = id => $('tokens').querySelector('[data-id="' + id + '"]');
const coinEl = val => $('chips').querySelector('[data-value="' + val + '"]');

function throwToTable(id, v, delay = 0) {
  const el = tokenEl(id);
  if (!el || reduced()) return;
  const end = point(el),
    src = point(coinEl(v));
  fly(chip(v), src, end, 295, delay);
  el.animate([{
    opacity: 0
  }, {
    opacity: 0,
    offset: .74
  }, {
    opacity: 1,
    transform: 'translate(-50%,-58%) scale(1.08)'
  }, {
    opacity: 1
  }], {
    duration: 345,
    delay,
    fill: 'backwards'
  });
}

function place(id, e) {
  if (!canPlay()) return;
  if (lesson && !(lesson === 1 && id === 'red')) return;
  if (kind !== 'Straight' && bets[id].kind === 'Straight') {
    const bounds = $('layout').getBoundingClientRect(),
      x = (e.clientX - bounds.left) * 14 / bounds.width,
      y = (e.clientY - bounds.top) * 5 / bounds.height;
    const d = b => (b.x - x) ** 2 + (b.y - y) ** 2;
    const candidates = Object.entries(bets).filter(([, b]) => b.kind === kind && b.nums.includes(bets[id].nums[0])).sort((a, b) => d(a[1]) - d(b[1]));
    if (!candidates.length) return message('Choose one of the marked positions.');
    id = candidates[0][0];
  }
  if (total() + selected > limit()) return message(limit() === maxBet ? 'Table limit is $500 per spin.' : 'Select a smaller chip or undo a bet.');
  clearResult();
  placed.push([id, selected]);
  if (lesson) lesson = 2;
  paintBets();
  throwToTable(id, selected);
  effect('chip', reduced() ? 0 : .21);
  update();
  if (!lesson && e.pointerType !== 'mouse') message(bets[id].label + ' · ' + bets[id].pays + ' to 1', 1150);
}

function remove(id) {
  if (!canPlay() || lesson) return;
  const i = id ? placed.findLastIndex(e => e[0] === id) : placed.length - 1;
  if (i < 0) return;
  const [key, v] = placed[i];
  if (!reduced()) fly(chip(v), point(tokenEl(key)), point(coinEl(v)), 210);
  placed.splice(i, 1);
  effect('chip');
  paintBets();
  update();
}

function clear() {
  if (!canPlay() || lesson) return;
  if (!reduced()) for (const [key, amount] of group().slice(0, 24)) {
    const v = placed.findLast(e => e[0] === key)[1];
    fly(chip(v, amount), point(tokenEl(key)), point(coinEl(v)), 245);
  }
  placed = [];
  effect('chip');
  paintBets();
  update();
}

function repeat(entries) {
  if (!canPlay() || lesson || total()) return;
  if (entries.reduce((a, b) => a + b[1], 0) > bank()) return message('This bet exceeds your balance.');
  clearResult();
  for (let [key, v] of entries) {
    for (const coin of [...chips].reverse()) while (v >= coin) {
      placed.push([key, coin]);
      v -= coin;
    }
  }
  paintBets();
  entries.slice(0, 24).forEach(([id], i) => throwToTable(id, placed.findLast(e => e[0] === id)[1], i * 16));
  effect('chip', .17);
  update();
}

function makeChips() {
  $('chips').replaceChildren();
  for (const value of chips) {
    const b = node('button', '', 'chip');
    b.dataset.value = value;
    b.setAttribute('aria-label', cash(value) + ' chip');
    const img = new Image();
    img.alt = '';
    img.src = chip(value);
    b.append(img);
    b.onclick = () => {
      selected = value;
      effect('chip', 0, .65);
      try {
        localStorage.setItem('roulette.coin', value);
      } catch {}
      update();
    };
    $('chips').append(b);
  }
  coinStack();
}

function api(action, entries, spinId) {
  const body = {
    action,
    mode
  };
  if (state?.scope !== 'account') body.browserKey = guestBrowser();
  if (action !== 'resume') body.revision = state.revision;
  if (entries) body.entries = entries;
  if (spinId) body.spinId = spinId;
  return requestTable(body);
}

function autoChip() {
  if (selected > limit()) selected = [...chips].reverse().find(x => x <= limit()) || 1;
}

async function load(action = 'resume') {
  if (lesson) return;
  offline = false;
  busy = true;
  placed = [];
  clearResult();
  paintBets();
  update();
  try {
    state = await api(action);
    autoChip();
    wheel.pose(last()?.number);
    updateRecent();
    if (state.conflict) message('This table changed in another tab. Latest balance restored.');
    try {
      localStorage.setItem('roulette.mode', mode);
    } catch {}
  } catch {
    offline = true;
    message('Table unavailable. Use Retry to reconnect.', 4800);
  }
  busy = false;
  update();
}

function showOutcome(r) {
  const n = r.number,
    net = r.paid - r.stake;
  outcome = {
    number: n,
    net
  };
  hover = '';
  $('squares').querySelector('[data-id="n' + n + '"]').classList.add('hit');
  for (const [key] of r.entries) {
    const won = bets[key].nums.includes(n);
    if (won) tokenEl(key)?.classList.add('win');
  }
  const result = $('result');
  result.hidden = false;
  result.style.setProperty('--outcome', color(n));
  result.replaceChildren(node('b', n), node('span', net > 0 ? 'Win ' + signed(net) : net === 0 ? 'Even' : nameOf(n) + ' ' + signed(net)));
  if (net > 0 && !reduced()) celebration(net >= 100 || r.entries.some(e => e[0] === 'n' + n));
  if (net > 0) {
    effect('chip');
    effect('chip', .105);
    effect('chip', .22);
  }
  fadeTimer = setTimeout(() => result.hidden = true, net > 0 ? 3600 : 2550);
  $('hint').textContent = n + ' ' + nameOf(n) + ' · ' + (r.paid ? cash(r.paid) + ' returned' : 'No payout');
}

function moneyAnimation(r, finalBank) {
  const quick = reduced(),
    duration = quick ? 1 : 820;
  if (!quick) {
    const wheelPos = {
        ...point($('wheelZone')),
        w: 30
      },
      bankPos = {
        ...point($('bank')),
        w: 30
      };
    for (const [i, [id, amt]] of r.entries.slice(0, 36).entries()) {
      const t = tokenEl(id),
        p = point(t),
        hit = bets[id].nums.includes(r.number);
      if (hit) {
        const pay = amt * bets[id].pays;
        const n = Math.min(4, Math.ceil(pay / 25));
        let left = pay;
        for (let k = 0; k < n; k++) {
          const v = Math.ceil(left / (n - k));
          left -= v;
          fly(chip('gold', v), wheelPos, p, 295, k * 38);
          fly(chip('gold', v), p, bankPos, 350, 375 + k * 30);
        }
      }
      fly(t.lastElementChild.src, p, hit ? bankPos : wheelPos, 340, hit ? 380 : Math.min(i * 9, 170));
      t.animate([{
        opacity: 1
      }, {
        opacity: 0
      }], {
        delay: hit ? 370 : Math.min(i * 9, 170),
        duration: 35,
        fill: 'forwards'
      });
    }
  }
  const base = finalBank - r.paid;
  return new Promise(resolve => {
    const begin = performance.now();
    function tick(t) {
      const k = Math.max(0, Math.min(1, (t - begin) / duration));
      $('cash').textContent = cash(base + Math.round(r.paid * (1 - (1 - k) ** 3)));
      if (k < 1) requestAnimationFrame(tick);else resolve();
    }
    requestAnimationFrame(tick);
  });
}

async function spin() {
  if (busy) return;
  if (offline) return load();
  if (!lesson && table()?.done) return load('reset');
  if (!lesson && !bank()) return load('refill');
  if (!total()) return message('Tap a number or an outside bet to place your chip.');
  if (lesson === 1) return;
  const entries = group(),
    sample = !!lesson;
  if (sample) lesson = 3;
  hover = '';
  busy = true;
  $('notice').hidden = true;
  clearResult();
  update();
  let saved, round;
  try {
    if (sample) round = {
      number: 32,
      entries,
      stake: 5,
      paid: 10
    };else {
      const {
        current,
        status
      } = await sendSpin(api, entries);
      if (status !== 'settled') {
        busy = false;
        if (status === 'wait' || status === 'wager') {
          update();
          return message(status === 'wait' ? 'Table busy. Wait a few seconds before spinning.' : 'Check your chips and the $500 table limit.', 3800);
        }
        const same = current.revision === state.revision;
        state = current;
        if (!same) {
          placed = [];
          autoChip();
          wheel.pose(last()?.number);
          updateRecent();
          paintBets();
        }
        update();
        if (status === 'changed') return message('Another tab played first. Your balance has been updated.', 4200);
        if (status === 'session') return message('Table reconnected. Check your balance before placing a new bet.', 4500);
        return message(same ? 'No result yet. Your chips are still on the table.' : 'Table restored. Check History for the last result.', 4500);
      }
      saved = current;
      round = saved.table.history[0];
    }
  } catch {
    busy = false;
    offline = true;
    update();
    return message('Connection lost. Retry will check the table without placing a bet.', 4800);
  }
  if (!reduced()) effect('roll', 1.6, 1.9);
  await wheel.spin(round.number, reduced());
  showOutcome(round);
  await wait(reduced() ? 310 : 780);
  await moneyAnimation(round, sample ? 1005 : saved.table.bank);
  if (!sample) state = saved;
  busy = false;
  placed = [];
  paintBets();
  if (sample) return endLesson(true);
  autoChip();
  updateRecent();
  update();
  if (table().done) finishRun();
}
let prior = null;

function tutorial() {
  if (busy || offline || lesson) return;
  close();
  prior = {
    placed,
    selected,
    kind
  };
  placed = [];
  selected = 5;
  kind = 'Straight';
  lesson = 1;
  clearResult();
  wheel.pose();
  updateMarks();
  paintBets();
  updateRecent();
  update();
}

function endLesson(completed = false) {
  if (busy || !lesson) return;
  ({
    placed,
    selected,
    kind
  } = prior);
  lesson = 0;
  prior = null;
  clearResult();
  wheel.pose(last()?.number);
  updateMarks();
  paintBets();
  updateRecent();
  update();
  if (completed) {
    dialog('Guided spin');
    title('32 red · $10 returned');
    para('Your $5 red bet paid 1 to 1. You got your $5 chip back plus $5 profit. This was a scripted lesson and your table balance is unchanged.');
    action('Back to the table', close, true);
  }
}
const content = $('content');

function close() {
  $('panel').close();
}

function dialog(label) {
  $('panelTitle').textContent = label;
  content.replaceChildren();
  if (!$('panel').open) $('panel').showModal();
  $('panel').scrollTop = 0;
}

function add(el) {
  content.append(el);
  return el;
}
const para = s => add(node('p', s)),
  title = s => add(node('h3', s));

function action(label, fn, primary = false) {
  const b = add(node('button', label, primary ? 'gold' : 'soft'));
  b.onclick = fn;
  return b;
}

function row(label, detail, tail, fn, active = false) {
  const r = add(node(fn ? 'button' : 'div', '', 'row' + (active ? ' selected' : '')));
  const left = node('div', '', 'long');
  left.append(node('b', label));
  if (detail) left.append(node('small', detail));
  r.append(left);
  if (tail) r.append(node('strong', tail));
  if (fn) r.onclick = fn;
  return r;
}

function changeMode(next) {
  if (next === mode) return close();
  const change = () => {
    close();
    mode = next;
    kind = 'Straight';
    state = null;
    updateMarks();
    load();
  };
  if (!placed.length) return change();
  dialog('Switch tables?');
  para('Switching tables clears your unplayed bets. Your balance stays the same.');
  action('Switch to ' + modes[next].name, change, true);
  action('Stay here', close);
}

function confirmReset() {
  dialog('Reset ' + modes[mode].name + '?');
  para('Start this table again with ' + cash(modes[mode].initial) + '. This clears its balance and history. Other tables and Club rewards stay as they are.');
  action('Reset table', () => {
    close();
    load('reset');
  }, true);
  action('Cancel', close);
}

function chooseMode() {
  dialog('Choose a table');
  for (const [key, m] of Object.entries(modes)) {
    if (key === 'climb') title('Challenges');
    row(m.name, m.info, mode === key ? 'Playing' : state.stats.completed[key] ? 'Won' : '', () => changeMode(key), mode === key);
  }
  title('Table settings');
  row('Graphics', 'Auto uses 3D when available. Lite uses a flat wheel.', {
    auto: 'Auto',
    full: 'Full',
    lite: 'Lite'
  }[prefs.quality], () => {
    prefs.quality = {
      auto: 'full',
      full: 'lite',
      lite: 'auto'
    }[prefs.quality];
    wheel.quality(prefs.quality);
    apply();
    chooseMode();
  });
  row('Animations', 'The system reduced motion setting takes priority.', prefs.motion ? 'On' : 'Off', () => {
    prefs.motion = !prefs.motion;
    apply();
    chooseMode();
  });
  action('Reset ' + modes[mode].name, confirmReset);
}

function finishRun() {
  dialog(table().done === 'won' ? 'Challenge complete' : 'Challenge finished');
  title(modes[mode].name);
  para(table().count + (table().count === 1 ? ' spin' : ' spins') + ' · ' + table().wins + (table().wins === 1 ? ' win' : ' wins') + ' · ' + cash(bank()) + ' remaining.');
  action('Play again', () => {
    close();
    load('reset');
  }, true);
  action('Choose a table', chooseMode);
  action('See results', history);
}

function club() {
  dialog('Club rewards');
  const stats = state.stats;
  para('Classic · ' + stats.rounds + (stats.rounds === 1 ? ' spin' : ' spins') + ' · ' + stats.wins + (stats.wins === 1 ? ' win' : ' wins') + ' · Best profit ' + cash(stats.peak));
  title('Table felt');
  for (const [name, desc, on] of [['Emerald', 'Original casino felt', true], ['Sapphire', 'Play 5 Classic spins', stats.rounds >= 5], ['Burgundy', 'Win 3 Classic spins', stats.wins >= 3], ['Midnight', 'Complete a challenge', Object.keys(stats.completed).length > 0], ['Violet', 'Hit a straight-up bet in Classic', stats.exact > 0]]) {
    const r = row(name, desc, !on ? 'Locked' : prefs.felt === name ? 'In use' : 'Apply', () => {
      prefs.felt = name;
      setSurface();
      apply();
      club();
    }, name === prefs.felt);
    r.disabled = !on;
    const sw = node('i', '', 'swatch');
    sw.style.background = 'linear-gradient(135deg,' + surfaces[name][1] + ',' + surfaces[name][2] + ')';
    r.prepend(sw);
  }
}

function history() {
  dialog('Spin history');
  const t = table();
  para(modes[mode].name + ' · ' + t.count + (t.count === 1 ? ' spin' : ' spins') + ' · ' + t.wins + (t.wins === 1 ? ' win' : ' wins') + ' · Best ' + cash(t.best));
  if (!t.history.length) para('Your last 40 spins will appear here. Select a spin to see each wager and payout.');
  for (const r of t.history) {
    const net = r.paid - r.stake;
    const item = row(nameOf(r.number), cash(r.stake) + ' bet · ' + cash(r.paid) + ' returned', signed(net), () => roundDetails(r));
    item.prepend(pocket(r.number));
    item.lastChild.className = net > 0 ? 'positive' : net < 0 ? 'negative' : '';
  }
}

function roundDetails(r) {
  dialog('Spin details');
  title(r.number + ' ' + nameOf(r.number) + ' · ' + signed(r.paid - r.stake));
  para(new Date(r.at).toLocaleString() + ' · ' + cash(r.stake) + ' bet');
  for (const [id, v] of r.entries) {
    const b = bets[id],
      hit = b.nums.includes(r.number);
    row(b.label, cash(v) + ' at ' + b.pays + ' to 1', cash(hit ? v * (b.pays + 1) : 0));
  }
  para('Returned ' + cash(r.paid) + ' including winning stakes.');
  action('Back to history', history);
}

function ticket() {
  dialog('Your bets');
  const entries = group(),
    stake = total();
  if (!stake) {
    para('Choose a chip and tap a number, a range or a color. You can place several bets before each spin.');
    return;
  }
  const returns = cfg.wheel.map(n => betValue(entries, n)),
    cover = returns.filter(n => n > 0).length;
  const profitable = returns.filter(n => n > stake).length;
  para(cash(stake) + ' on ' + cover + ' of 37 numbers. ' + profitable + (profitable === 1 ? ' outcome gives' : ' outcomes give') + ' a profit. Best net result ' + signed(Math.max(...returns) - stake) + '.');
  for (const [id, v] of entries) row(bets[id].label, cash(v) + ' · Pays ' + bets[id].pays + ' to 1', 'Remove', () => {
    placed = placed.filter(e => e[0] !== id);
    paintBets();
    update();
    ticket();
  });
  action('Return to table', close, true);
}

function rules() {
  dialog('How to play');
  action('Try a guided spin', tutorial, true);
  para('Choose a play chip, then tap the felt to place it. Tap again to add more. Press Spin to lock in the bets and start the wheel.');
  title('European roulette');
  para('The wheel has 37 equally likely pockets. Zero is green. It pays only on bets that include zero. A win returns the stake plus the listed profit.');
  title('Payouts');
  for (const [label, n, p] of [['Straight up', 1, 35], ['Split', 2, 17], ['Street or zero trio', 3, 11], ['Corner or first four', 4, 8], ['Six line', 6, 5], ['Column or dozen', 12, 2], ['Color, parity or half', 18, 1]]) row(label, n + (n === 1 ? ' number' : ' numbers'), p + ' to 1');
  title('Placing bets');
  para('Use the grid menu below the layout to bet on shared edges or corners. Tap Total bet to review your wagers. Undo removes your last chip. Rebet restores the previous stake for you to review before spinning.');
  para('Space spins, Z undoes a chip, C clears the table, R repeats the last bet and keys 1–6 select chips.');
  title('Play chips only');
  para('The limit is $500 per spin. All chips are virtual with no cash value. Refills are free in Classic and Practice.');
  para(state?.scope === 'account' ? 'Your roulette progress is saved to your signed-in account.' : 'Guest progress is linked to this browser. Clearing site data can start a new game.');
}

function chooseKind() {
  dialog('Inside bets');
  para('Choose a bet, then tap a gold marker on the table. Outside bets stay available.');
  const help = {
    Straight: 'Tap one number, including zero.',
    Split: 'Two numbers sharing a side.',
    Street: 'One group of three or a trio with zero.',
    Corner: 'Four numbers meeting at a point, including the first four.',
    Line: 'Two neighboring streets, six numbers.'
  };
  for (const [id, label] of Object.entries(kinds)) {
    const b = Object.values(bets).find(b => b.kind === id);
    row(label, help[id], b.pays + ' to 1', () => {
      kind = id;
      close();
      updateMarks();
      update();
    }, kind === id);
  }
}

function soundPanel() {
  dialog('Table audio');
  action(prefs.muted ? 'Turn sound on' : 'Mute all sound', () => {
    prefs.muted = !prefs.muted;
    apply();
    soundPanel();
  }, true);
  for (const [id, label] of [['music', 'Music'], ['ambience', 'Casino ambience'], ['effects', 'Wheel and chips']]) {
    const block = add(node('label')),
      line = node('div', '', 'group'),
      read = node('strong', prefs[id] + '%');
    line.append(node('span', label), read);
    block.append(line);
    const slider = node('input');
    slider.type = 'range';
    slider.value = prefs[id];
    slider.min = 0;
    slider.max = 100;
    slider.oninput = () => {
      prefs[id] = Number(slider.value);
      read.textContent = prefs[id] + '%';
      apply();
    };
    block.append(slider);
  }
  para('Music · Velvet Ace');
}
$('exit').onclick = close;
$('panel').onclick = e => {
  if (e.target === $('panel')) {
    const r = $('panel').getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close();
  }
};
$('spin').onclick = spin;
$('undo').onclick = () => remove();
$('clear').onclick = clear;
$('rebet').onclick = () => repeat(last().entries);
$('guide').onclick = tutorial;
$('guide').setAttribute('aria-label', 'Learn to play');
$('endLesson').onclick = () => endLesson();
$('kind').onclick = chooseKind;
$('ticket').onclick = ticket;
$('history').onclick = history;
$('rules').onclick = rules;
$('modes').onclick = chooseMode;
$('club').onclick = club;
$('volume').onclick = soundPanel;
$('full').hidden = !document.fullscreenEnabled;
$('full').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();else await document.documentElement.requestFullscreen();
  } catch {
    message('Full screen is unavailable here.');
  }
};
document.addEventListener('fullscreenchange', () => document.querySelector('#full use').setAttribute('href', document.fullscreenElement ? '#collapse' : '#expand'));
window.addEventListener('keydown', e => {
  if (e.repeat || e.altKey || e.ctrlKey || e.metaKey || $('panel').open || busy) return;
  if (lesson && e.key === 'Escape') return endLesson();
  if (e.key === ' ' && document.activeElement?.matches('button:focus-visible')) return;
  const id = {
    ' ': 'spin',
    z: 'undo',
    c: 'clear',
    r: 'rebet'
  }[e.key.toLowerCase()];
  if (id) {
    e.preventDefault();
    $(id).click();
  }
  if (/^[1-6]$/.test(e.key)) coinEl(chips[Number(e.key) - 1]).click();
});
window.addEventListener('online', () => {
  if (!busy && offline) load();
});
setSurface();
makeLayout();
makeChips();
fit();
$('app').classList.add('ready');
new ResizeObserver(fit).observe($('arena'));
window.addEventListener('resize', updateRecent);
wheel = createWheel(cfg, $('flat'), $('wheel'));
wheel.quality(prefs.quality);
document.fonts.ready.then(() => {
  makeChips();
  update();
});
load();
