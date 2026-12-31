# Woodyville

A small browser arena shooter. Everyone who opens the page and presses Play joins the same lobby. Bots join in (four per team, or four in free for all), and anyone can change or switch them off.

Crouching makes you flat as a pancake, and jumping from there is a super jump that takes you up one floor (no cooldown). Two players flat on top of each other launch together, almost twice as high. Matches last 5 minutes (8 in Teams); free for all also ends when someone reaches 15 kills. Teams is red against blue: the first team to 30 kills wins, or the one with most after 8 minutes, and anyone can switch sides from the pause menu, once every 10 seconds, unless the other team already has more people, a team has 20 kills or bots are off. Somebody who joins goes on the side that keeps the teams most even in numbers and all-time kills, and nobody else is moved during a match. Between rounds everyone is shuffled into new, even teams; with an odd number the strongest player goes on the smaller one. Only kills on real players raise the match score, except in Teams, where bots count too; bots still pay points (10, people pay 20) and count for streaks. Kills in a row without dying earn streak titles: 5 gives a 100 point bonus shield that does not regenerate, 10 gives double damage for 10 seconds, and they keep taking turns every 5 kills. Grenades explode and leave smoke that blocks sight for 5 seconds, for people and bots alike. Crosshairs can be shared as a code in Settings.

Play: https://sparkeeeeey.github.io/woodyville/

Static files only. GitHub Pages serves the `main` branch, so whatever is pushed to `main` is live for everyone about a minute later. Everyone meets in one channel on the free public relay [itty.ws](https://ittysockets.com), and browsers that can reach each other also connect directly (WebRTC). Names and game moves pass through that relay, and players can see each other's IP address. If itty.ws is down, nobody new can join.

Uses three.js (MIT, in `lib/`).

After changing any file, run `python3 stamp.py` here before pushing. It gives the build a new version so players update by themselves.

Recorded sounds live in `sounds/` and are listed in `FILES` at the top of the playback part of `js/sfx.js`. Laser reload: [Mixkit](https://mixkit.co) sound effects, Mixkit License. Sniper shot: "one use camera clic" by emmanuel, sound 16461 (file supplied by the site owner; check its license). Club swing and own death: cut from clips supplied by the site owner (source and license unknown). Kill sound: "hehe boi" by jomamacreams, sound 584419 (same note).

The guns are original designs built in `js/art.js` (`LOOK` for colours, `retro` for shapes). The game lowers its picture size by itself when it cannot hold 60 frames a second.

The tutorial runs alone on its own channel-shaped course and never joins the lobby. Course and lessons are in `js/tutor.js`.
The practice range runs alone too: yard, bot modes and scoring are in `js/range.js`. Its bot menu is the `#yard` dialog.

Accounts and the all-time leaderboard are in `js/board.js`. It ranks kills on real players only. There is no server: an account is a key pair kept in the browser, totals are signed with it, and open copies of the game pass the list to each other over their own channel.

Gun skins are in `js/skins.js`. Boxes are switched off: set `OPEN` to `true` there to open them. Special skins are unlocked with a code tied to one username; only its hash is stored.

This game used to live in the portfolio repo under `public/roundhill`. Its full history came along.
