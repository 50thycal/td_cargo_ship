# V3 art redraw, round 3

The player's marks from art swipe review round 3 (40 assets) are saved in
`tools/v3/art-review/round3/marks.json`: ten FIX, thirty good. This round
redraws all ten, the same way as rounds 1 and 2
(`docs/design/v3-art-redraw-r1.md`, `v3-art-redraw-r2.md`): render and UI
only, no sim change, no balance, encounter or log-version change, the same
footprints and meaning colours (your pale blue, cyan and mint; the enemy's
red). Fixed detail is painted once into the sprite cache (`ui/art.ts`
`stamp`) and stamped each frame; what moves is drawn live on top.

## Where it is drawn

- `src/v3/ui/art3.ts` (new): `paintB52`, `paintScreenDrone`, `paintTorpedo`,
  `paintLaunchSub`, `paintMissileTruck`, `paintRadarPost` + `radarArray`,
  `paintShipDamage` + `shipHitSpots`, `paintCarrierDamage` + `CARRIER_HITS`,
  and `flame` (a fire of three tongues leaning downwind).
- `src/v3/ui/render.ts`: `drawPassives` (drones, bombers), `drawShip` (the
  damage, smoke and fire), `drawCarrier` (the damage, smoke and fire),
  `drawShipSink` (a cargo ship's 'sink' fx, r 34; a sub's keeps the old
  look). The sinking draws the ship that went down: `seeShip` keeps each
  ship's last drawn place, heading and look (render-side, like the trucks'
  dust).
- `src/v3/ui/foes.ts` `drawTorpedo`, `src/v3/ui/vectors.ts` `drawSub` and
  `drawTruck`, `src/v3/ui/features.ts` `drawPosts` (radar).
- `src/v3/ui/app.ts` `cardKindChip` + `style.css` `.v3-card-kind`: the card's
  kind on every weapon card in the draft (ACTIVE, AUTO, BOOST: the game's
  own categories, `data/roster.ts` `CAT_LABEL`) and UPGRADE on every Armory
  card; a pill in the picture's lower-left corner, clear of "vs ..." and
  NEW. `e2e/v3.mjs` checks it on the draft and on the Armory at 667 x 375,
  844 x 390 and 874 x 402.
- `tools/v3/art-review/render.mjs`: `ROUND=r3fix`, the ten as round 3 shot
  them (the sinking 1.2 s in, `SINK_AGE` for another moment) and three more
  frames (the low-hull carrier in Night Ops, the carrier at half hull, a
  ship after one hit).

## Per asset

The review page is `tools/v3/art-review/redraw4/` (round 14, not
published): before (round 3's close shots), after and in play, plus the
three extra frames and the cards at 667 x 375 (`redraw4/cards/`: the draft
and the Armory at each phone size). Its manifest is written by hand from
the render's (rerunning `render.mjs` into it resets the words).

| Asset | The player's note | What changed |
| --- | --- | --- |
| Bomber Wing | "Def needs some more work and details" | A B-52 in your pale blue: swept wings, four twin-engine pods (heat behind each), drop tanks, roundels, glazed nose, fin edge-on with the tail gun, panel lines; the bomb bay opens over its target. |
| Cargo Ship, Damaged | "Show more physical damage to the cargo ship" | Damage on the hull by hit points lost: soot, burnt and toppled containers, holes with the plating curled back, a side breach and dented rail; on its last hit point fire at every hole, black smoke off each, the sea lapping its low side. |
| Cargo Ship Sinking | (no note) | The ship goes down: blast, fire and black smoke, it lists (red bottom showing) and settles by the stern under the closing sea, containers and wreckage float off, an oil slick with sheen, foam and bubbles. |
| Carrier, Hull Low | "Looks good but add more detail for the carrier to actually look damaged too" | One more hit on the deck per fifth of the hull gone (up to five): soot, holes with embers, debris, a lifted deck plate; smoke off each, fire from under half. Reads on Navy Grey and Night Ops. |
| Draft Card | "So for the cards in general we should have label somewhere that says if this is a auto active or boost weapon" | ACTIVE / AUTO / BOOST pill on every weapon card (colour and glyph per kind), UPGRADE on Armory cards. |
| Drone Screen | "Give this little drone more details" | A delta-wing loitering drone in your cyan: seeker, canards, warhead band, winglets with nav lights, roundels, a turning pusher prop, a trail and a shadow. |
| Launch Submarine | (no note) | A missile boat: hull with stern planes and rudder, tiles, the sail with planes, masts and a red star, a missile deck with eight hatches that open and glow as it fires, the sea washing over its ends. |
| Missile Truck | (no note) | An 8x8 launcher: four axles, twin cabs round the missile's nose, engine deck, erector rails, stowage, camouflage; the missile lies on the bed, then stands on its erector with jacks down. |
| Radar Post | (no note) | A station in the shore battery's look: sandbags, a pad, shelter, generator, cables, a lattice mast with a blinking light, and the planar array turning with the sweep. |
| Torpedo | (no note) | A steel torpedo under the water: seeker nose, red warhead band, fins, spinning props; a churned wake with bubbles. Bow wave and red ring kept. |
