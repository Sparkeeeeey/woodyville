// Who is who, and keeping an account safe. The rules for names and the player tags themselves are in js/board.js.
// In the public lobby everyone signs their own connection once, so a tag in the player list always belongs to the account it was made from.
window.G = window.G || {};
{
const $ = id => document.getElementById(id), Net = G.Net, Board = G.Board, who = new Map(), tries = new Map(), asked = new Map();
const playing = p => p.presence && p.presence.a, self = () => Net.all().find(p => p.sameTab);
let proof = null, peer = '', said = -1e9, later = 0, joined = false;
async function hail(ask) { // say who I am, and maybe ask the others
  const me = self(); if (!me || Net.room) return; said = performance.now();
  if (!proof || proof[0] !== Board.me.i || peer !== me.peer) { const i = Board.me.i, z = await Board.sign(['id', 'lobby', me.peer]); if (!z) return; proof = [i, z]; peer = me.peer; }
  Net.hail({ w: proof, ...(ask ? { q: 1 } : {}) });
}
Net.listenHail(async m => {
  if (m.q && Net.online && !later) { const t = said + 1500 - performance.now(); if (t <= 0) hail(); else later = setTimeout(() => { later = 0; hail(); }, t); }
  const w = m.w, n = tries.get(m.id) | 0; if (!Array.isArray(w) || who.get(m.id) === w[0] || n > 7) return; tries.set(m.id, n + 1);
  if (await Board.check(w[0], ['id', 'lobby', m.id], w[1])) who.set(m.id, w[0]);
});
setInterval(() => {
  const l = Net.all(), here = new Set(l.map(p => p.peer)); for (const m of [who, tries, asked]) for (const id of m.keys()) if (!here.has(id)) m.delete(id);
  if (!Net.online || Net.room) { joined = false; return; } let ask = !joined; joined = true;
  for (const p of l) if (!p.sameTab && playing(p) && !who.has(p.peer)) { const n = asked.get(p.peer) | 0; if (n < 5) { asked.set(p.peer, n + 1); ask = true; } } if (ask) hail(true);
}, 1000);

/* ---------- a backup file: there is no server that could give an account back ---------- */
const KEY = 'woodyville-saved', FIRST = 3, AGAIN = 50; // ask after the first few kills, and after "Not now" again 50 kills later
const last = () => { try { const v = JSON.parse(localStorage.getItem(KEY)); return v && v.i === Board.me.i ? v : {}; } catch { return {}; } }, note = v => { try { localStorage.setItem(KEY, JSON.stringify({ i: Board.me.i, k: Board.me.k, ...v })); } catch {} };
function save() {
  const c = Board.code(), n = Board.me.n; if (!c) return false;
  const text = `Woodyville account backup: ${n} ${Board.tag(Board.me.i)}\r\nSaved on ${new Date().toLocaleDateString('en-CA')}\r\n\r\nKeep this file private. It works like a password: anyone who has it can play as you.\r\n\r\nTo get your account back, open ${location.origin + location.pathname}\r\nthen press Leaderboard, then "Open a backup file", and pick this file.\r\n\r\n${c}\r\n`;
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' })); a.download = `woodyville-account-${n.replace(/[^\p{L}\p{N}_-]+/gu, '-')}.txt`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  note({ ok: 1 }); return true;
}
const close = () => { if ($('keep').hidden) return; note({}); $('keep').hidden = true; };
$('keepyes').onclick = () => { if (save()) $('keep').hidden = true; }; $('keepno').onclick = close;
addEventListener('keydown', e => { if (e.code === 'Escape' && !$('keep').hidden) { e.preventDefault(); close(); } }, true);

G.Names = {
  save, saved: () => note({ ok: 1 }),
  id: p => Net.room ? G.Custom.who(p) : who.get(p) || '', // the account behind a connection, once it is proven
  tag: p => Board.tag(G.Names.id(p)),
  remind() { const v = last(), k = Board.me.k; if (v.ok || k < (Number.isFinite(v.k) ? v.k + AGAIN : FIRST) || !Board.code()) return; $('keepn').textContent = `You have ${k.toLocaleString('en-US')} kills now.`; $('keep').hidden = false; $('keepyes').focus({ preventScroll: true }); },
};
}
