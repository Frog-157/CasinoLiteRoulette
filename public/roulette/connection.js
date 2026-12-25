// Only used for anonymous play. The server ignores this key for signed-in visitors.
let fallback;

export function guestBrowser() {
  if (fallback) return fallback;
  const name = 'roulette.browser.v2';
  try {
    const existing = localStorage.getItem(name);
    if (existing && /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(existing)) return fallback = existing;
  } catch {}
  fallback = crypto.randomUUID();
  try {
    localStorage.setItem(name, fallback);
  } catch {}
  return fallback;
}

export async function requestTable(body) {
  const r = await fetch('/api/roulette', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(body),
    credentials: 'same-origin',
    cache: 'no-store',
    signal: AbortSignal.timeout(12000)
  });
  const data = await r.json();
  if (!data?.table || !data.revision || !r.ok && r.status !== 409) throw Error(data?.error || 'network');
  return {
    ...data,
    conflict: r.status === 409
  };
}

// Only one POST can ever submit this ticket. On an uncertain response, read
// the saved result and animate it only when it belongs to this tab's spin.
export async function sendSpin(post, entries) {
  const id = crypto.randomUUID();
  try {
    const current = await post('spin', entries, id);
    return {
      current,
      status: current.conflict ? 'changed' : 'settled'
    };
  } catch (error) {
    if (error.message === 'wait' || error.message === 'wager') return {
      status: error.message
    };
    const current = await post('resume');
    if (current.table.history[0]?.spinId === id) return {
      current,
      status: 'settled'
    };
    return {
      current,
      status: error.message === 'resume' ? 'session' : 'unconfirmed'
    };
  }
}
