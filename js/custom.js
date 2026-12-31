// Custom Games: private, invite-only matches. Each one lives on a channel named after its code and nowhere else, so it is gone when the last
// person leaves. There is no server, so every rule is a signed record that every browser in the game checks for itself:
//   g  the game: creator, map, mode and the list of map admins. Signed by the creator. The code is worked out from the creator's account, so nobody can pose as them
//   s  the settings, signed by the creator or an admin. The newest one counts
//   x  a kick, signed by whoever did it. Kicked accounts are ignored by everyone else
//   e  the end of the map, signed by the creator
//   q  a mute, only signed by the top two of Woodyville (Board.rank), who can also kick anybody of a lower rank, and only be kicked by a higher one
// Everyone also signs their own connection, so an account cannot be borrowed. js/main.js only asks simple questions: is this gun allowed, what is the cap?
window.G = window.G || {};
{
const $ = id => document.getElementById(id), Net = G.Net, Board = G.Board, wait = ms => new Promise(f => setTimeout(f, ms)), bytes = s => new TextEncoder().encode(s);
const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', CODE = new RegExp(`^[${ABC}]{6}$`), ACC = /^[\w-]{86}$/; // no 0, O, 1, I or L: they look alike
const GUNS = ['ak', 'sniper', 'shotgun', 'pistol', 'knife', 'nade'], MODES = ['ffa', 'koth', 'teams'], BOTS = ['off', 'easy', 'normal', 'hard'], MOST = 12;
// w guns that are on, p player cap, o bots, q manual team changing, r automatic reshuffling, u unbalanced teams, l locked, t when
const BASE = { t: 0, w: GUNS.map(() => 1), p: 10, o: 'off', q: 1, r: 1, u: 0, l: 0 }, SETS = ['w', 'p', 'o', 'q', 'r', 'u', 'l'];
const WHY = {
  format: 'That is not a code. A code has 6 letters and numbers, like K7Q2XP.', none: 'No open game with that code. Check it, or ask for a new one.', full: 'That game is full.', locked: 'That game is locked. Nobody new can join right now.',
  kicked: "You were kicked from this map. You can't rejoin it.", ended: 'The creator ended this map.', failed: 'Could not connect. Try again, or try another network.', browser: 'This browser cannot open Custom Games. Try Chrome or Edge.',
};
const DONE = 'woodyville-ended', ended = (() => { try { const l = JSON.parse(localStorage.getItem(DONE)); return Array.isArray(l) ? l : []; } catch { return []; } })();
let game = null, over = null, overT = 0, chain = Promise.resolve(), queue = 0, hook = {};

/* ---------- signed records ---------- */
async function codeOf(owner, salt) { // slow on purpose: finding another account that leads to the same code would take years
  const k = await crypto.subtle.importKey('raw', bytes(owner), 'PBKDF2', false, ['deriveBits']), b = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: bytes('woodyville-game ' + salt), iterations: 100000 }, k, 64));
  let n = 0n, c = ''; for (const x of b) n = n * 256n + BigInt(x); for (let i = 0; i < 6; i++) { c += ABC[Number(n % 31n)]; n /= 31n; } return c;
}
const body = r => r.k === 'g' ? ['g', r.c, r.o, r.n, r.m, r.d, r.a, r.v] : r.k === 's' ? ['s', r.c, r.b, r.t, ...SETS.map(k => r[k])] : r.k === 'x' ? ['x', r.c, r.b, r.w] : r.k === 'q' ? ['q', r.c, r.b, r.w, r.t, r.u] : ['e', r.c, r.b];
const signed = async r => ({ ...r, z: await Board.sign(body(r)) }), bit = v => v === 0 || v === 1, acc = v => typeof v === 'string' && ACC.test(v);
const shape = r => acc(r.z) && (r.k === 'g' ? acc(r.o) && typeof r.n === 'string' && r.n.length <= 20 && Object.hasOwn(G.MAPS, r.m) && MODES.includes(r.d) && Array.isArray(r.a) && r.a.length <= 64 && r.a.every(acc) && Number.isSafeInteger(r.v) && r.v > 0
  : r.k === 's' ? acc(r.b) && Number.isSafeInteger(r.t) && r.t > 0 && Array.isArray(r.w) && r.w.length === GUNS.length && r.w.every(bit) && r.w.slice(0, 5).includes(1) && Number.isInteger(r.p) && r.p >= 1 && r.p <= MOST && BOTS.includes(r.o) && [r.q, r.r, r.u, r.l].every(bit)
  : r.k === 'x' ? acc(r.b) && acc(r.w) : r.k === 'q' ? acc(r.b) && acc(r.w) && Number.isSafeInteger(r.t) && r.t > 0 && Number.isSafeInteger(r.u) && r.u >= 0 : r.k === 'e' && acc(r.b));
