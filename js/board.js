// Accounts and the all-time leaderboard. There is no server: an account is a key pair made in this browser, its totals are signed with it,
// and every open copy of the game keeps the whole list and passes on whatever another copy is missing. A total can only be changed by its owner.
window.G = window.G || {};
{
const KEY = 'woodyville-account', LIST = 'woodyville-board', MAX = 500, TOP = 999999, R = window.ROOM_CONF;
const URL_ = R ? R.board : 'wss://itty.ws/c/woodyville-board-sparkeeeeey-v1', C = window.crypto && crypto.subtle, ALG = { name: 'ECDSA', namedCurve: 'P-256' }, SIG = { name: 'ECDSA', hash: 'SHA-256' };
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), raw = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch { return d; } }, keep = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const int = v => Number.isInteger(v) && v >= 0 && v <= TOP, body = r => new TextEncoder().encode(JSON.stringify(['wv1', r.i, r.n, r.k, r.p, r.d, r.b, r.t, ...(r.c ? [r.c] : []), ...(r.o ? [r.o] : [])]));
const DAY = 864e5, EVERY = 7 * DAY, HOLD = 30 * DAY; // a new name once every 7 days, and the old one stays reserved for 30
const past = (o, t) => Array.isArray(o) && o.length > 0 && o.length <= 5 && o.every((v, x) => Array.isArray(v) && v.length === 3 && typeof v[0] === 'string' && v[0].length <= 14 && Number.isInteger(v[1]) && v[1] > 0 && Number.isInteger(v[2]) && v[1] <= v[2] && v[2] <= t && v[2] > t - HOLD && (!x || v[2] - o[x - 1][2] >= EVERY - 36e5));
const ok = r => r && typeof r === 'object' && typeof r.i === 'string' && /^[\w-]{86}$/.test(r.i) && typeof r.n === 'string' && r.n.length <= 14 && int(r.k) && int(r.p) && int(r.d) && int(r.b) && r.p <= r.k && r.b <= r.k && Number.isInteger(r.t) && r.t < Date.now() + 864e5 && (r.c === undefined || Number.isInteger(r.c) && r.c > 0 && r.c <= r.t) && (r.o === undefined || !!r.c && past(r.o, r.t)) && typeof r.s === 'string' && /^[\w-]{86}$/.test(r.s);
const pick = r => ({ i: r.i, n: r.n, k: r.k, p: r.p, d: r.d, b: r.b, t: r.t, s: r.s, ...(r.c ? { c: r.c } : {}), ...(r.o ? { o: r.o } : {}) });
const pub = i => ({ kty: 'EC', crv: 'P-256', x: i.slice(0, 43), y: i.slice(43) });
// me: i = public key, n = name, k = kills with bots, p = kills on real players (what the board ranks and shows), d = deaths, b = best streak, t = when it last changed, c = when this name was taken: the earliest owner keeps it,
// o = names given up in the last 30 days, as [name, taken, given up]
const list = new Map(), me = { i: '', n: 'Player', k: 0, p: 0, d: 0, b: 0, t: 0, s: '' }; let priv = null, jwk = null, subs = [], ready;
const tell = () => subs.forEach(f => f());
for (const r of load(LIST, [])) if (ok(r)) list.set(r.i, r);
const store = () => { const a = [...list.values()].sort((x, y) => y.p - x.p || y.k - x.k); for (const r of a.splice(MAX)) if (r.i !== me.i) list.delete(r.i); keep(LIST, a); };
const save = () => keep(KEY, { jwk, r: pick(me) });
async function use(j) { priv = await crypto.subtle.importKey('jwk', { ...j, key_ops: ['sign'], ext: true }, ALG, true, ['sign']); jwk = { kty: 'EC', crv: 'P-256', d: j.d, x: j.x, y: j.y }; me.i = j.x + j.y; }
async function begin() {
  const a = load(KEY, null); if (a && a.r) for (const k of ['k', 'p', 'd', 'b']) if (int(a.r[k])) me[k] = a.r[k];
  if (a && a.r && typeof a.r.n === 'string') me.n = a.r.n.slice(0, 14); if (a && a.r && a.r.c > 0) { me.c = a.r.c; if (past(a.r.o, Math.max(Date.now(), me.c))) me.o = a.r.o; }
  if (C) try { if (a && a.jwk) await use(a.jwk); else { const k = await crypto.subtle.generateKey(ALG, true, ['sign', 'verify']); await use(await crypto.subtle.exportKey('jwk', k.privateKey)); } } catch { priv = null; }
  grow(list.get(me.i)); await sign(); tell(); open();
}
const SUMS = ['k', 'p', 'd', 'b'];
function grow(r) { // same account on another computer: totals never go down, and the newest name counts
  let c = false; if (!r) return c; for (const k of SUMS) if (r[k] > me[k]) { me[k] = r[k]; c = true; }
  if (r.c && r.c > (me.c || 0)) { me.n = r.n; me.c = r.c; if (r.o) me.o = r.o; else delete me.o; c = true; } if (c) me.t = Math.max(me.t, r.t); return c;
}
const stale = (r, o) => !!o.c && (r.c || 0) < o.c || SUMS.some(k => r[k] < o[k]); // from an old backup, or a computer that has not heard the latest
// Names: capitals, spaces and dots make no difference, and neither do letters that look alike. Every name is read twice, by its small letters and by its capitals
const plain = n => String(n).normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const table = s => new Map(s.split(' ').flatMap(g => [...g.slice(1)].map(c => [c, g[0]])));
const BOTH = 'l1i|ıіιӏɩł o0оοøօ aаαɑ eеεєҽ cсϲ pрρ sѕ jјϳ kкκ dԁđɗ gɡց qԛ wԝω xхχ tтτ mмμ uυս yуүγ zᴢζ', SMALL = table(BOTH + ' vνѵ nпηո hһհ rг bьЬ'), BIG = table(BOTH + ' nν hнη bвβ yυ');
const seen = new Map(), read = (s, t) => { let v = ''; for (const c of s) v += t.get(c) || c; return v; };
const looks = n => { let v = seen.get(n); if (!v) { if (seen.size > 3000) seen.clear(); const s = plain(n); seen.set(n, v = [read(s, SMALL), read(s, BIG)]); } return v; };
const like = (a, b) => { const x = looks(a), y = looks(b); return x[0] === y[0] || x[1] === y[1]; };
const claims = r => [[r.n, r.c || r.t || 9e15, Infinity], ...(r.o || []).map(([n, c, l]) => [n, c, l + HOLD])].filter(v => v[2] > Date.now());
const first = (r, n) => claims(r).reduce((h, v) => like(v[0], n) && (!h || v[1] < h[1]) ? v : h, null);
// who else has this name, or had it until a moment ago: { n, until, exact }, or null when it is free or I had it first
function clash(n) {
  let h = null; for (const r of list.values()) if (r.i !== me.i) { const v = first(r, n); if (v && (!h || v[1] < h[1])) h = v; }
  const m = h && me.c ? first(me, n) : null; return !h || m && m[1] <= h[1] ? null : { n: h[0], until: h[2], exact: plain(h[0]) === plain(n) };
}
// how long until this name can be mine, in milliseconds. free: the name I have now is not allowed, so changing it does not have to wait
const wait = (n, free) => !me.c || !me.o || free || like(n, me.n) || clash(me.n) ? 0 : Math.max(0, me.o[me.o.length - 1][2] + EVERY - Date.now());
// A short tag made from the account, always the same whatever the name is. Slow on purpose, so nobody can quickly make an account with somebody else's tag
const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', tags = new Map(); let tagQ = Promise.resolve(), tagT = 0;
function tag(i) {
  if (!i || !C) return ''; if (tags.has(i)) return tags.get(i); if (tags.size > 2000) tags.clear(); tags.set(i, '');
  tagQ = tagQ.then(async () => { const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(i), 'PBKDF2', false, ['deriveBits']), b = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode('woodyville-tag'), iterations: 10000 }, k, 64));
    let n = 0n, c = '#'; for (const x of b) n = n * 256n + BigInt(x); for (let j = 0; j < 6; j++) { c += ABC[Number(n % 31n)]; n /= 31n; } tags.set(i, c); if (!tagT) tagT = setTimeout(() => { tagT = 0; tell(); }, 150); }).catch(() => {});
  return '';
}
let signT = 0;
async function sign() { save(); if (!priv || !me.k && !me.c) return; const t = Math.max(Date.now(), me.t + 1, me.c || 0); if (me.o) { me.o = me.o.filter(v => v[2] > t - HOLD); if (!me.o.length) delete me.o; } const r = { ...pick(me), t }; r.s = b64(await crypto.subtle.sign(SIG, priv, body(r))); me.t = r.t; me.s = r.s; list.set(me.i, r); store(); save(); tell(); post({ r: [r] }); }
const changed = () => { save(); tell(); if (!signT) signT = setTimeout(() => { signT = 0; sign(); }, 2500); };
async function learn(rs) {
  let c = false; for (const x of rs.slice(0, 12)) { if (!ok(x)) continue; const r = pick(x), o = list.get(r.i); if (o && o.t >= r.t && r.i !== me.i || (!o && list.size >= MAX && r.p <= Math.min(...[...list.values()].map(v => v.p)))) continue;
    try { if (!await crypto.subtle.verify(SIG, await crypto.subtle.importKey('jwk', pub(r.i), ALG, true, ['verify']), raw(r.s), body(r))) continue; } catch { continue; }
    if (r.i === me.i) { if (grow(r)) changed(); continue; } if (o && stale(r, o)) { owe.set(o.i, o); if (!oweT) oweT = setTimeout(pay, 200 + Math.random() * 1200); continue; } list.set(r.i, r); c = true; }
  if (c) { store(); tell(); }
}

