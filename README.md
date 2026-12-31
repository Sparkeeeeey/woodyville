# Woodyville

A small browser arena shooter. Everyone who opens the page and presses Play joins the same lobby. Bots join in (four per team, or four in free for all), and anyone can change or switch them off.

Crouching makes you flat as a pancake, and jumping from there is a super jump that takes you up one floor (no cooldown). Two players flat on top of each other launch together, almost twice as high. Matches last 5 minutes (8 in Teams); free for all also ends when someone reaches 15 kills. Teams is red against blue: the first team to 30 kills wins, or the one with most after 8 minutes, and anyone can switch sides from the pause menu, once every 10 seconds, unless the other team already has more people, a team has 20 kills or bots are off. Somebody who joins goes on the side that keeps the teams most even in numbers and all-time kills, and nobody else is moved during a match. Between rounds everyone is shuffled into new, even teams; with an odd number the strongest player goes on the smaller one. Only kills on real players raise the match score, except in Teams, where bots count too; bots still pay points (10, people pay 20) and count for streaks. Kills in a row without dying earn streak titles: 5 gives a 100 point bonus shield that does not regenerate, 10 gives double damage for 10 seconds, and they keep taking turns every 5 kills. Grenades explode and leave smoke that blocks sight for 5 seconds, for people and bots alike. Crosshairs can be shared as a code in Settings.

Custom Games are private matches. Pick Custom Game on the home page, choose a map and a mode, and send the 6-character code or the invite link to your friends; they type the code under Join Game. The creator, and the map admins they pick, change the rules under Map Settings in the Esc menu: which weapons are allowed, player cap (1 to 12), bots, manual team changing, automatic reshuffling, unbalanced teams, locking the map and kicking players. Only the creator can pick admins, kick admins or end the match for everyone. Bot kills count for your account; kills on people, deaths and points do not. The game is gone when the last person leaves.

Play: https://sparkeeeeey.github.io/woodyville/

Static files only. GitHub Pages serves the `main` branch, so whatever is pushed to `main` is live for everyone about a minute later. Everyone meets in one channel on the free public relay [itty.ws](https://ittysockets.com), and browsers that can reach each other also connect directly (WebRTC). Names and game moves pass through that relay, and players can see each other's IP address. If itty.ws is down, nobody new can join.

Uses three.js (MIT, in `lib/`).

After changing any file, run `python3 stamp.py` here before pushing. It gives the build a new version so players update by themselves. On the home page that happens within about 30 seconds, in a public match on the end screen, and in a Custom Game, the tutorial or the practice range after leaving.

Recorded sounds live in `sounds/` and are listed in `FILES` at the top of the playback part of `js/sfx.js`. Laser reload: [Mixkit](https://mixkit.co) sound effects, Mixkit License. Sniper shot: "one use camera clic" by emmanuel, sound 16461 (file supplied by the site owner; check its license). Club swing and own death: cut from clips supplied by the site owner (source and license unknown). Kill sound: "hehe boi" by jomamacreams, sound 584419 (same note).

The guns are original designs built in `js/art.js` (`LOOK` for colours, `retro` for shapes). The game lowers its picture size by itself when it cannot hold 60 frames a second.

The tutorial runs alone on its own channel-shaped course and never joins the lobby. Course and lessons are in `js/tutor.js`.
The practice range runs alone too: yard, bot modes and scoring are in `js/range.js`. Its bot menu is the `#yard` dialog.

Accounts and the all-time leaderboard are in `js/board.js`. It ranks kills on real players only. There is no server: an account is a key pair kept in the browser, totals are signed with it, and open copies of the game pass the list to each other over their own channel.

Names belong to an account, so changing one keeps the rank, kills and skins. A name can be changed once every 7 days and the old one stays reserved for 30; both are part of the signed record. The first name is only taken for good by playing with it, and changing capitals, spaces or dots is always free. Names that look alike count as the same (`like` in `js/board.js`). Every account has a tag such as `#K7Q2XP`, worked out from its key, that never changes and is shown on the leaderboard and in the player lists. `js/names.js` proves in the public lobby which account a player really has, and makes the backup files. There is no server, so a modified copy of the game can still claim a name with a false date.

Mods are in `js/mods.js`. At the top are two accounts, `god` and `owner` in `js/board.js` (only their public keys). Both have the same powers, but the owner can't do anything to `god`, who has the title godofthisworld. They pick mods in the game under Mod tools, in the Esc menu or under Your account. Mods can kick, ban and mute players in the public lobby for 1 minute to 3 hours, undo each other's bans, set the bots, restart the match and switch the mode. The top two can do all of that for any length, also to mods, and can kick and mute in every Custom Game they are in. Everybody can only act on people of a lower rank, so nobody can kick, ban or mute godofthisworld, and only godofthisworld can do it to the owner. Every ban, mute and list of mods is a signed record that each browser checks, keeps and passes on over the leaderboard channel. A ban follows the account, so somebody who clears their browser data can come back with a new one.

Custom Games are in `js/custom.js`. Each one has its own relay channel, named after its code, and nothing is stored anywhere. The game itself, its settings, kicks and the end of the match are records signed with the account keys from `js/board.js`, and every browser checks them for itself. The code is worked out from the creator's account, so nobody can pose as the creator. There is no server, so a modified copy of the game can still cheat in a fight, and a kicked player who clears their browser data counts as a new account: lock the map to keep them out. Maps to choose from are listed in `G.MAPS` at the end of `js/map.js`; a second map also needs code that swaps the scenery.

Gun skins are in `js/skins.js`. Boxes are switched off: set `OPEN` to `true` there to open them. Special skins are unlocked with a code tied to one username; only its hash is stored.

This game used to live in the portfolio repo under `public/roundhill`. Its full history came along.
