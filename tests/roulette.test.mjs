import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openTableDatabase } from '../server/sqlite.mjs';
import { sendSpin, guestBrowser } from '../public/roulette/connection.js';
import { wheel, red, bets, settle, validate, opening, applyRound } from '../server/rules.mjs';
import { draw, handleTable } from '../server/table.mjs';

test('single zero, European order, red and black alternate', () => {
  assert.equal(wheel.join(','), '0,32,15,19,4,21,2,25,17,34,6,27,13,36,11,30,8,23,10,5,24,16,33,1,20,14,31,9,22,18,29,7,28,12,35,3,26');
  assert.deepEqual(wheel.slice().sort((a, b) => a - b), Array.from({
    length: 37
  }, (_, i) => i));
  wheel.forEach((n, i) => assert.equal(red.includes(n), i % 2 === 1));
});

test('each number has exactly six accepted random bytes, all remaining bytes are redrawn', () => {
  const counts = Array(37).fill(0);
  for (let i = 0; i < 256; i++) {
    let calls = 0;
    const number = draw(b => b[0] = calls++ ? 0 : i);
    if (i < 222) counts[number]++;else assert.equal(calls, 2);
  }
  assert.ok(counts.every(n => n === 6));
});

test('all standard positions are distinct and fit on the betting layout', () => {
  const counts = {};
  const sets = new Set();
  for (const {
    kind,
    nums,
    x,
    y
  } of Object.values(bets)) {
    counts[kind] = (counts[kind] || 0) + 1;
    assert.ok(x > 0 && y > 0 && x < 14 && y < 5);
    assert.ok(nums.every(n => wheel.includes(n)));
    assert.equal(new Set(nums).size, nums.length);
    sets.add([...nums].sort((a, b) => a - b).join(','));
  }
  assert.deepEqual(counts, {
    Straight: 37,
    Split: 60,
    Street: 14,
    Corner: 23,
    Line: 11,
    Column: 3,
    Dozen: 3,
    'Even money': 6
  });
  assert.equal(sets.size, 157);
});
for (const [size, profit] of [[1, 35], [2, 17], [3, 11], [4, 8], [6, 5], [12, 2], [18, 1]]) {
  test('every ' + size + '-number bet pays ' + profit + ' to 1 across all pockets', () => {
    for (const [id, bet] of Object.entries(bets).filter(([, b]) => b.nums.length === size)) {
      let total = 0;
      for (const n of wheel) {
        const r = settle([[id, 7]], n);
        assert.equal(r.net, bet.nums.includes(n) ? profit * 7 : -7, id);
        assert.equal(r.paid, r.stake + r.net);
        total += r.paid;
      }
      assert.equal(total, 36 * 7);
    }
  });
}

test('zero pays on the two trios, the first four and zero splits, never even money', () => {
  const paid = Object.keys(bets).filter(k => settle([[k, 1]], 0).paid);
  assert.deepEqual(paid.sort(), ['a0', 'b0', 'first', 'n0', 's0_1', 's0_2', 's0_3']);
});

test('overlapping bets credit each winning wager plus its stake once', () => {
  const r = settle([['n32', 1], ['red', 5], ['even', 10], ['dz2', 5], ['black', 10]], 32);
  assert.equal(r.stake, 31);
  assert.equal(r.paid, 36 + 10 + 20 + 15);
  assert.equal(r.net, 50);
});

test('malformed bets, unknown spots, duplicates, overdrafts and fractional chips are rejected', () => {
  for (const entries of [[], null, {}, ['red'], [['n37', 1]], [['constructor', 1]], [['__proto__', 1]], [[['odd'], 2]], [['red', -1]], [['red', '1']], [['red', 0]], [['odd', 0.25]], [['even', 2], ['even', 5]], [['even', 2, 50]], [['red', Number.MAX_SAFE_INTEGER]], [['red', 500], ['odd', 1]]]) assert.equal(validate(entries, 1000), false);
  assert.equal(validate([['red', 25], ['odd', 5]], 29), false);
  assert.equal(validate([['n0', 500]], 500), true);
});

