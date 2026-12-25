// Board positions are in cells. The top row starts with 3. A seam has integer coordinates.
export const wheel = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
export const red = [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36];
export const modes = {
  classic: {
    name: 'Classic',
    initial: 1000,
    info: 'Play at your own pace and unlock table finishes.'
  },
  practice: {
    name: 'Practice',
    initial: 1000,
    info: 'Check coverage, payouts and possible results with a separate balance.'
  },
  climb: {
    name: 'The climb',
    initial: 100,
    limit: 8,
    info: 'Reach $150 within 8 spins.'
  },
  trio: {
    name: 'Three wins',
    initial: 100,
    limit: 6,
    info: 'Finish ahead on 3 spins in 6 rounds.'
  },
  bull: {
    name: 'Bullseye',
    initial: 75,
    limit: 10,
    info: 'Land a straight-up number within 10 spins.'
  }
};
export const maxBet = 500;
export const chips = [1, 5, 10, 25, 100, 500];
export const bets = {};
const range = (a, n) => Array.from({
  length: n
}, (_, i) => a + i);

function add(id, kind, nums, x, y, label) {
  bets[id] = {
    kind,
    nums,
    x,
    y,
    label: label ?? kind + ' ' + nums.join('–'),
    pays: 36 / nums.length - 1
  };
}
add('n0', 'Straight', [0], .5, 1.5, 'Zero');
for (let c = 0; c < 12; c++) {
  const a = c * 3 + 1;
  for (let i = 0; i < 3; i++) {
    const n = a + i,
      x = c + 1.5,
      y = 2.5 - i;
    add('n' + n, 'Straight', [n], x, y, 'Number ' + n);
    if (!c) add('s0_' + n, 'Split', [0, n], 1, y);
    if (c < 11) add('h' + n, 'Split', [n, n + 3], x + .5, y);
    if (i < 2) {
      add('v' + n, 'Split', [n, n + 1], x, y - .5);
      if (c < 11) add('c' + n, 'Corner', [n, n + 1, n + 3, n + 4], x + .5, y - .5);
    }
  }
  add('t' + a, 'Street', range(a, 3), c + 1.5, 3, 'Street ' + a + '–' + (a + 2));
  if (c < 11) add('l' + a, 'Line', range(a, 6), c + 2, 3, 'Six line ' + a + '–' + (a + 5));
}
add('a0', 'Street', [0, 1, 2], 1, 2, 'Trio 0–1–2');
add('b0', 'Street', [0, 2, 3], 1, 1, 'Trio 0–2–3');
add('first', 'Corner', [0, 1, 2, 3], 1, 3, 'First four');
const all = range(1, 36);
for (let k = 0; k < 3; k++) {
  add('col' + k, 'Column', all.filter(n => (n + k) % 3 === 0), 13.5, k + .5, 'Column ' + (3 - k));
  add('dz' + k, 'Dozen', range(k * 12 + 1, 12), 3 + 4 * k, 3.5, ['1st 12', '2nd 12', '3rd 12'][k]);
}
for (const [i, [id, nums, label]] of [['low', range(1, 18), '1–18'], ['even', all.filter(n => !(n % 2)), 'Even'], ['red', red, 'Red'], ['black', all.filter(n => !red.includes(n)), 'Black'], ['odd', all.filter(n => n % 2), 'Odd'], ['high', range(19, 18), '19–36']].entries()) add(id, 'Even money', nums, 2 + 2 * i, 4.5, label);
export const config = {
  wheel,
  red,
  modes,
  maxBet,
  chips,
  bets
};

export function opening(mode) {
  return {
    bank: modes[mode].initial,
    count: 0,
    wins: 0,
    best: 0,
    history: [],
    done: null
  };
}

export function settle(entries, n) {
  let stake = 0,
    paid = 0;
  const hits = [];
  for (const [id, amount] of entries) {
    stake += amount;
    if (bets[id].nums.includes(n)) {
      paid += amount * (bets[id].pays + 1);
      hits.push(id);
    }
  }
  return {
    stake,
    paid,
    net: paid - stake,
    hits
  };
}

export function validate(entries, bank) {
  if (!Array.isArray(entries) || !entries.length || entries.length > Object.keys(bets).length) return false;
  const ids = new Set();
  let total = 0;
  for (const e of entries) {
    if (!Array.isArray(e) || e.length !== 2) return false;
    const [id, amount] = e;
    if (typeof id !== 'string' || !Object.hasOwn(bets, id) || ids.has(id) || !Number.isSafeInteger(amount) || amount <= 0) return false;
    ids.add(id);
    total += amount;
    if (total > maxBet || total > bank) return false;
  }
  return true;
}

export function applyRound(table, mode, entries, n, stats, now) {
  const {
    stake,
    paid,
    hits,
    net
  } = settle(entries, n);
  table.bank += net;
  table.count++;
  table.wins += Number(net > 0);
  table.best = Math.max(table.best, net);
  table.history.unshift({
    number: n,
    entries,
    stake,
    paid,
    at: now
  });
  table.history.length = Math.min(40, table.history.length);
  const exact = hits.includes('n' + n);
  if (mode === 'classic') {
    stats.rounds++;
    stats.wins += Number(net > 0);
    stats.exact += Number(exact);
    stats.peak = Math.max(stats.peak, net);
  }
  if (modes[mode].limit) {
    const won = mode === 'bull' ? exact : mode === 'trio' ? table.wins >= 3 : table.bank >= 150;
    if (won) {
      table.done = 'won';
      stats.completed[mode] = true;
    } else if (!table.bank || table.count >= modes[mode].limit) table.done = 'finished';
  }
}
