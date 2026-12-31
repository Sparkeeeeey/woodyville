// Online play over js/webroom.js: one room, everyone who has the page open, no separate or backup rooms.
// Only presence is used, so every player sends one kind of message. With no room the same calls run a one-player table.
{
let lobby = null, playing = false, mine = {}; const ears = [];
const solo = () => [{ peer: 'me', sameTab: true, presence: mine }];
const wait = ms => new Promise(f => setTimeout(f, ms));
const live = () => { try { return !!lobby && lobby.connected(); } catch { return false; } };
const people = () => { try { return lobby ? lobby.peers().filter(p => p.kind !== 'agent') : []; } catch { return []; } };
const inGame = p => !p.sameTab && p.presence && p.presence.a && !p.presence.idle;
const ready = (async () => {
  try { lobby = await G.openRoom(); } catch { lobby = null; }
  if (lobby) try { lobby.onPeers(() => {}, e => { G.Net.err = e && e.code || 'closed'; }); } catch {}
  if (lobby) lobby.hailed(m => { for (const f of ears) f(m); });
  return !!lobby;
})();
G.Net = {
  ready, why: '', err: '',
  get online() { return playing && live(); },
  // Custom Games: a channel of their own. Everybody in it, playing or not, and enter() to start playing there
  get room() { return lobby ? lobby.code : ''; }, live, all: people,
  async move(code) { await Promise.race([ready, wait(15000)]); if (!lobby) return false; lobby.move(code); for (let i = 0; i < 100 && !live(); i++) await wait(150); return live(); },
  home() { if (lobby) lobby.move(''); }, post: m => !!lobby && lobby.post(m), listen: f => ready.then(() => lobby && lobby.listen(f)),
  hail: m => !!lobby && lobby.hail(m), listenHail(f) { ears.push(f); }, 
  enter() { playing = true; }, trust: () => true, // trust: who counts as being in the match, see js/custom.js
  // for the menu: is this browser connected, how many have the page open, how many are in the match
  info() { return { settled: !!lobby, live: live() && !G.Net.err, here: people().length, playing: people().filter(p => inGame(p) && G.Net.trust(p)).length }; },
  async join(cap) {
    await G.Net.leave(); G.Net.why = '';
    await Promise.race([ready, wait(15000)]);
    if (!lobby) { G.Net.why = 'blocked'; return false; } lobby.move('');
    for (let i = 0; i < 130 && !live() && !G.Net.err; i++) await wait(250);
    if (!live()) { G.Net.why = G.Net.err ? 'blocked' : 'failed'; return false; }
    await wait(1000);                                   // let everyone already playing answer
    if (people().filter(p => inGame(p) && G.Net.trust(p)).length >= cap) { G.Net.why = 'full'; return false; }
    playing = true; return true;
  },
  async leave() { const gone = Object.fromEntries(Object.keys(mine).map(k => [k, null])); mine = {}; if (playing && lobby) { playing = false; try { await lobby.presence(gone); } catch {} } playing = false; },
  send(patch) { for (const k in patch) if (patch[k] === null) delete mine[k]; else mine[k] = patch[k]; if (playing) lobby.presence(patch).catch(() => {}); },
  peers() { if (!playing) return solo(); const l = people().filter(p => p.sameTab || G.Net.trust(p)); return l.some(p => p.sameTab) ? l : l.concat(solo()); },
};
}