test('challenges end on the goal or their exact spin limit and keep Classic untouched', () => {
  const stats = {
    rounds: 0,
    wins: 0,
    exact: 0,
    peak: 0,
    completed: {}
  };
  for (const [mode, n, count, amount, id] of [['climb', 1, 1, 50, 'red'], ['trio', 1, 3, 5, 'red'], ['bull', 18, 1, 1, 'n18']]) {
    const table = opening(mode);
    for (let i = 0; i < count; i++) applyRound(table, mode, [[id, amount]], n, stats, i);
    assert.equal(table.done, 'won');
    assert.equal(stats.completed[mode], true);
  }
  const failed = opening('climb');
  for (let i = 0; i < 8; i++) applyRound(failed, 'climb', [['red', 1]], 0, stats, i);
  assert.equal(failed.done, 'finished');
  assert.equal(stats.rounds, 0);
});

test('5,000 spins conserve balances and bound history', () => {
  const stats = {
      rounds: 0,
      wins: 0,
      exact: 0,
      peak: 0,
      completed: {}
    },
    t = opening('classic');
  let expected = t.bank;
  for (let i = 0; i < 5000; i++) {
    const n = wheel[17 * i % 37],
      entries = [['red', 1], ['odd', 2], ['n0', 1]];
    assert.ok(validate(entries, t.bank));
    applyRound(t, 'classic', entries, n, stats, i);
    expected += -4 + (red.includes(n) ? 2 : 0) + (n % 2 ? 4 : 0) + (n === 0 ? 36 : 0);
    assert.equal(t.bank, expected);
    assert.ok(t.history.length <= 40);
  }
  assert.equal(stats.rounds, 5000);
  assert.equal(t.history.length, 40);
});

function fixture(t) {
  const db = openTableDatabase();
  t.after(() => db.close());
  return async (body, cookie = '', site = 'same-origin', viewerId = null) => {
    const request = new Request('https://local.invalid/api/roulette', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'sec-fetch-site': site,
        cookie
      },
      body: JSON.stringify({
        mode: 'classic',
        ...body
      })
    });
    const res = await handleTable(request, db, viewerId);
    assert.match(res.headers.get('cache-control'), /no-store/);
    return {
      status: res.status,
      cookie: res.headers.get('set-cookie'),
      ...(await res.json())
    };
  };
}

test('two tabs racing the same revision settle only once, then resume after a lost response', async t => {
  const send = fixture(t),
    a = await send({
      action: 'resume'
    }),
    cookie = a.cookie.split(';')[0];
  assert.match(a.cookie, /HttpOnly; SameSite=Strict; Secure/);
  const cmd = {
    action: 'spin',
    revision: a.revision,
    entries: [['red', 10]]
  };
  const both = await Promise.all([send(cmd, cookie), send(cmd, cookie)]);
  assert.deepEqual(both.map(x => x.status).sort(), [200, 409]);
  assert.deepEqual(both[0].table, both[1].table);
  const current = await send({
    action: 'resume'
  }, cookie);
  assert.deepEqual(current.table, both[0].table);
  assert.equal(current.table.history.length, 1);
  assert.equal(current.table.bank, red.includes(current.table.history[0].number) ? 1010 : 990);
  assert.equal((await send(cmd, cookie)).status, 409);
});

test('the server rejects forged numbers, cross-site requests and invalid stake changes without a save', async t => {
  const send = fixture(t),
    a = await send({
      action: 'resume'
    }),
    cookie = a.cookie.split(';')[0];
  const cmd = {
    action: 'spin',
    revision: a.revision,
    entries: [['n0', 1]]
  };
  for (const extra of [{
    number: 0
  }, {
    account: 'other'
  }, {
    bank: 10
  }, {
    mode: 'constructor'
  }, {
    entries: [['red', 600]]
  }]) assert.ok((await send({
    ...cmd,
    ...extra
  }, cookie)).status >= 400);
  assert.equal((await send(cmd, cookie, 'cross-site')).status, 403);
  assert.equal((await send({
    action: 'refill',
    revision: a.revision
  }, cookie)).status, 422);
  assert.equal((await send({
    action: 'resume'
  }, cookie)).revision, a.revision);
});

test('guest saves, table modes and resets are independent', async t => {
  const send = fixture(t),
    a = await send({
      action: 'resume'
    }),
    cookie = a.cookie.split(';')[0];
  const spin = await send({
    action: 'spin',
    revision: a.revision,
    entries: [['red', 5]]
  }, cookie);
  const other = await send({
    action: 'resume'
  });
  assert.equal(other.table.count, 0);
  assert.notEqual(other.revision, spin.revision);
  const practice = await send({
    action: 'resume',
    mode: 'practice'
  }, cookie);
  assert.equal(practice.table.count, 0);
  const reset = await send({
    action: 'reset',
    revision: practice.revision
  }, cookie);
  assert.equal(reset.table.count, 0);
  assert.equal(reset.stats.rounds, 1);
});

