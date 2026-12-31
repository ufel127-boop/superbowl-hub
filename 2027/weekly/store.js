'use strict';
// One sheet in, one sheet out. Practice mode keeps it in this browser; live mode uses the shared database.
const STORE_KEY = 'lgtm-2027-rollout-preview';
const BLANK = () => ({ away: '', home: '', when: '', phone: '', open: !LIVE.sharedBoard, axes: null, squares: {}, scores: [] });
let token = '', tokenEnds = 0, memory = null;

const Practice = {
  all() { if (!memory) { try { memory = JSON.parse(localStorage.getItem(STORE_KEY)) || {}; } catch { memory = {}; } } return memory; },
  season: async () => ({ ...POOL.season, ...(Practice.all()._season || {}) }),
  async setSeason(next) { Practice.all()._season = next; try { localStorage.setItem(STORE_KEY, JSON.stringify(memory)); } catch { /* keeps working without saving */ } return next; },
  read: async key => ({ ...BLANK(), ...structuredClone(Practice.all()[key] || {}) }),
  async change(key, fn) { const s = await Practice.read(key); fn(s); Practice.all()[key] = s; try { localStorage.setItem(STORE_KEY, JSON.stringify(memory)); } catch { /* keeps working without saving */ } return s; },
  async lock(key, ids, who) {
    return Practice.change(key, s => { const lost = ids.filter(n => s.squares[n]); if (!s.open || lost.length) throw Error(s.open ? 'Just taken: ' + lost.join(', ') + '. Check your picks.' : 'Sign-ups are closed.'); for (const n of ids) s.squares[n] = { ...who, paid: false }; });
  }
};

// Database shape: sheets/<id>/public (names and board, anyone can read) and sheets/<id>/private (contacts, commissioner only).
// season holds soon, live or done for each section; the database rules check it on every sign-up.
const Shared = {
  async season() { return { ...POOL.season, ...(await (await Shared.call(Shared.at('/season'))).json() || {}) }; },
  async setSeason(next) { await Shared.call(Shared.at('/season'), { method: 'PUT', body: JSON.stringify(next) }); return next; },
  at: path => LIVE.databaseURL.replace(/\/+$/, '') + path + '.json' + (token ? '?auth=' + encodeURIComponent(token) : ''),
  url: (key, part = '') => Shared.at('/sheets/' + key + part),
  async call(url, opt = {}) {
    const r = await fetch(url, { cache: 'no-store', ...opt });
    if (r.status === 412) throw Error('The board changed while you were saving. Try again.');
    if (r.status === 401 || r.status === 403) throw Error(opt.method === 'PATCH' ? 'A square was just taken, or sign-ups are closed. Check the board.' : 'You do not have access. Sign in again.');
    if (!r.ok) throw Error('Could not reach the board. Check your connection.');
    return r;
  },
  join(pub, priv) {
    const s = { ...BLANK(), ...(pub || {}), squares: {}, scores: [] };
    for (const [k, q] of Object.entries(pub?.squares || {})) s.squares[k.slice(1)] = { phone: '', email: '', method: '', ...q, ...(priv?.[k] || {}) };
    for (const [k, v] of Object.entries(pub?.scores || {})) s.scores[k.slice(1)] = v;
    return s;
  },
  split(s) {
    const { squares, scores, ...pub } = s, priv = {}; pub.squares = {}; pub.scores = {};
    for (const [n, q] of Object.entries(squares)) { pub.squares['s' + n] = { name: q.name, paid: !!q.paid }; if (q.phone || q.email || q.method) priv['s' + n] = { phone: q.phone, email: q.email, method: q.method }; }
    scores.forEach((v, i) => { if (v) pub.scores['q' + i] = v; });
    return { public: pub, private: priv };
  },
  async read(key) {
    if (!token) return Shared.join(await (await Shared.call(Shared.url(key, '/public'))).json());
    const d = await (await Shared.call(Shared.url(key))).json(); return Shared.join(d?.public, d?.private);
  },
  async change(key, fn) { // commissioner only; refuses to overwrite anything newer
    const r = await Shared.call(Shared.url(key), { headers: { 'X-Firebase-ETag': 'true' } }), d = await r.json();
    const s = Shared.join(d?.public, d?.private); fn(s);
    await Shared.call(Shared.url(key), { method: 'PUT', headers: { 'if-match': r.headers.get('etag') }, body: JSON.stringify(Shared.split(s)) });
    return s;
  },
  async lock(key, ids, { name, phone, email, method }) { // all squares lock together or none do
    const body = {};
    for (const n of ids) { body['public/squares/s' + n] = { name, paid: false }; body['private/s' + n] = { phone, email, method }; }
    await Shared.call(Shared.url(key), { method: 'PATCH', body: JSON.stringify(body) });
    return Shared.read(key);
  }
};
const Store = LIVE.sharedBoard ? Shared : Practice;

async function signIn(email, password) {
  const r = await fetch(LIVE.signInURL + '/v1/accounts:signInWithPassword?key=' + encodeURIComponent(LIVE.apiKey), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password, returnSecureToken: true }) });
  const d = await r.json(); if (!r.ok || !d.idToken) throw Error('Sign-in failed. Check the email and password.');
  token = d.idToken; tokenEnds = Date.now() + (Number(d.expiresIn || 3600) - 60) * 1000;
}
function signOut() { token = ''; tokenEnds = 0; }
function tellNotion(entry) {
  if (!LIVE.notion || !LIVE.signupWebhook) return;
  fetch(LIVE.signupWebhook, { method: 'POST', mode: 'no-cors', body: new URLSearchParams(entry) }).catch(() => {});
}
