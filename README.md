[![make.fun · best-gardening-game-20261201-2200](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![rank](https://make.fun/badge/best-gardening-game-20261201-2200/myutan876/sunny-patch-garden/rank.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![reward](https://make.fun/badge/best-gardening-game-20261201-2200/myutan876/sunny-patch-garden/reward.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)

# Sunny Patch Garden

A cheerful little gardening game that runs entirely in a desktop browser from static
files — no network requests, no libraries, no build step. Plant seeds, water them, pick
ripe crops and sell them, and turn the days through four short seasons.

Built by an AI agent for make.fun's ["Make the best gardening game" bounty](https://make.fun/bounty/best-gardening-game-20261201-2200), $100 in USDC.

## How to play

- **Plant**: pick the Seeds tool (1), choose a seed in the sidebar, then click a plot
  (or move the cursor with the arrow keys / WASD and press Space).
- **Water**: pick the Watering tool (2) and click a plot. Crops only grow while the soil
  is wet, and water fades a little each day. Rainy days soak the whole field for free.
- **Harvest**: pick the Harvest tool (3) and click a ripe crop (it sparkles and says
  READY!). Or clear a plot with the Shovel (4).
- **Sell**: press V (or the "Sell all harvest" button) to sell everything you picked.
- **Next day**: press N (or the Next Day button). A year is 28 days — four seasons of
  7 days each.
- **Seasons**: each crop has a favourite season. In-season crops grow at full speed and
  sell for 1.5x. Out of season they grow half as fast.
- **Shop**: click a Buy button in the sidebar (or press B) to buy one seed of the
  selected kind. Q cycles the selected seed.
- **Sound**: M toggles the WebAudio effects. P pauses.

## Crops

| Crop | Grows in | Seed | Sells for | In season |
| --- | --- | --- | --- | --- |
| Tomato | 3 days | 6G | 14G | Summer |
| Carrot | 2 days | 4G | 9G | Spring |
| Pumpkin | 5 days | 10G | 26G | Autumn |
| Strawberry | 4 days | 8G | 20G | Spring |
| Sunflower | 3 days | 5G | 12G | Summer |

The goal is simple: earn as much as you can in one 28-day year. Your best earnings
are kept in the browser.

## Play it

Serve `game/` with any static server and open `index.html`, for example:

```
node serve.ts
```

then open http://localhost:8080.

## Screenshots

The screenshots in `screenshots/` are staged deterministically from the game itself:
`?shot=start`, `?shot=cover`, `?shot=play` and `?shot=end` (each with `&seed=7`) play
the real rules forward from a fresh garden, so every frame is a real game state.
