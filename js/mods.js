// Mods for the public lobby. Ranks: godofthisworld, then the owner (the same powers, but none over godofthisworld), then mods, then players.
// The top two pick the mods, and everybody can only act on people of a lower rank. There is no server, so everything is a signed record that
// every browser checks for itself, keeps, and passes on over the leaderboard channel (js/board.js):
//   the list of mods, signed by one of the top two. The highest number counts
//   a ban (b) or a mute (q): who, by whom, from when, until when. Undoing one is a newer record that is already over
// Commands for the match (bots, restart, mode) go straight to the lobby, and whoever runs the match carries them out.
// A ban follows the account: somebody who clears their browser data has a new one. js/custom.js has the powers of the top two in Custom Games.
window.G = window.G || {};
{
const $ = id => document.getElementById(id), Net = G.Net, Board = G.Board, Names = G.Names;
const KEY = 'woodyville-mods', MIN = 6e4, HOUR = 36e5, DAY = 864e5, MOST = 3 * HOUR, EVER = 9e15, SKEW = 10 * MIN, ACC = /^[\w-]{86}$/, CONN = /^u[0-9a-f]{12}$/;
const int = v => Number.isSafeInteger(v) && v >= 0, acc = v => typeof v === 'string' && ACC.test(v), slot = r => r.k + r.w + (isTop(r.b) ? '!' : '');
const me = () => Board.me.i, isTop = i => Board.rank(i) > 1, isMod = i => list.a.includes(i), rank = i => Board.rank(i) || (i && isMod(i) ? 1 : 0), staff = i => rank(i) > 0, badge = i => ['', 'MOD', 'OWNER', 'godofthisworld'][rank(i)];
let list = { v: 0, a: [], z: '' }, hook = { run: () => false, playing: () => false, match: () => ({ id: 0 }), out() {} }; const acts = new Map();

/* ---------- the records ---------- */
const listBody = r => ['mods', r.v, r.a], actBody = r => ['act', r.k, r.w, r.b, r.t, r.u, r.n];
const listOk = r => r && int(r.v) && r.v > 0 && Array.isArray(r.a) && r.a.length <= 50 && r.a.every(acc) && acc(r.z);
const actOk = r => r && (r.k === 'b' || r.k === 'q') && (acc(r.w) || typeof r.w === 'string' && CONN.test(r.w)) && acc(r.b) && int(r.t) && r.t > 0 && r.t < Date.now() + SKEW && int(r.u) && r.u <= EVER && typeof r.n === 'string' && r.n.length <= 14 && acc(r.z);
const may = (by, who) => rank(by) > rank(who), fair = r => may(r.b, r.w) && (isTop(r.b) || !r.u || r.u >= r.t && r.u - r.t <= MOST);
const dead = r => !isTop(r.b) && r.t + MOST + SKEW < Date.now(); // those of the top two are kept, so an old one can never come back
const active = (k, w) => { if (!w) return null; const o = acts.get(k + w + '!'), m = acts.get(k + w), t = Date.now(); return o && o.u > t && fair(o) ? o : m && m.u > t && fair(m) && !(o && o.t > m.t) ? m : null; };
const keep = () => { for (const [s, r] of acts) if (dead(r)) acts.delete(s); if (acts.size > 500) for (const [s] of [...acts].sort((a, b) => a[1].t - b[1].t).slice(0, acts.size - 500)) acts.delete(s); try { localStorage.setItem(KEY, JSON.stringify({ l: list, r: [...acts.values()] })); } catch {} };
async function take(r) { // one record from anybody. True when it is real, allowed and new
  if (r && r.a) { const newer = () => r.v > list.v || r.v === list.v && r.z > list.z; if (!listOk(r) || !newer() || !await Board.check(Board.god, listBody(r), r.z) && !await Board.check(Board.owner, listBody(r), r.z) || !newer()) return false; list = { v: r.v, a: r.a, z: r.z }; return true; }
  const newer = () => { const o = acts.get(slot(r)); return !o || r.t > o.t; }; if (!actOk(r) || !fair(r) || dead(r) || !newer() || !await Board.check(r.b, actBody(r), r.z) || !newer()) return false;
  acts.set(slot(r), { k: r.k, w: r.w, b: r.b, t: r.t, u: r.u, n: r.n, z: r.z }); return true;
}
let chain = Promise.resolve(), queue = 0; const learn = rs => { if (queue > 50 || !Array.isArray(rs)) return; queue++; chain = chain.then(async () => { let n = false; for (const r of rs.slice(0, 12)) if (await take(r)) n = true; if (n) { keep(); tick(); } }).catch(() => {}).then(() => { queue--; }); };
try { const v = JSON.parse(localStorage.getItem(KEY)); if (v) { learn([v.l]); for (let i = 0; i < v.r.length; i += 12) learn(v.r.slice(i, i + 12)); } } catch {}

/* ---------- passing them on: say what I have, get what I am missing ---------- */
let askT = 0, oweT = 0; const owe = new Map(), short = s => s.slice(0, 13) + (s.endsWith('!') ? '!' : '');
const ask = () => { askT = Date.now(); Board.post({ m: { q: [list.v, [...acts].slice(-200).map(([s, r]) => [short(s), r.t])] } }); };
function pay() { oweT = 0; const l = [...owe].slice(0, 8); for (const [s] of l) owe.delete(s); if (l.length) Board.post({ m: { r: l.map(v => v[1]) } }); if (owe.size) oweT = setTimeout(pay, 700); }
Board.side(m => {
  if (Array.isArray(m.r)) { for (const r of m.r) if (r && (r.a ? owe.has('list') && r.v >= list.v : owe.has(slot(r)) && r.t >= owe.get(slot(r)).t)) owe.delete(r.a ? 'list' : slot(r)); learn(m.r); } // somebody else already sent it
  if (Array.isArray(m.q) && Array.isArray(m.q[1])) { const has = new Map(m.q[1].filter(Array.isArray).slice(0, 200)); let less = m.q[0] > list.v; if (list.v > (m.q[0] | 0)) owe.set('list', list); const mine = new Map([...acts].map(([s, r]) => [short(s), r.t]));
    for (const [s, r] of acts) if (!dead(r) && !(has.get(short(s)) >= r.t) && (has.size < 200 || has.has(short(s)))) owe.set(s, r); for (const [s, t] of has) if (!(mine.get(s) >= t)) less = true;
    if (owe.size && !oweT) oweT = setTimeout(pay, 200 + Math.random() * 1200); if (less && Date.now() - askT > 15000) setTimeout(ask, Math.random() * 1500); }
}, () => chain.then(ask));
async function send(r) { if (!await take(r)) return false; keep(); Board.post({ m: { r: [list, r].filter(v => v.z) } }); Net.hail({ m: [list, r].filter(v => v.z) }); tick(); return true; } // both ways, so it is there at once
async function act(k, w, u, n) { // u: until when, 0 undoes it
  const b = me(), o = acts.get(k + w + (isTop(b) ? '!' : '')), t = Math.max(Date.now(), o ? o.t + 1 : 0), r = { k, w, b, t, u: u && u < EVER ? t + u : u, n: String(n || '').slice(0, 14) }; if (!fair(r)) return false; r.z = await Board.sign(actBody(r)); return send(r);
}
async function setMods(a) { const r = { v: list.v + 1, a: [...new Set(a)].filter(i => acc(i) && !isTop(i)).slice(0, 50) }; r.z = await Board.sign(listBody(r)); return isTop(me()) && send(r); }

/* ---------- commands for the match ---------- */
let round = () => 0; const heard = new Map(), cmdBody = c => ['cmd', c.k, c.v, c.t, c.m, c.b];
async function cmd(k, v) {
  if (!staff(me()) || Net.room || !Net.online) return; const c = { k, v: String(v), t: Date.now(), m: round(), b: me() }; c.z = await Board.sign(cmdBody(c)); if (hook.run(k, c.v)) return; for (const w of [0, 700, 1600]) setTimeout(() => Net.hail({ c }), w); // not running the match myself: tell whoever is
}
Net.listenHail(async m => {
  if (Array.isArray(m.m)) learn(m.m); const c = m.c; if (!c || typeof c !== 'object' || !acc(c.b) || !staff(c.b) || !int(c.t) || Math.abs(Date.now() - c.t) > SKEW || c.t <= (heard.get(c.b) || 0) || c.m !== round() || !['bots', 'restart', 'mode'].includes(c.k)) return;
  if (await Board.check(c.b, cmdBody(c), c.z) && c.t > (heard.get(c.b) || 0) && c.m === round()) { heard.set(c.b, c.t); hook.run(c.k, String(c.v)); }
});

/* ---------- what it does ---------- */
const mins = n => n === 1 ? '1 minute' : n + ' minutes', hours = n => n === 1 ? '1 hour' : n + ' hours';
const left = r => { const m = Math.ceil((r.u - Date.now()) / MIN); return r.u >= EVER ? '' : m < 60 ? mins(m) : m < 1440 ? hours(m / 60 | 0) + (m % 60 ? ' and ' + mins(m % 60) : '') : m < 2880 ? 'a day' : Math.ceil(m / 1440) + ' days'; };
const conn = () => { const p = Net.all().find(p => p.sameTab); return p ? p.peer : ''; }, on = (k, i, p) => { const c = active(k, p); return active(k, i) || (c && (!i || may(c.b, i)) ? c : null); }, ban = p => p && on('b', Names.id(p), p); // a connection counts as the account behind it, so nobody gets around the ranks that way
const mine = k => on(k, me(), conn());
const why = () => { const r = mine('b'); return !r ? '' : r.u - r.t <= MIN ? 'You were kicked. You can come back in 1 minute.' : r.u >= EVER ? 'You are banned from the public lobby.' : `You are banned for ${left(r).replace(/^a day/, '1 more day').replace(/(\d+) (minute|hour|day)/, '$1 more $2')}.`; };
const trust = Net.trust; Net.trust = p => Net.room ? trust(p) : !ban(p.peer); // everyone ignores a banned player, so staying anyway does not help
function tick() { const w = Net.online && !Net.room ? why() : ''; if (w) hook.out(w); const on = staff(me()); $('modb').hidden = !on || !hook.playing(); $('modb2').hidden = !on; if (!$('modwin').hidden) on ? draw() : show(false); }

/* ---------- the Mod tools window ---------- */
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; }, btn = (t, f, c) => { const b = el('button', c, t); b.type = 'button'; b.onclick = f; return b; }, say = t => { $('modsaid').textContent = t; };
const who = (n, i) => { const s = el('span', '', n); if (acc(i)) { s.append(el('em', 'tag', Board.tag(i))); const b = badge(i); if (b) s.append(el('em', 'badge', b)); } return s; };
let doing = null, drawn = '', sure = '', sureT = 0; const again = (id, f) => { clearTimeout(sureT); if (sure === id) { sure = ''; f(); } else { sure = id; sureT = setTimeout(() => { sure = ''; draw(); }, 4000); } draw(); };
const people = () => !hook.playing() ? [] : Net.room ? G.Custom.here().filter(p => !p.me).map(p => ({ w: p.i, i: p.i, n: p.n })) : Net.all().filter(p => !p.sameTab && p.presence && p.presence.a && Net.trust(p)).map(p => { const i = Names.id(p.peer); return { w: i || p.peer, i, n: String(p.presence.n || 'Player').slice(0, 14) }; });
function choose(k, p) { doing = { k, ...p }; $('modform').hidden = false; $('modformh').textContent = `${k === 'kick' ? 'Kick' : k === 'b' ? 'Ban' : 'Mute'} ${p.n}?`; $('modtime').hidden = k === 'kick' || !!Net.room && k === 'b'; $('modgo').textContent = k === 'kick' ? 'Kick' : k === 'b' ? 'Ban' : 'Mute'; say(''); $('modform').scrollIntoView({ block: 'nearest' }); (k === 'kick' ? $('modgo') : $('modnum')).focus({ preventScroll: true }); }
const stop = () => { doing = null; $('modform').hidden = true; };
$('modno').onclick = stop; $('modunit').onchange = () => { $('modnum').disabled = $('modunit').value === 'ever'; };
$('modgo').onclick = async () => {
  const d = doing; if (!d) return; const unit = $('modunit').value, n = +$('modnum').value, u = d.k === 'kick' ? MIN : unit === 'ever' ? EVER : Math.round(n * ({ min: MIN, hour: HOUR, day: DAY })[unit]);
  if (d.k !== 'kick' && !(u >= MIN)) return say('Pick at least 1 minute.'); if (!isTop(me()) && u > MOST) return say('Mods can pick up to 3 hours.'); if (u > 3650 * DAY && u < EVER) return say('Pick a shorter time, or "for good".'); stop();
  const ok = Net.room ? isTop(me()) && (d.k === 'q' ? G.Custom.mute(d.i, u) : G.Custom.kick(d.i), true) : await act(d.k === 'q' ? 'q' : 'b', d.w, u, d.n);
  say(!ok ? 'That did not work. You can only do this to somebody below you.' : d.k === 'kick' ? `${d.n} was kicked.` : `${d.n} is ${d.k === 'b' ? 'banned' : 'muted'} ${u >= EVER ? 'for good' : 'for ' + left({ u: Date.now() + u })}.`); draw();
};
function draw() {
  const top = isTop(me()), here = people(), run = [...new Set([...acts.values()].map(r => r.k + r.w))].map(s => active(s[0], s.slice(1))).filter(r => r && r.u - r.t > MIN).sort((a, b) => a.u - b.u), room = !!Net.room, pub = hook.playing() && !room;
  $('modroom').hidden = !room; $('modhere').hidden = !hook.playing(); $('modmatch').hidden = !pub; $('modown').hidden = !top; for (const o of $('modunit').options) o.hidden = o.disabled = !top && (o.value === 'day' || o.value === 'ever'); if (!top && /day|ever/.test($('modunit').value)) $('modunit').value = 'min';
  const key = JSON.stringify([top, room, sure, list.a, here.map(p => [p, Board.tag(p.i)]), run.map(r => [r.k, r.w, left(r), Board.tag(r.w), Board.tag(r.b)]), list.a.map(i => [Board.nameOf(i), Board.tag(i)])]); if (key === drawn) return; drawn = key;
  const power = p => room ? top && may(me(), p.i) : may(me(), p.w);
  $('modlist').replaceChildren(...here.map(p => { const li = el('li'); li.dataset.n = p.n; li.append(who(p.n, p.i)); if (power(p)) { const d = el('div'); d.append(btn('Kick', () => choose('kick', p)), ...(room ? [] : [btn('Ban', () => choose('b', p))]), btn('Mute', () => choose('q', p))); li.append(d); } return li; })); $('modnobody').hidden = here.length > 0 || !hook.playing();
  $('modacts').replaceChildren(...run.map(r => { const li = el('li'), s = who(r.n || 'Player', r.w), by = el('small', '', `${r.k === 'b' ? 'Banned' : 'Muted'} ${r.u >= EVER ? 'for good' : 'for ' + left(r)}, by ${isTop(r.b) ? badge(r.b).replace('OWNER', 'the owner') : Board.nameOf(r.b)}`); li.dataset.n = r.n; const t = el('p'); t.append(s, by); li.append(t); if (may(me(), r.w) && (top || !isTop(r.b))) li.append(btn('Undo', async () => { say(await act(r.k, r.w, 0, r.n) ? `${r.n} is ${r.k === 'b' ? 'no longer banned' : 'no longer muted'}.` : 'That did not work.'); draw(); })); return li; })); $('modnone').hidden = run.length > 0;
  $('modrestart').textContent = sure === 'restart' ? 'Restart for everyone?' : 'Restart the match'; $('modrestart').classList.toggle('sure', sure === 'restart');
  $('modmods').replaceChildren(...list.a.map(i => { const n = Board.nameOf(i), li = el('li'); li.dataset.n = n; li.append(who(n, i), btn(sure === i ? 'Sure?' : 'Remove mod', () => again(i, async () => { say(await setMods(list.a.filter(v => v !== i)) ? `${n} is no longer a mod.` : 'That did not work.'); draw(); }), sure === i ? 'sure' : '')); return li; })); $('modnomods').hidden = list.a.length > 0;
}
let adding = null; const addReset = () => { adding = null; $('modadd').textContent = 'Add mod'; $('modadd').classList.remove('sure'); }; $('modname').oninput = addReset;
$('modname').onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) $('modadd').click(); };
$('modadd').onclick = async () => {
  if (adding) { const a = adding; addReset(); $('modname').value = ''; say(await setMods([...list.a, a.i]) ? `${a.n} is a mod now.` : 'That did not work.'); return draw(); }
  const v = $('modname').value.trim(); if (!v) return; const f = [...new Map([...await Board.find(v), ...people().filter(p => p.i && (Board.same(p.n, v) || Board.tag(p.i) === '#' + v.replace('#', '').toUpperCase()))].map(p => [p.i, p])).values()];
  if (!f.length) return say('Nobody with that name or tag is on the leaderboard or in the match.'); if (f.length > 1) return say(`${f.length} players match. Type the tag instead: ${f.map(p => Board.tag(p.i)).join(', ')}`); const p = f[0]; if (p.i === me()) return say('That is you.'); if (isTop(p.i)) return say(`${p.n} can already do everything a mod can.`); if (isMod(p.i)) return say(`${p.n} is already a mod.`);
  adding = p; $('modadd').textContent = 'Yes, add'; $('modadd').classList.add('sure'); say(`Make ${p.n} ${Board.tag(p.i)} a mod?`);
};
$('modbots').onchange = () => { cmd('bots', $('modbots').value); say('Bots changed. Players can\'t change them until the next match.'); }; $('modmode').onchange = () => { const e = $('modmode'); if (e.value) { cmd('mode', e.value); say('New match in ' + e.selectedOptions[0].textContent + '.'); } };
$('modrestart').onclick = () => again('restart', () => { cmd('restart', ''); say('Match restarted.'); });
function show(on) { if (on && !staff(me())) return; $('modwin').hidden = !on; stop(); addReset(); say(''); sure = drawn = ''; if (on) { $('modnum').value = 10; $('modunit').value = 'min'; $('modnum').disabled = false; const m = hook.match(); $('modbots').value = m.bl; $('modmode').value = m.mode; draw(); $('modx').focus({ preventScroll: true }); $('modwin').firstElementChild.scrollTop = 0; } else if (document.activeElement) document.activeElement.blur(); }
$('modb').onclick = $('modb2').onclick = () => show(true); $('modx').onclick = () => show(false); addEventListener('keydown', e => { if (e.code === 'Escape' && !$('modwin').hidden) { e.preventDefault(); e.stopImmediatePropagation(); show(false); } }, true);

G.Mods = {
  hook(h) { hook = h; round = () => h.match().id; setInterval(tick, 500); tick(); }, cmd, why, badge, staff: () => staff(me()),
  tagless: p => badge(Names.id(p)), // the label for a connection
  muted: p => Net.room ? G.Custom.muted(p) > Date.now() : !!on('q', Names.id(p), p),
  hush() { const r = Net.room ? { u: G.Custom.muted(conn()) } : mine('q'); return !r || !(r.u > Date.now()) ? '' : r.u >= EVER ? 'You are muted.' : `You are muted for ${left(r)}.`; },
  dbg: { act, setMods, send, take, active, cmd, acts, get list() { return list; } },
};
}
