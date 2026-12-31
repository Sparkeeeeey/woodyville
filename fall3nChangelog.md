# fall3nChangelog

Every change made to Woodyville, oldest first. New changes go at the bottom.

## December 31, 2026

- **3 PM: Game mode dropdown on the home page.** Replaced the separate Free for all and King of the Hill buttons with one dropdown, centered where they were.
  - The selected mode keeps the same fonts, sizes and colors as the old buttons.
  - An arrow slides in from the right when you hover over the selected mode.
  - Clicking the selected mode opens the list. Clicking elsewhere or pressing Escape closes it.
  - Files: `index.html`, `js/main.js`
- **3 PM: New game mode, Teams.** Two teams, red and blue. The first team to 40 kills wins, or the team with the most after 10 minutes.
  - Your own team always shows as blue and enemies as red, on players, health bars, the map and the scoreboard, the same as King of the Hill.
  - Kills on bots count in this mode. Bots fill in so both teams are the same size.
  - Files: `js/main.js`, `index.html`, `README.md`
- **3 PM: Switch Teams button in the Esc menu.** Sits above Back to the game with the same look, and only shows in Teams.
  - Blocked, with a short message, when the other team already has more real players.
  - After switching you wait 3 seconds before you can switch again.
  - Files: `js/main.js`, `index.html`
- **4 PM: Limits on switching teams.** The Esc menu says why when you can't switch.
  - Locked for everyone once a team reaches 30 kills.
  - 10 second wait between switches, up from 3.
  - Blocked while bots are off, and for about 3 seconds after someone joins or leaves.
  - Files: `js/main.js`, `README.md`
- **4 PM: Automatic team balancing in Teams.** Real players are split evenly, using their all-time leaderboard kills to keep both sides close in skill.
  - With an odd number of players, the one with the most leaderboard kills goes on the smaller team.
  - Runs when someone joins or leaves, moving as few people as possible, and again at the start of every round.
  - After 30 kills nobody is moved unless the numbers are uneven.
  - Files: `js/main.js`, `README.md`
- **4 PM: Teams are only shuffled between matches.** Replaces the balancing during matches from the entry above.
  - Someone who joins is put on the smaller team, or on the fairer side if the teams are even. Nobody else is moved during a match.
  - When a match ends, everyone is shuffled into new teams that are even in numbers and close in leaderboard kills.
  - Switching is no longer blocked for a few seconds after someone joins or leaves.
  - Files: `js/main.js`, `README.md`
- **4 PM: Teams uses the same 5 minute timer as the other game modes.** It was 10 minutes.
  - Files: `js/main.js`, `index.html`, `README.md`
- **4 PM: Tuned Teams.** First to 30 kills wins (was 40), switching locks at 20 kills (was 30), and the timer is 8 minutes (was 5).
  - Files: `js/main.js`, `index.html`, `README.md`