const mine = () => game && game.proof ? game.proof[0] : '', owner = i => !!game && !!game.g && game.g.o === i, boss = i => owner(i) || !!game && !!game.g && game.g.a.includes(i);
const top = i => Board.rank(i) > 1, outranks = (by, who) => top(by) && Board.rank(by) > Board.rank(who), may = (by, who) => top(who) || top(by) ? outranks(by, who) : owner(by) ? !owner(who) : boss(by) && !boss(who); // who can kick whom
const banned = i => [...game.kicks.values()].some(r => r.w === i && (outranks(r.b, i) || !top(i) && !owner(i)));
const all = () => [game.g, ...(game.s.k ? [game.s] : []), ...game.kicks.values(), ...game.mutes.values(), ...(game.end ? [game.end] : [])].filter(Boolean);
async function take(r) { // one record from anybody, me included. True when it is real, allowed and new
  const q = game; if (!q || !r || typeof r !== 'object' || r.c !== q.code || !shape(r)) return false; let old;
  if (r.k === 'g') { old = q.g; if (old ? r.o !== old.o || r.n !== old.n || r.m !== old.m || r.d !== old.d || r.v < old.v || r.v === old.v && r.z <= old.z : ++q.tests > 20 || await codeOf(r.o, r.n) !== q.code) return false; }
  else if (!q.g) return false;
  else if (r.k === 's') { old = q.sets.get(r.b); if (!boss(r.b) || old && old.t >= r.t || r.t > (owner(r.b) ? 9e15 : 1e15)) return false; } // the creator can always go higher than an admin
  else if (r.k === 'x') { if (!may(r.b, r.w) || q.kicks.has(r.b + r.w) || q.kicks.size > 300) return false; }
  else if (r.k === 'q') { old = q.mutes.get(r.w); if (!outranks(r.b, r.w) || old && old.t >= r.t || q.mutes.size > 300) return false; }
  else if (!owner(r.b) || q.end) return false;
  if (!await Board.check(r.k === 'g' ? r.o : r.b, body(r), r.z) || q !== game) return false;
  if (r.k === 'g') { q.g = r; for (const b of q.sets.keys()) if (!boss(b)) q.sets.delete(b); for (const [k, x] of q.kicks) if (!may(x.b, x.w)) q.kicks.delete(k); }
  else if (r.k === 's') q.sets.set(r.b, r); else if (r.k === 'x') q.kicks.set(r.b + r.w, r); else if (r.k === 'q') q.mutes.set(r.w, r); else q.end = r;
  q.s = BASE; for (const s of q.sets.values()) if (s.t > q.s.t || s.t === q.s.t && s.z > q.s.z) q.s = s; return true;
}

