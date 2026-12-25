import { modes, validate, opening, applyRound } from './rules.mjs';

// Reject the small unbalanced tail of the random byte range.
export function draw(fill = b => crypto.getRandomValues(b)) {
  const byte = new Uint8Array(1);
  do {
    fill(byte);
  } while (byte[0] >= 222);
  return byte[0] % 37;
}
const responses = {
  'Cache-Control': 'private, no-store',
  'X-Content-Type-Options': 'nosniff',
  'Cross-Origin-Resource-Policy': 'same-origin'
};

function fail(error, status) {
  return Response.json({
    error
  }, {
    status,
    headers: responses
  });
}
// This server only listens on loopback. Bound repeated requests to the same local instance.
let windowStart = 0,
  requests = 0;

function throttle() {
  const now = Date.now();
  if (now - windowStart > 10000) {
    windowStart = now;
    requests = 0;
  }
  return ++requests > 80;
}
const get = (db, id) => db.prepare('SELECT revision,save FROM roulette_tables WHERE guest=?').bind(id).first();
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const validId = value => typeof value === 'string' && uuid.test(value);

export async function handleTable(request, db, viewerId = null) {
  if (request.method !== 'POST') return fail('post', 405);
  const source = request.headers.get('sec-fetch-site');
  if (source && source !== 'same-origin' && source !== 'none') return fail('origin', 403);
  if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') return fail('json', 415);
  if (Number(request.headers.get('content-length')) > 6000) return fail('body', 400);
  if (throttle()) return fail('wait', 429);
  let input;
  try {
    const raw = await request.text();
    if (raw.length > 6000) return fail('body', 400);
    input = JSON.parse(raw);
  } catch {
    return fail('body', 400);
  }
  if (!input || typeof input !== 'object' || Array.isArray(input)) return fail('body', 400);
  const {
    action,
    mode,
    revision,
    entries,
    browserKey,
    spinId
  } = input;
  if (browserKey !== undefined && !validId(browserKey)) return fail('browser', 400);
  if (spinId !== undefined && (action !== 'spin' || !validId(spinId))) return fail('spin', 400);
  if (typeof mode !== 'string' || !Object.hasOwn(modes, mode)) return fail('mode', 400);
  if (!['resume', 'spin', 'reset', 'refill'].includes(action)) return fail('action', 400);
  const fields = Object.keys(input).filter(k => k !== 'browserKey' && k !== 'spinId');
  if (fields.length !== (action === 'spin' ? 4 : action === 'resume' ? 2 : 3)) return fail('fields', 400);
  if (action !== 'resume' && (typeof revision !== 'string' || revision.length !== 36)) return fail('revision', 400);
  const token = /(?:^|;\s*)cl_roulette=([a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12})(?:;|$)/.exec(request.headers.get('cookie') || '')?.[1];
  // The optional viewer is supplied only by a trusted caller in test fixtures.
  // The local HTTP server always leaves it empty.
  // A guest browser can keep playing even when custom cookies are unavailable.
  // The legacy cookie is accepted for older clients and existing guest saves.
  const id = viewerId ? 'viewer/' + viewerId : token ?? (browserKey ? 'browser/' + browserKey : crypto.randomUUID());
  const scope = viewerId ? 'account' : token || !browserKey ? 'cookie' : 'browser';
  function respond(row, status = 200) {
    const {
      tables,
      stats
    } = JSON.parse(row.save);
    const res = Response.json({
      mode,
      scope,
      revision: row.revision,
      table: tables[mode] || opening(mode),
      stats
    }, {
      status,
      headers: responses
    });
    if (scope === 'cookie' && !token && status === 200) res.headers.set('Set-Cookie', 'cl_roulette=' + id + '; Path=/api/roulette; Max-Age=2592000; HttpOnly; SameSite=Strict' + (new URL(request.url).protocol === 'https:' ? '; Secure' : ''));
    return res;
  }
  try {
    let row = await get(db, id);
    if (action === 'resume') {
      if (!row) {
        row = {
          revision: crypto.randomUUID(),
          save: JSON.stringify({
            tables: {},
            stats: {
              rounds: 0,
              wins: 0,
              exact: 0,
              peak: 0,
              completed: {}
            }
          })
        };
        const {
          meta
        } = await db.prepare('INSERT INTO roulette_tables (guest,revision,save) VALUES (?,?,?) ON CONFLICT(guest) DO NOTHING').bind(id, row.revision, row.save).run();
        if (meta.changes !== 1) row = await get(db, id);
      }
      return respond(row);
    }
    if (!row) return fail('resume', 409);
    if (row.revision !== revision) return respond(row, 409);
    const data = JSON.parse(row.save);
    const table = data.tables[mode] ??= opening(mode);
    if (action === 'spin') {
      if (table.done || !validate(entries, table.bank)) return fail('wager', 422);
      applyRound(table, mode, entries, draw(), data.stats, Date.now());
      if (spinId) table.history[0].spinId = spinId;
    } else if (action === 'refill') {
      if (table.bank || modes[mode].limit) return fail('refill', 422);
      table.bank = modes[mode].initial;
    } else data.tables[mode] = opening(mode);
    const next = {
      revision: crypto.randomUUID(),
      save: JSON.stringify(data)
    };
    // Never show an outcome unless this exact revision was saved.
    const {
      meta
    } = await db.prepare('UPDATE roulette_tables SET revision=?,save=? WHERE guest=? AND revision=?').bind(next.revision, next.save, id, revision).run();
    if (meta.changes !== 1) return respond(await get(db, id), 409);
    return respond(next);
  } catch {
    return fail('offline', 503);
  }
}
