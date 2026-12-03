# Bean & Bloom Café

A cozy café tycoon game for the make.fun bounty
[best-tycoon-game-20261203-0400](https://make.fun/bounty/best-tycoon-game-20261203-0400)
($100, 50 places paid). Built as @simedhol.

## The game

Open a little neighbourhood café and run it for 14 days. Build espresso bars,
pastry cases, bubble tea carts, garden patios and flower stalls on eight
buildable plots; hire baristas to work the counter; set your menu prices; and
reach **$3,000 in the till by the end of Day 14** to become a café tycoon.

- A living café floor: named guests walk in through the door, queue at the
  service counter with an order bubble over their head, get served by your
  baristas, pay with a visible coin, then sit down at a table or patio — and
  sometimes order a second drink.
- Six building types with costs, upkeep and appeal, each with its own
  silhouette (steaming espresso machine, striped pastry awning, boba cart with
  parasol, garden patio, flower stall) and a Level 2 upgrade.
- Money and day counter in one clear top strip, with the clock, weather,
  happiness and a goal progress bar.
- Demand that shifts: morning and lunch rushes, busy weekends, sunny days
  against rainy ones, and dawn events — a street festival, a food critic who
  tips extra, or a bean shortage that doubles ingredient costs.
- A profit & loss ledger at the end of every day: revenue, ingredients,
  upkeep, wages and rent, with the day's profit and the cash in the till.
  Run out of money and the café closes; finish Day 14 short of $3,000 and the
  dream ends.
- Procedural WebAudio sounds (coins, pours, the door bell, building thuds, a
  dawn chime, a win jingle) — no audio files. Original art, names and music.

## Play

`node serve.ts`, then open http://localhost:8080. Click a plot to build on it,
click a building to upgrade or sell it, hire baristas from the side panel, and
set menu prices with the − / + buttons. 1/2/3 set the speed, Space pauses,
B opens the build menu, N ends the day early, M toggles sound. No network
request; everything is static files under `game/`.

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
node ../best-tycoon-game-20261203-0400-kit/cli/makefun.mjs check --kit ../best-tycoon-game-20261203-0400-kit --repo .
```

## License

MIT — see LICENSE.