/* ---------- talking to the others in the game ---------- */
function tell(rs, ask) { const q = game; if (!q || !q.proof) return; const l = [...rs]; do { Net.post({ w: q.proof, q: ask ? 1 : 0, r: l.splice(0, 8) }); ask = false; } while (l.length); }
Net.listen(m => { // answers go out right here, not from a timer: a hidden tab still gets messages but its timers are slowed down
  if (!game) { if (over && m.q) Net.post({ r: [over] }); return; }
  if (m.q && game.proof && performance.now() - (game.told.get(m.id) || -999) > 300) { game.told.set(m.id, performance.now()); tell(game.g ? all() : []); }
  if (queue > 200) return; const q = game; queue++; chain = chain.then(() => eat(q, m)).catch(() => {}).then(() => { queue--; });
});
async function eat(q, m) {
  if (q !== game) return; let news = false; const n = q.tries.get(m.id) | 0;
  if (!q.who.has(m.id) && Array.isArray(m.w) && acc(m.w[0]) && n < 6) { if (await Board.check(m.w[0], ['id', q.code, m.id], m.w[1])) { q.who.set(m.id, m.w[0]); news = true; } else q.tries.set(m.id, n + 1); }
  for (const r of Array.isArray(m.r) ? m.r.slice(0, 8) : []) if (await take(r)) news = true;
  if (news && q === game) settle();
}
function settle() { // something changed: leave if that is what it says, otherwise show it
  const q = game; if (q.end) { if (!ended.includes(q.code)) { ended.push(q.code); if (ended.length > 50) ended.shift(); try { localStorage.setItem(DONE, JSON.stringify(ended)); } catch {} } tell([q.end]); return finish('ended'); }
  if (q.g && banned(mine())) return finish('kicked'); draw();
}
function finish(why) { const q = game; if (q.why) return; q.why = why; if (q.in) { put(''); hook.out(why); } }
const act = f => chain = chain.then(async () => { const q = game; if (!q || !q.g) return; const ok = []; for (const r of await f(q)) if (await take(r)) ok.push(r); if (q === game && ok.length) { tell(ok); settle(); } }).catch(() => {});
const change = patch => act(async q => boss(mine()) ? [await signed({ k: 's', c: q.code, b: mine(), t: Math.max(Date.now(), q.s.t + 1), ...Object.fromEntries(SETS.map(k => [k, q.s[k]])), ...patch })] : []);
// A new admin list: whatever the old admins did is signed again by the creator first, so it stays when one of them is removed
async function listOf(q, a) { const b = mine(), rs = []; if (q.s.k && q.s.b !== b) rs.push(await signed({ ...q.s, b, t: q.s.t + 1 })); for (const x of q.kicks.values()) if (x.b !== b) rs.push(await signed({ ...x, b })); rs.push(await signed({ ...q.g, a, v: q.g.v + 1 })); return rs; }
const admin = (i, on) => act(async q => owner(mine()) && !owner(i) ? listOf(q, on ? [...new Set([...q.g.a, i])] : q.g.a.filter(v => v !== i)) : []);
const kick = i => act(async q => !may(mine(), i) ? [] : [...(q.g.a.includes(i) ? await listOf(q, q.g.a.filter(v => v !== i)) : []), await signed({ k: 'x', c: q.code, b: mine(), w: i })]);
const mute = (i, ms) => act(async q => outranks(mine(), i) ? [await signed({ k: 'q', c: q.code, b: mine(), w: i, t: Math.max(Date.now(), (q.mutes.get(i) || { t: 0 }).t + 1), u: ms >= 9e15 ? ms : Date.now() + ms })] : []);
const end = () => act(async q => owner(mine()) ? [await signed({ k: 'e', c: q.code, b: mine() })] : []);

/* ---------- opening, joining, leaving ---------- */
Net.trust = p => !game || game.who.has(p.peer) && !banned(game.who.get(p.peer));
const members = () => Net.all().filter(p => p.presence && p.presence.a && (p.sameTab || Net.trust(p))), others = () => members().filter(p => !p.sameTab);
async function open(code) {
  over = null; clearTimeout(overT); const q = game = { code, g: null, s: BASE, sets: new Map(), kicks: new Map(), mutes: new Map(), end: null, who: new Map(), names: new Map(), tries: new Map(), told: new Map(), asked: new Map(), proof: null, tests: 0, why: '', in: false, at: 0, snap: null, cap: 0 };
  const up = await Net.move(code), me = Net.all().find(p => p.sameTab); if (!up || q !== game || !me) return null;
  const z = await Board.sign(['id', code, me.peer]); if (!z || q !== game) return null; q.proof = [Board.me.i, z]; return q;
}
function shut() { // out of the room. After an end the connection stays a moment, so everybody hears about it
  const q = game; if (!q) return; game = null; over = q.end; clearTimeout(overT); const go = () => { over = null; if (!game) Net.home(); }; if (over) overT = setTimeout(go, 4000); else go(); $('mapset').hidden = true;
}
async function create(map, mode) {
  await Board.ready; if (!Board.me.i || !await Board.sign(['test'])) return 'browser';
  const n = Array.from(crypto.getRandomValues(new Uint8Array(12)), b => ABC[b % 31]).join(''), o = Board.me.i, code = await codeOf(o, n), q = await open(code); if (!q) { shut(); return 'failed'; }
  await take(await signed({ k: 'g', c: code, o, n, m: map, d: mode, a: [], v: 1 })); await take(await signed({ k: 's', c: code, b: o, ...BASE, t: Date.now() })); if (q !== game) return 'failed'; settle(); return '';
}
async function enter(code) { // '' is the game this browser just made. Gives back why it did not work, or nothing
  if (code) {
    if (ended.includes(code)) return 'ended'; await Board.ready; if (!Board.me.i) return 'browser'; const q = await open(code); if (!q) { shut(); return 'failed'; }
    const t = performance.now(); let n = 0; while (q === game && !q.why && !(q.g && q.sets.size) && performance.now() - t < 4000) { if (n++ % 6 === 0) tell([], true); await wait(120); }
    if (q === game && !q.why) if (!q.g || !q.sets.size) { shut(); return 'none'; } else { tell([], true); await wait(1000); } // let everyone in there say who they are
  }
  const q = game; if (!q) return 'none'; const why = q.why || (q.s.l && !boss(mine()) ? 'locked' : others().length >= q.s.p ? 'full' : ''); if (why) { if (code) shut(); return why; }
  q.in = true; q.at = performance.now(); q.cap = q.s.p; q.snap = new Set(others().map(p => p.peer)); Net.enter(); put(q.code); draw(); return '';
}
const put = code => { $('jcode').value = code; try { history.replaceState(null, '', location.pathname + location.search + (code ? '#' + code : '')); } catch {} }; // so a refresh or a second visit has the code ready
let beat = 0; setInterval(() => {
  const q = game; if (!q || !q.proof || q.why) return; beat++;
  if (q.in && performance.now() - q.at < 7000) { // two people took the last place at the same moment: the newest one goes. People who were here before I came always count
    const me = Net.all().find(p => p.sameTab), j = me && me.presence.j; if (j && others().filter(p => q.snap.has(p.peer) || p.presence.j < j || p.presence.j === j && p.peer < me.peer).length >= Math.max(q.cap, q.s.p)) return finish('full'); }
  if (beat % 2) { let ask = false; for (const p of Net.all()) if (!p.sameTab && !q.who.has(p.peer)) { const n = q.asked.get(p.peer) | 0; if (n < 12) { q.asked.set(p.peer, n + 1); ask = true; } } if (ask) tell([], true); }
  if (beat % 10 === 0 && q.g) { const l = Net.all().filter(p => p.sameTab || Net.trust(p)).sort((a, b) => a.peer < b.peer ? -1 : 1); tell(owner(mine()) || l[0] && l[0].sameTab ? all() : []); } // now and then everything again, for anyone who missed something
  draw();
}, 500);

