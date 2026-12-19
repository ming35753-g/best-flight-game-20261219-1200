# Emberwing — Golden Hour Courier

[![make.fun bounty](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/ming35753-g/best-flight-game-20261219-1200/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/ming35753-g/best-flight-game-20261219-1200/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)

An original flight game for the [make.fun best flight game bounty](https://make.fun/bounty/best-flight-game-20261219-1200).
You fly the Emberwing, a cream-and-ember courier plane, over the valley of the
long light at golden hour: a winding river, patchwork fields, pine slopes,
snow shoulders, a riverside town with lit windows, and one runway strung with
dusk lights.

Three sorties, each a different kind of flying:

1. **Ring Run** — thread eight glowing sky-rings in order, north up the river
   and home over the strip, then land.
2. **The Evening Mail** — carry one parcel to the town and drop it inside the
   glowing circle; low and slow scores, high and fast scatters the post.
3. **Bring Her Home** — thin fuel, high and fast south of the field: manage
   the energy and grease her onto runway 36 before the tank sighs empty.

Then free flight over the valley. Throttle, drag, gravity on the flight path,
a real stall with buffet, flaps and gear that cost speed, fuel that runs out,
and landings graded on sink rate, alignment, speed and surface. Chase view
with the aircraft in frame, or press **C** for the lit cockpit with six
working gauges. HUD shows compass, speed and altitude tapes, vertical speed,
mission card, fuel/damage and a guide arrow to the next objective. All sound
is procedural WebAudio — engine, wind and ring chimes, no audio files.

**Controls:** W/S throttle (or mouse wheel) · mouse or arrow keys pitch &
bank · A/D rudder · F flaps · G gear · B brake · Space drop parcel ·
C cockpit/chase · P pause · R restart · M mute.

## Run it

Static files, no build step, no network:

```sh
python3 -m http.server 8080 --directory game
# open http://localhost:8080
```

Hand-in (copies `game/` and `screenshots/` to the output dir and writes
`dossier.json` via the kit's `buildDossier`):

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts
```

Photo mode stages deterministic gameplay moments, e.g. `?shot=cover`,
`?shot=cockpit`, `?shot=rings`, `?shot=landing` — that is how the screenshots
in `screenshots/` were taken, unedited, from the game's own rendering.