/* ---------- passing the list around: say what I have, get what I am missing ---------- */
let side = () => {}, sideUp = () => {}, ws = null, back = 1500, askT = 0, owe = new Map(), oweT = 0;
const post = m => { if (ws && ws.readyState === 1 && ws.bufferedAmount < 40000) try { ws.send(JSON.stringify({ b: 1, ...m })); } catch {} };
const ask = () => { askT = Date.now(); post({ q: [...list.values()].sort((a, b) => b.p - a.p || b.k - a.k).slice(0, 200).map(r => [r.i.slice(0, 12), r.t]) }); };
function pay() { oweT = 0; const a = [...owe.values()].slice(0, 8); for (const r of a) owe.delete(r.i); if (a.length) post({ r: a }); if (owe.size) oweT = setTimeout(pay, 700); }
function open() {
  if (!URL_ || !C || ws) return; let s; try { s = new WebSocket(URL_ + '?announce=true'); } catch { return; } ws = s;
  s.onopen = () => { back = 1500; ask(); sideUp(); };
  s.onmessage = e => { let m; try { m = JSON.parse(e.data).message; } catch { return; } if (!m || m.b !== 1) return;
    if (m.m && typeof m.m === 'object') side(m.m);
    if (Array.isArray(m.r)) { for (const r of m.r) if (r && owe.has(r.i) && r.t >= owe.get(r.i).t) owe.delete(r.i); learn(m.r); } // somebody else already sent it
    if (Array.isArray(m.q)) { const has = new Map(m.q.filter(Array.isArray).slice(0, 200)); let less = false; for (const r of list.values()) { const t = has.get(r.i.slice(0, 12)); if (t === undefined ? has.size < 200 : t < r.t) owe.set(r.i, r); } for (const [i, t] of has) { const r = [...list.values()].find(v => v.i.slice(0, 12) === i); if (!r || r.t < t) less = true; }
      if (owe.size && !oweT) oweT = setTimeout(pay, 200 + Math.random() * 1200); if (less && Date.now() - askT > 15000) setTimeout(ask, Math.random() * 1500); } };
  s.onclose = s.onerror = () => { if (ws !== s) return; ws = null; setTimeout(open, back + Math.random() * 1000); back = Math.min(60000, back * 2); };
}
function dig(text) { // the account code inside a text, a backup file for example
  const m = String(text).slice(0, 200000).match(/WV1\.[\w.%\-]{100,}/), a = m ? m[0].split('.') : [], v = a.slice(4, 8).map(Number); if (a.length < 9 || !v.every(int) || v[1] > v[0] || v[3] > v[0] || !/^[\w-]{86}$/.test(a[2] + a[3])) return null;
  try { a[8] = decodeURIComponent(a[8]).slice(0, 14) || 'Player'; } catch { return null; } return a;
}
G.Board = {
  // for Custom Games (js/custom.js): sign something with this account, and check what another account signed
  async sign(v) { return priv ? b64(await crypto.subtle.sign(SIG, priv, new TextEncoder().encode(JSON.stringify(['wg1', ...v])))) : ''; },
  async check(i, v, s) { try { return /^[\w-]{86}$/.test(i) && /^[\w-]{86}$/.test(s) && await crypto.subtle.verify(SIG, await crypto.subtle.importKey('jwk', pub(i), ALG, true, ['verify']), raw(s), new TextEncoder().encode(JSON.stringify(['wg1', ...v]))); } catch { return false; } },
  me, on: f => subs.push(f), top: () => [...list.values()].filter(r => r.p > 0 && r.i !== me.i).concat(me.p ? [me] : []).sort((a, b) => b.p - a.p || a.d - b.d),
  kill(person, run) { me.k = Math.min(TOP, me.k + 1); if (person) me.p++; me.b = Math.max(me.b, Math.min(me.k, run | 0)); changed(); }, death() { me.d = Math.min(TOP, me.d + 1); changed(); },
  // the two at the top, see js/mods.js, which also uses this channel for its own messages. rank 3: godofthisworld, nobody can do anything to them. rank 2: the owner, the same powers, but not over rank 3
  rank: i => !i ? 0 : i === G.Board.god ? 3 : i === G.Board.owner ? 2 : 0, owner: R ? R.owner2 || '' : 'SqjrktTpoQkZm9Sc4g9bNeezv_pZZFfIltbXWF4O_xcTBGD8zgpkWfwzzrgNL5jWshny0f06h3nxMtNqVNF1_Q',
  god: R && R.owner || 'pPQsFDqBgjUKX98q-IZb7B2H5hvcCB4bwqfl9bIBFVgG9PVDODWGgUCySNE5pthN3QPsQ7lGtQmqDKMOeTYa3Q', post, side(f, up) { side = f; sideUp = up; if (ws && ws.readyState === 1) up(); },
  nameOf: i => i === me.i ? me.n : (list.get(i) || {}).n || 'Player', same: (a, b) => plain(a) === plain(b),
  async find(v) { const t = '#' + v.replace('#', '').toUpperCase(), l = [...list.values()].filter(r => r.i !== me.i).concat(me.i ? [{ ...me }] : []); for (const r of l) tag(r.i); await tagQ; return l.filter(r => tag(r.i) === t || plain(r.n) && plain(r.n) === plain(v)).map(r => ({ i: r.i, n: r.n })); }, // everyone with this name or tag
  tag, like, clash, wait,
  name(n, free) { // take this name. False when it is too soon for another one
    n = String(n || '').slice(0, 14); if (!n || me.c && n === me.n) return !!n; if (wait(n, free)) return false; const t = Math.max(Date.now(), me.t + 1);
    if (!me.c) me.c = t; else if (!like(n, me.n)) { if (!free && !clash(me.n)) me.o = [...(me.o || []).filter(v => v[2] > t - HOLD), [me.n, me.c, t]]; me.c = t; } // a name that was never really mine is not reserved
    me.n = n; changed(); return true;
  },
  code: () => jwk ? ['WV1', jwk.d, jwk.x, jwk.y, me.k, me.p, me.d, me.b, encodeURIComponent(me.n).replace(/\./g, '%2E'), G.Skins ? b64(new TextEncoder().encode(JSON.stringify(G.Skins.bundle()))) : '', b64(new TextEncoder().encode(JSON.stringify([me.c || 0, me.o || []])))].join('.') : '',
  peek(text) { const a = dig(text); return a ? { i: a[2] + a[3], n: a[8] } : null; }, // whose code is this?
  async load(text) { const a = dig(text), v = a && a.slice(4, 8).map(Number); if (!a) return false; const old = jwk;
    try { await use({ kty: 'EC', crv: 'P-256', d: a[1], x: a[2], y: a[3] }); } catch { if (old) await use(old); return false; }
    [me.k, me.p, me.d, me.b] = v; me.t = 0; me.s = ''; me.n = a[8]; delete me.c; delete me.o; if (a[10]) try { const [c, o] = JSON.parse(new TextDecoder().decode(raw(a[10]))), l = (Array.isArray(o) ? o : []).filter(x => x && x[2] > Date.now() - HOLD); if (Number.isInteger(c) && c > 0 && c <= Date.now()) { me.c = c; if (past(l, Date.now())) me.o = l; } } catch {} if (a[9] && G.Skins) try { G.Skins.restore(JSON.parse(new TextDecoder().decode(raw(a[9])))); } catch {} grow(list.get(me.i)); await sign(); tell(); ask(); return true; },
};
ready = begin(); G.Board.ready = ready;
}