/* ---------- windows ---------- */
const link = () => location.origin + location.pathname + '#' + game.code, text = (id, v) => { const e = $(id); if (e.textContent !== v) e.textContent = v; };
document.querySelectorAll('[data-copy]').forEach(b => { b.onclick = async () => { if (!game) return; const v = b.dataset.copy === 'link' ? link() : game.code, s = b.closest('.codes').querySelector('.said'); let ok = false; try { await navigator.clipboard.writeText(v); ok = true; } catch {} s.textContent = ok ? (b.dataset.copy === 'link' ? 'Invite link copied.' : 'Code copied.') : 'Copy it by hand: ' + v; }; });
const said = (id, why) => { const v = WHY[why] || (/ /.test(why) ? why : ''); $(id).textContent = v; $(id).hidden = !v; };
// making one: pick the map and the mode, then get the code
let map = Object.keys(G.MAPS)[0], mode = 'ffa', busy = false;
const card = (id, name, about, pick) => { const b = document.createElement('button'), n = document.createElement('b'), p = document.createElement('span'); b.type = 'button'; b.dataset.id = id; n.textContent = name; p.textContent = about; b.append(n, ...(about ? [p] : [])); b.onclick = () => { pick(id); mark(); }; return b; };
const mark = () => { for (const [box, v] of [['cmaps', map], ['cmodes', mode]]) for (const b of $(box).children) { const on = b.dataset.id === v; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); } };
$('cmaps').append(...Object.entries(G.MAPS).map(([id, m]) => card(id, m.name, '', v => { map = v; })));
$('cmodes').append(...MODES.map(id => { const b = document.querySelector(`#modelist [data-mode=${id}]`); return card(id, b.querySelector('b').textContent, b.querySelector('span').textContent.replace(', bots just give points', ''), v => { mode = v; }); }));
function openNew() { $('cpick').hidden = false; $('cready').hidden = true; $('cclose').textContent = 'Cancel'; said('cnewsaid', ''); said('joinmsg', ''); mark(); $('cnew').hidden = false; $('cmake').focus({ preventScroll: true }); }
function closeNew() { $('cnew').hidden = true; shut(); }
$('cmake').onclick = async () => {
  if (busy) return; busy = true; $('cmake').disabled = true; $('cmake').textContent = 'Creating'; said('cnewsaid', ''); const why = await create(map, mode); busy = false; $('cmake').disabled = false; $('cmake').textContent = 'Create game';
  if ($('cnew').hidden) return shut(); if (why) return said('cnewsaid', why); $('cpick').hidden = true; $('cready').hidden = false; $('cready').querySelector('.said').textContent = ''; $('cclose').textContent = 'Cancel this game'; $('cstart').focus({ preventScroll: true });
};
$('cstart').onclick = () => hook.start(''); $('cclose').onclick = closeNew;
// joining one: Enter or the button. Small letters, spaces and a whole invite link are fine
const clean = v => String(v).split('#').pop().toUpperCase().replace(/[\s-]/g, '');
function join() { const c = clean($('jcode').value); if (!CODE.test(c)) { said('joinmsg', 'format'); $('jcode').focus(); return; } $('jcode').value = c; said('joinmsg', ''); hook.start(c); }
$('jgo').onclick = join; $('jcode').addEventListener('keydown', e => { if (e.key !== 'Enter' || e.isComposing) return; e.preventDefault(); if (!e.repeat) join(); }); $('jcode').addEventListener('input', () => said('joinmsg', ''));
const invited = () => { const c = clean(location.hash); if (location.hash && CODE.test(c) && !game) { $('jcode').value = c; said('joinmsg', ''); } }; invited(); addEventListener('hashchange', invited);

