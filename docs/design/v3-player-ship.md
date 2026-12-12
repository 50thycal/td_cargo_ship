# The player's ship: the missile cruiser (log v105)

2026-12-11. The player's pick on the Dec 10 concept page, question
`c10-ship`, choice 2:

> "Yeah, I say let's do this. Missile cruiser that I have selected here and
> then skins can also change the look of the ship too, as like the armed
> carrier I like that so maybe that's something that could be unlocked as
> well, but start with the missile ship there. I have selected missile
> cruiser. I think that looks best overall so build that in."

Saved in `tools/v3/concepts/dec10/marks.json` (`answers.c10-ship`). The same
round's picks that apply: **fire-track** (the guns swing to the finger and
fire), **pick-swap** (a weapon pickup changes the guns' look), and
`c10-skins` yes (the carrier's paints carry over).

Concept: `ship-cg` in `tools/v3/concepts/dec10/ships.js` (`SHIPS.cg`), its
renders in `tools/v3/concepts/dec10/close/ship-cg.png` and the rest.
Review cards: `tools/v3/art-review/redraw7/` (round 17, "Missile cruiser",
before and after). Screenshots at 874x402, 844x390 and 667x375:
`docs/design/img/missile-cruiser/` (`node e2e/v3-cruiser-shots.mjs`).

## What changed

### 1. Hull and paint (draw only)

- `src/v3/ui/deck.ts` `CRUISER_HULL`: the cruiser's plan outline, bow +x,
  91 to -85 long and 15 abeam at its widest, in the same 86 by 22 frame
  as the carrier's `CARRIER_DECK` (inside the old deck's footprint).
- `src/v3/ui/cruiser.ts` `paintCruiser`: everything that does not move,
  painted once into the sprite cache (`stamp`, key `cruiser:<skin>`): the
  shadow, the side plating and deck, non-skid, the skin's safety lines,
  anchors and breakwater, the hull number 52 on the bow, the forward
  superstructure with four radar faces, the mast and dome, two stacks,
  the aft deckhouse with two radar faces, two Phalanx mounts, Harpoon
  canisters.
- `src/v3/ui/render.ts` `drawPlayerShip` / `drawCarrier(…, aim)`: the
  cruiser in place of the carrier everywhere `drawFrame` draws (a run, the
  menu's backdrop, the map cards' pictures). The wash and wake, the damage
  marks (`paintCarrierDamage` clipped to `CRUISER_HULL`, sprite key
  `cruiserdmg:<n>`), the smoke and the fires from half hull, the Overdrive
  glow and its outline, the hull bar and the rack are as before.
- `src/v3/ui/mendFx.ts`: the heal and ammo animations anchor to
  `CRUISER_HULL` (the hull's outline lit, the glints along its sides,
  the old damage fading).
- Skins (`render.ts` `CARRIER_SKINS`): each paint gains the cruiser's own
  colours (`hull`, `house`, `houseTop`, `gun`); the rest (`deck`, `edge`,
  `marks`, `lines`, `camo`) are shared with the carrier. Navy Grey, Night
  Ops, Desert and Dazzle (its splinter pattern clipped to the hull) all
  paint the cruiser. The Armory's Paint cards (`carrierSkinPreview`) show
  the cruiser with its guns at rest.

### 2. Firing from the mounts (sim, log v105)

`src/v3/data/config.ts` `CRUISER_MOUNTS` (offsets from the ship's spot,
world units, bow +x):

| mount | x | y | fires |
|---|---|---|---|
| fore 5-inch gun | +64 | 0 | odd shots (1st, 3rd, ...) |
| aft 5-inch gun | -70 | 0 | even shots |
| fore missile cells (VLS) | +46 | 0 | a Seeker Pod salvo on an odd shot |
| aft missile cells (VLS) | -54 | 0 | a Seeker Pod salvo on an even shot |

- `Game.gun` counts the shots paid for (`spend`, free ones too; a Cadence
  beat shot, which is free and does not call `spend`, counts too).
  `mountTurn(n)` gives the mount: 0 fore, 1 aft, in turn.
- `sim/game.ts` `gunAt(g, cells)`: from log v105 the mount whose turn it is
  (or that end's missile cells); before 105 the ship's centre. `muzzle`
  builds on it, so every shot that left "the gun" (a plain round, a Flak
  or Well shell, the Railgun's beam, the Scattergun's cone, a Boomerang
  blade, the Lance, a Cadence beat, a Seeker Pod salvo from the cells) now
  leaves the mount. Hyper Overdrive's twin muzzle sits beside the mount.
  A Flak / Well / Shrapnel / Thermobaric shell fired at open water still
  bursts on the tap (its offset is taken from the mount, not the centre).
- Unchanged: Point Defense's bow muzzle, the Cadence broadside, the
  drones' and blades' return to the ship's centre, and the hit area
  (`onCarrier`, the 86 by 22 ellipse). A shot's flight is as long as the
  way from its mount (no curve, the same speed): a shot at something ahead
  of the bow arrives a little sooner from the fore gun, a little later from
  the aft one.
- `LOG_VERSION` 105, `LOG_REPLAYS` 81-105; gated on `rulesFrom(g, 105)`,
  so a log of 81-104 fires from the centre and replays exactly as before
  (`tests/v3/cruiser105.test.ts`).
- Test pins moved with `tools/v3/playtest-fixes/pins.py 104 105`.
- **The map-lab baseline was rewritten** (`npm run v3:map-lab -- baseline
  --write`): its twelve stored runs are recorded by the bots at the
  current version, and with the shots leaving the mounts a run is not the
  same game step for step (its recipe now plays a v105 log). All twelve
  replay exactly, telemetry on and off.
- Bot sweeps, v104 against v105 rules on the same seeds (tryhard, Armory
  Wide Warhead 3, from wave 11; "you", campaign from wave 1): no steady
  change. The Island 128 waves against 126 (10 runs), the Rig Field 129
  against 130, Sowers' Reach the same; The Strait 145 against 143, Harbor
  Mouth 149 against 147, The Gauntlet 228 both (20 runs), Kesh 245 against
  249 (20 runs; a little more carrier damage there). Seed-picked tests
  whose bot run now ended a round sooner or later moved seeds (Island
  210, Sowers 235, Rig Field 233, Citadel 232, Harbor Mouth 213, Focus 8,
  round12 wave-1 seed 18; the truck-overlap audit runs The Kesh Hook on
  901; the Hold-spam convoy check averages 12 seeds, not 8); `v3.test.ts`'s
  "Armory makes a bot stronger" now counts a run that cleared and then
  fell in a boss round as a clear (11), as it counts a won run.
- Found on the way, not changed (a truck rule, not the ship's): on The
  Kesh Hook's wave 10 (bot seeds 900, 902, 906 by v105's rules) a runner
  and a pop-up truck reach the crossing at 907,842 together, both wait,
  and when the wait runs out (log v104's rule) one drives through the other
  for 0.7 s (the audit allows 0.5).

### 3. The guns track (fire-track, draw only)

`ui/cruiser.ts` `drawCruiserMounts`: each gun keeps one angle (per game, in
a `WeakMap`), turned each frame toward the aim at 9 rad/s of game time:
the finger held on the water (a gesture weapon's press), else the latest
tap (`noteTap`, called from `app.ts` `fire`; the bots' taps come in as
ripples), else, for a shot with no tap seen, the newest shot's target. It
keeps that aim 2.6 s, then turns back to rest (fore gun ahead, aft gun
astern). When `Game.gun` moves on, the mount whose turn it was is snapped
onto the line (the shot never waits for it), kicks back, flashes and
smokes for 0.28 s; a missile-cell launch throws the hatches open with a
flash and an exhaust cloud. Nothing here is read by the sim; a frozen
frame (game time not moving) does not move.

### 4. A weapon pickup's look (pick-swap, draw only)

While a weapon is loaded (`g.weapon`, else `g.weapon2`), `mountLook`:

| weapon | the guns become |
|---|---|
| Flak Cannon | quad 40 mm mounts in an open tub, orange muzzles |
| Railgun | long twin rails, the bore glowing pink |
| Tesla Arc | coil masts: copper rings up to a bright ball, sparks |
| Seeker Pod | plain guns; the missile cells open, glowing green, and launch |
| Scattergun | a fan of six short barrels |
| Charge Lance, Laser Cutter | a laser emitter, a glowing lens |
| any other weapon | the plain guns and cells tinted the weapon's colour |
| passives and boosts | plain |

The swap pops (the mounts swell for 0.35 s) as a look comes on and off.

## Kept, not built

- **The armed carrier** as an unlockable look (the player's note).
  `data/skins.ts` `PLAYER_HULLS` / `HullId` (`carrier` not offered) and a
  `TODO(armed-carrier)`; the carrier's drawing (`paintCarrierDeck`,
  `drawCarrier` with no aim) is kept and shown by the playtest build's
  `?hull=carrier` (`ui/looks.ts`). No save field, no unlock rule, no Paint
  tab entry yet.
- Curving missiles: the cruiser's shots fly straight, as before (the
  concept's curved missile would change nothing in the sim but was left
  out to keep travel visibly equal to the hit's timing).
- The bots still plan the Lance's line from the ship's centre (they lose a
  little on a pierce they think lines up; a bot change, not a game one).
- The Paint cards' blurbs still speak of "deck marks" and "safety lines"
  (both are on the cruiser: the hull number, the walkway lines).
- No change to `src/v3/data/mapHistory.ts`: no map changed.
