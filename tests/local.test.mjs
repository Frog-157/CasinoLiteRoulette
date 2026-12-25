import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createLocalServer } from '../server/local.ts';
import { config, settle } from '../server/rules.mjs';
import { guestBrowser, requestTable, sendSpin } from '../public/roulette/connection.js';

async function start(t, filename) {
  const server = createLocalServer(filename);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port;
  const stop = async () => {
    if (!server.listening) return;
    const closed = once(server, 'close');
    server.close();
    await closed;
  };
  t.after(stop);
  return {
    base, stop,
    post(body, headers = {}) {
      return fetch(base + '/api/roulette', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: base, ...headers },
        body: JSON.stringify({ mode: 'classic', ...body })
      });
    }
  };
}

test('the browser receives the same board as the payout engine, with no external API', async t => {
  const { base } = await start(t);
  for (const path of ['/', '/index.html']) {
    const response = await fetch(base + path);
    const policy = response.headers.get('content-security-policy').split(';').map(s => s.trim());
    assert.ok(policy.includes("default-src 'self'"));
    assert.ok(policy.includes("connect-src 'self'"));
    assert.ok(policy.includes("img-src 'self' data:"));
    const page = await response.text();
    const match = page.match(/<script type="application\/json" id="config">(.+?)<\/script>/);
    assert.deepEqual(JSON.parse(match[1]), config);
    assert.doesNotMatch(page, /(?:src|href)="(?:https?:)?\/\//);
    assert.match(page, /src="\/roulette\/game\.js/);
  }
});

test('all game assets are served locally and private paths stay outside the public directory', async t => {
  const { base } = await start(t);
  const assets = [
    ['game.js?v=2', 'text/javascript'], ['art.js', 'text/javascript'],
    ['connection.js', 'text/javascript'], ['croupier.js', 'text/javascript'],
    ['audio.js', 'text/javascript'], ['wheel.js', 'text/javascript'],
    ['vendor/three.module.min.js', 'text/javascript'], ['glove.bin', 'application/octet-stream'],
    ['table.css', 'text/css'], ['spade.svg', 'image/svg+xml'],
    ['vendor/cinzel.woff2', 'font/woff2'], ['vendor/manrope.woff2', 'font/woff2'],
    ...['velvet-ace', 'card-room', 'chip', 'roll'].map(name => [name + '.mp3', 'audio/mpeg'])
  ];
  for (const [name, type] of assets) {
    const response = await fetch(base + '/roulette/' + name);
    assert.equal(response.status, 200, name);
    assert.equal(response.headers.get('content-type').split(';')[0], type, name);
    assert.ok((await response.arrayBuffer()).byteLength > 0);
  }
  for (const path of ['/.data/roulette.sqlite', '/server/schema.sql', '/server/table.mjs',
    '/server/local.ts', '/.env', '/.git/config', '/README.md', '/package.json']) {
    assert.equal((await fetch(base + path)).status, 404, path);
  }
});

test('a saved spin survives a server restart without cookies or a second debit', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'roulette-'));
  t.after(() => rmSync(dir, { force: true, recursive: true }));
  const file = join(dir, 'test.sqlite');
  const first = await start(t, file);
  const browserKey = crypto.randomUUID();
  const resume = { action: 'resume', browserKey };
  const initial = await (await first.post(resume)).json();
  assert.equal(initial.scope, 'browser');
  const spin = {
    action: 'spin', browserKey, revision: initial.revision, spinId: crypto.randomUUID(),
    entries: [['red', 5], ['n32', 1], ['even', 10]]
  };
  const saved = await (await first.post(spin)).json();
  const [round] = saved.table.history;
  assert.equal(round.spinId, spin.spinId);
  assert.equal(saved.table.bank, initial.table.bank + settle(spin.entries, round.number).net);
  await first.stop();

  const second = await start(t, file);
  const conflict = await second.post(spin);
  assert.equal(conflict.status, 409);
  assert.deepEqual((await conflict.json()).table, saved.table);
  const restored = await (await second.post(resume)).json();
  assert.deepEqual(restored, saved);
  assert.equal(restored.table.count, 1);
  const guest = await (await second.post({ action: 'resume', browserKey: crypto.randomUUID() })).json();
  assert.equal(guest.table.count, 0);
});

test('a dropped HTTP reply triggers a receipt lookup with the actual browser client', async t => {
  const { base } = await start(t);
  const nativeFetch = globalThis.fetch;
  const actions = [];
  t.mock.method(globalThis, 'fetch', async (path, options) => {
    assert.equal(path, '/api/roulette');
    const { action } = JSON.parse(options.body);
    actions.push(action);
    const response = await nativeFetch(base + path, options);
    if (action === 'spin') {
      assert.equal(response.status, 200);
      await response.body.cancel();
      throw new Error('Connection interrupted after commit');
    }
    return response;
  });
  const identity = { browserKey: guestBrowser(), mode: 'climb' };
  const initial = await requestTable({ action: 'resume', ...identity });
  const post = (action, entries, spinId) => requestTable({
    ...identity, action, entries, spinId, revision: action === 'spin' ? initial.revision : undefined
  });
  const { current, status } = await sendSpin(post, [['black', 5]]);
  assert.equal(status, 'settled');
  assert.equal(current.table.count, 1);
  assert.equal(current.table.history[0].stake, 5);
  assert.deepEqual(actions, ['resume', 'spin', 'resume']);
});

test('the HTTP boundary rejects cross-origin, oversized and malformed moves', async t => {
  const { base, post } = await start(t);
  assert.equal((await fetch(base + '/api/roulette')).status, 405);
  const body = { action: 'resume' };
  assert.equal((await post(body, { Origin: 'https://example.invalid' })).status, 403);
  assert.equal((await post(body, { 'Sec-Fetch-Site': 'cross-site' })).status, 403);
  assert.equal((await post(body, { 'Content-Type': 'text/plain' })).status, 415);
  assert.equal((await post({ action: 'x'.repeat(6100) })).status, 413);
  assert.equal((await post({ action: 'spin', number: 7 })).status, 400);
  assert.equal((await post({ action: 'resume', viewerId: 'not-an-account' })).status, 400);
});