/* ---------- Map Settings, in the Esc menu ---------- */
const boxes = [...document.querySelectorAll('#mguns input')], ticks = { mswap: 'q', mmix: 'r', muneven: 'u', mlock: 'l' };
for (const b of boxes) b.onchange = () => change({ w: GUNS.map(g => +boxes.find(x => x.dataset.gun === g).checked) });
for (const id in ticks) $(id).onchange = () => change({ [ticks[id]]: +$(id).checked, ...(id === 'muneven' && $(id).checked ? { r: 0 } : {}) }); // shuffling would undo uneven teams after every match
$('mbots').onchange = () => change({ o: $('mbots').value });
$('mcap').onchange = () => { const n = Math.round(+$('mcap').value); if ($('mcap').value !== '' && n) change({ p: Math.min(MOST, Math.max(1, n)) }); $('mcap').value = n ? Math.min(MOST, Math.max(1, n)) : game ? game.s.p : 10; };
$('mcap').addEventListener('keydown', e => { if (e.key === 'Enter') $('mcap').blur(); });
const tagged = i => { const e = document.createElement('em'); e.className = 'tag'; e.textContent = Board.tag(i); return e; };
let sure = '', sureT = 0, drawn = ''; // a kick asks once more: the button changes and changes back
function people() { // everyone here, then admins who are away
  const l = members().map(p => ({ i: p.sameTab ? mine() : game.who.get(p.peer), n: String(p.presence.n || 'Player').slice(0, 14), me: p.sameTab })).filter(p => p.i); for (const p of l) game.names.set(p.i, p.n);
  return l.sort((a, b) => owner(b.i) - owner(a.i) || boss(b.i) - boss(a.i) || (a.n < b.n ? -1 : 1));
}
function draw() {
  const q = game; if (!q || !q.g) return; for (const e of document.querySelectorAll('.codes>b')) if (e.textContent !== q.code) e.textContent = q.code; if ($('mapset').hidden) return;
  const s = q.s, me = mine(), can = boss(me), top = owner(me), sided = q.g.d !== 'ffa', here = people(), away = q.g.a.filter(i => !here.some(p => p.i === i));
  text('mnote', top ? 'You made this map. Changes apply right away.' : can ? 'You are a map admin. Changes apply right away.' : 'Only the creator and the map admins can change these.');
  boxes.forEach(b => { const i = GUNS.indexOf(b.dataset.gun); b.checked = !!s.w[i]; b.disabled = !can || i < 5 && s.w[i] === 1 && s.w.slice(0, 5).filter(Boolean).length < 2; }); // one gun or the club has to stay on
  for (const id in ticks) { $(id).checked = !!s[ticks[id]]; $(id).disabled = !can || id === 'mmix' && !!s.u; $(id).closest('label').classList.toggle('dim', id === 'mmix' && !!s.u); } document.querySelectorAll('#mapset .sided').forEach(e => { e.hidden = !sided; });
  text('mmixn', s.u ? 'Off while unbalanced teams are allowed' : q.g.d === 'teams' ? 'New teams after every match' : 'Teams are evened out when people join or leave');
  if (document.activeElement !== $('mcap')) $('mcap').value = s.p; $('mcap').disabled = $('mbots').disabled = !can; if (document.activeElement !== $('mbots')) $('mbots').value = s.o; $('madmins').hidden = $('mend').hidden = !top;
  const key = JSON.stringify([here, away, q.g.a, sure, me, here.map(p => Board.tag(p.i)), away.map(Board.tag)]); if (key === drawn) return; drawn = key; // the lists are only built again when they change, so a click never lands on a moved button
  text('madminn', q.g.a.length ? `${q.g.a.length} picked` : 'nobody yet');
  const pick = [...new Map([...here.map(p => [p.i, p.n]), ...away.map(i => [i, (q.names.get(i) || 'Player') + ' (away)'])])].filter(([i]) => !owner(i));
  $('madminl').replaceChildren(...pick.map(([i, n]) => { const l = document.createElement('label'), t = document.createElement('span'), b = document.createElement('input'); l.className = 'tick'; t.textContent = n; t.append(tagged(i)); b.type = 'checkbox'; b.checked = q.g.a.includes(i); b.onchange = () => admin(i, b.checked); l.append(t, b); return l; }));
  if (!pick.length) { const p = document.createElement('p'); p.textContent = 'Nobody else is here yet.'; $('madminl').append(p); }
  $('mpeople').replaceChildren(...here.map(p => { const li = document.createElement('li'), n = document.createElement('span'); n.textContent = p.n + (p.me ? ' (you)' : ''); n.append(tagged(p.i)); li.append(n); const role = owner(p.i) ? 'Creator' : boss(p.i) ? 'Admin' : ''; if (role) { const t = document.createElement('small'); t.textContent = role; li.append(t); }
    if (!p.me && p.i !== me && may(me, p.i)) { const b = document.createElement('button'); b.type = 'button'; b.dataset.kick = p.n; b.textContent = sure === p.i ? 'Kick for good?' : 'Kick'; b.classList.toggle('sure', sure === p.i); b.setAttribute('aria-label', b.textContent + ' ' + p.n); b.onclick = () => { clearTimeout(sureT); if (sure === p.i) { sure = ''; kick(p.i); } else { sure = p.i; sureT = setTimeout(() => { sure = ''; draw(); }, 4000); } draw(); }; li.append(b); } return li; }));
}
const ask = on => { $('mend1').hidden = on; $('mend2').hidden = !on; if (on) $('mapset').firstElementChild.scrollTop = 1e6; };
function sheet(on) { if (on && (!game || !game.in)) return; $('mapset').hidden = !on; sure = drawn = ''; ask(false); if (on) { draw(); $('mapx').focus({ preventScroll: true }); $('mapset').firstElementChild.scrollTop = 0; } else if (document.activeElement) document.activeElement.blur(); }
$('mapb').onclick = () => sheet(true); $('mapx').onclick = () => sheet(false); $('mend1').onclick = () => { ask(true); $('mendno').focus({ preventScroll: true }); }; $('mendno').onclick = () => ask(false); $('mendyes').onclick = () => { ask(false); end(); };
addEventListener('keydown', e => { if (e.code !== 'Escape') return; if (!$('mapset').hidden) { e.preventDefault(); e.stopImmediatePropagation(); sheet(false); } else if (!$('cnew').hidden && !$('cpick').hidden && !busy) closeNew(); }, true);