test('the browser keeps a stable fallback key even with no cookie or web storage', () => {
  const key = guestBrowser();
  assert.match(key, /^[a-f0-9-]{36}$/);
  assert.equal(guestBrowser(), key);
});
for (const signedIn of [true, false]) {
  for (const mode of ['classic', 'practice', 'climb', 'trio', 'bull']) {
    test(mode + ' can spin and reload with no game cookies as ' + (signedIn ? 'a signed-in player' : 'an anonymous guest'), async t => {
      const send = fixture(t),
        browserKey = crypto.randomUUID(),
        who = signedIn ? 'test-viewer-a' : null;
      const cmd = body => send({
        mode,
        ...body
      }, '', 'same-origin', who);
      const a = await cmd({
        action: 'resume',
        browserKey
      });
      assert.equal(a.scope, signedIn ? 'account' : 'browser');
      assert.equal(a.cookie, null);
      const request = async (action, entries, spinId) => {
        const body = {
          action
        };
        if (action === 'spin') Object.assign(body, {
          entries,
          revision: a.revision,
          spinId
        });
        if (!signedIn) body.browserKey = browserKey;
        const response = await cmd(body);
        assert.equal(response.status, 200);
        return response;
      };
      const {
        current,
        status
      } = await sendSpin(request, [['red', 5]]);
      assert.equal(status, 'settled');
      assert.equal(current.table.count, 1);
      const result = current.table.history[0];
      assert.equal(current.table.bank, a.table.bank - 5 + result.paid);
      const b = await cmd({
        action: 'resume',
        browserKey: signedIn ? crypto.randomUUID() : browserKey
      });
      assert.equal(current.revision, b.revision);
      assert.deepEqual(current.table, b.table);
      const other = await send({
        action: 'resume',
        mode,
        browserKey: signedIn ? browserKey : crypto.randomUUID()
      }, '', 'same-origin', signedIn ? 'test-viewer-b' : null);
      assert.equal(other.table.count, 0);
      assert.notEqual(other.revision, current.revision);
      assert.equal(JSON.stringify(b).includes('test-viewer'), false);
      assert.equal(JSON.stringify(b).includes(browserKey), false);
    });
  }
}

test('a missing spin response is recovered by reading the original receipt once', async t => {
  const send = fixture(t),
    browserKey = crypto.randomUUID();
  const a = await send({
      action: 'resume',
      browserKey
    }),
    calls = [];
  const post = async (action, entries, spinId) => {
    calls.push(action);
    if (action === 'resume') return send({
      action,
      browserKey
    });
    const r = await send({
      action,
      browserKey,
      revision: a.revision,
      spinId,
      entries
    });
    assert.equal(r.status, 200);
    throw new Error('timeout');
  };
  const recovered = await sendSpin(post, [['black', 10]]);
  assert.equal(recovered.status, 'settled');
  assert.deepEqual(calls, ['spin', 'resume']);
  assert.equal(recovered.current.table.count, 1);
  assert.equal(recovered.current.table.history[0].stake, 10);
});

test('a different tab’s result cannot be mistaken for a lost reply', async t => {
  const send = fixture(t),
    browserKey = crypto.randomUUID();
  const a = await send({
    action: 'resume',
    browserKey
  });
  const post = async (action, entries) => {
    if (action === 'resume') return send({
      action,
      browserKey
    });
    await send({
      action,
      browserKey,
      entries,
      spinId: crypto.randomUUID(),
      revision: a.revision
    });
    throw Error('timeout');
  };
  const recovered = await sendSpin(post, [['black', 10]]);
  assert.equal(recovered.status, 'unconfirmed');
  assert.equal(recovered.current.table.count, 1);
});

test('guest keys cannot access a signed-in account and forged account fields are rejected', async t => {
  const send = fixture(t),
    id = crypto.randomUUID();
  const logged = await send({
    action: 'resume'
  }, '', 'same-origin', id);
  const guest = await send({
    action: 'resume',
    browserKey: id
  });
  assert.notEqual(logged.revision, guest.revision);
  assert.equal((await send({
    action: 'resume',
    viewerId: id
  })).status, 400);
  assert.equal((await send({
    action: 'resume',
    browserKey: 'viewer/' + id
  })).status, 400);
  assert.equal((await send({
    action: 'resume',
    spinId: id
  })).status, 400);
});