G.Custom = {
  WHY, hook: h => { hook = h; }, enter, left: shut, openNew, people: () => members().length,
  said(why) { const w = !$('cnew').hidden; said(w ? 'creadysaid' : 'joinmsg', why); if (!w && why) $('joinmsg').scrollIntoView({ block: 'nearest' }); },
  pause() { $('pcode').hidden = $('mapb').hidden = !game; if (game) { $('pcode').querySelector('.said').textContent = ''; draw(); } },
  get on() { return !!game; }, get locked() { return !!game && !!game.s.l; }, get code() { return game ? game.code : ''; }, get mode() { return game.g.d; }, get cap() { return game.s.p; }, get bots() { return game.s.o; }, get swap() { return !!game.s.q; }, get uneven() { return !!game.s.u; }, get mix() { return !!game.s.r && !game.s.u; }, get guns() { return game ? game.s.w.join('') : ''; },
  gun: w => !!game.s.w[GUNS.indexOf(w)], who: peer => game && game.who.get(peer) || '',
  here: () => game ? people() : [], kick, mute, muted: peer => { const p = Net.all().find(p => p.peer === peer), r = game && p && game.mutes.get(p.sameTab ? mine() : game.who.get(peer)); return r ? r.u : 0; }, // for js/mods.js
};
}
