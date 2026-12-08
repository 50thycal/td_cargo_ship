# V3 art redraw, round 2

The player's marks from art swipe review round 2 (40 assets) are saved in
`tools/v3/art-review/round2/marks.json`, with the two reference photos the
player attached in `tools/v3/art-review/round2/refs/` (`missile-bomber.jpg`:
H-6 bombers; `strike-jet.jpg`: a J-20). Fifteen were marked FIX. This round
redraws eleven of them. Not here: the attack drone and the mothership (the
player is reworking the drones in another session; `ui/drones.ts` is
untouched), the heavy missile (concepts handled separately) and the
incendiary missile's note about showing the enemy's heal (the health-bar
concepts, separate).

The same approach as round 1 (`docs/design/v3-art-redraw-r1.md`): render
only, no sim change, no hitbox or footprint change (each sprite sits inside
the shape it replaces), the same meaning colours (enemy red markings, the
player's pale blue and blue roundels, the repair green cross, the stash gold,
the HP bars untouched), the same log version. Fixed detail is painted once
into the sprite cache (`ui/art.ts` `stamp`) and stamped each frame; what moves
is drawn live on top (props and rotors, the destroyer's gun, engine glows,
the tender's radar, beacon and welding, muzzle flashes).

## Where it is drawn

- `src/v3/ui/planes.ts` (new): `paintJ20`, `paintH6`, `paintHornet`,
  `paintC130`, `paintPredator`, `paintStealthJet`, and `propDisc` (a turning
  prop seen from above with a touch of tilt: a blur disc, the blades and a
  ghost of each trailing them).
- `src/v3/ui/hulls.ts` (new): `paintDestroyer` + `destroyerGun`,
  `paintSupertanker`, `paintTender` + `tenderLive`.
- `src/v3/ui/vectors.ts`: `drawPlane` (enemy strike jet and bomber) and
  `drawAlly` (Air Strike) stamp the new airframes; the old `airframe` shape
  is gone.
- `src/v3/ui/render.ts`: `drawCargoPlane`, `drawEscort`, `drawShip` (the
  supertanker; a ship carrying a stash gets the supply-ship look,
  `supplyDeck`), `drawStash` (the crate).
- `src/v3/ui/foes.ts`: `drawStealthJet`, `drawSpotter`, `drawTender`,
  `drawScavenger` (+ `paintScavenger`, `scavRotor`).
- `tools/v3/art-review/render.mjs`: one small addition, `SHIFT_T` (moves
  only the draw clock on before the shots) to take a second frame of an
  animation.

## Per asset

Before / after close crops (640 x 640) and phone context shots are in
`tools/v3/art-review/round2/redraw/before/` and `.../after/`
(`close/<id>.png`, `context/<id>.jpg`), made by `render.mjs` with `ROUND=2`
on the base build and on this build. The review page is
`tools/v3/art-review/redraw3/` (not published here).

| Asset | The player's note | What changed | Before / after |
| --- | --- | --- | --- |
| Strike Jet (enemy; `vectors.ts` `drawPlane`, `planes.ts` `paintJ20`) | "Can def make this more detailed i say go for a modern looking fighter jet" (+ J-20 photo) | A J-20 from above: a long nose, canards just ahead of a big delta, twin canted all-moving fins with red tips, the DSI bumps, two nozzles (each glowing), a gold-tinted canopy, panel lines (flaperons, leading-edge flaps, bay doors), the far half shaded, red stars on the wings. Dark grey with a light outline. | `close/strike-jet.png` |
| Missile Bomber (enemy; `paintH6`) | "Needs update just like enemy jet" (+ H-6 photos) | An H-6: a long slim body, swept wings, the two engines at the wing roots (intakes, exhaust cans, each glowing), the tall fin and swept tailplane, the main-gear pods past the trailing edge, a radome and cockpit glazing, a tail turret, four missiles hung under the wings (white, dark seekers, red bands, fins). Light grey with red stars. | `close/missile-bomber.png` |
| Stealth Strafer (enemy; `foes.ts` `drawStealthJet`, `paintStealthJet`) | "Just in needs in a in window in on the front and a little more details" | Same planform. A faceted canopy window forward (blue glass, frames, a bright glint), the spine's two facets, the far facets darker, louvred intakes, exhaust slots with a warm glint, saw-tooth bay edges, a dull red star on each wing. | `close/stealth-strafer.png` |
| Spotter Plane (enemy; `drawSpotter`, `paintPredator`) | "Make it look like a traditional uv with the prop" | An MQ-1-style UAV: the satcom bulge over the nose, a long thin straight wing with a lit leading edge and flaperons, an inverted-V tail, the engine bay's louvres, the red-eyed sensor ball under the chin, red tips; the pusher prop turns at the tail every frame (`propDisc`, three blades). Its shadow is its silhouette. | `close/spotter-plane.png` |
| Scavenger Drone (enemy; `drawScavenger`) | "Just needs a littleImore detail on the body and rotars" | Carbon arms with a lit edge, motor pods, amber prop guards, nav lights (red, green, white), a chamfered amber shell with a lid, screws, cooling slots, a battery with a warning stripe, a GPS puck and antenna, the gimbal with its red eye; each rotor a blur disc with two tapered blades (ghosts trailing) and a hub cap. The claw has steel tips. The ring and padlock are unchanged. | `close/scavenger-drone.png` |
| Repair Ship (enemy; `drawTender`, `hulls.ts` `paintTender`) | "Needs a lot more detail to look like a higher quality ship that repairs the enemy" | A repair tender: the bridge forward (windows, wings), a radar turning on the mast and an amber work beacon blinking, two red-banded funnels, a plated work deck with the green cross on a repair pad, a pedestal crane swung over it with its hook, a gantry over the stern where it welds while it is stopped (a blue-white arc and sparks), a spare screw, crates and hose reels, fenders over the side. Wake as before. | `close/repair-ship.png` |
| Air Strike jet (yours; `drawAlly`, `paintHornet`) | "Could use more detail like the other planes but make sure it follows the style if the players planes and not the enemesys" | A Super Hornet in your pale blue with white outline: leading-edge extensions, trapezoid wings with wingtip missiles, twin canted tails with blue tips, a centreline tank, a blue canopy, blue star roundels and a blue nose band, panel lines, two afterburners flickering. No enemy red on it. | `close/airstrike-jet.png` |
| Frigate Escort (yours; `drawEscort`, `paintDestroyer`) | "Needs a lot more detail and look like a modern destroyer" | An Arleigh Burke-style destroyer in the same footprint and steel outline: the forecastle with anchor chains and breakwater, the 5-inch gun (a faceted mount, still turning to its last target), 32 missile cells forward and 16 aft, the angular superstructure with radar faces on its forward corners, the bridge windows and wings, the close-in weapons fore and aft, a tripod mast, two angular stacks, boats and crossed Harpoon canisters, the hangar and a helo deck with its circle and lines, the hull number, the raised blocks' shadows. | `close/frigate-escort.png` |
| Supertanker (yours; `drawShip` vip, `paintSupertanker`) | "Make it look more like a modern  oil tanker" | A modern crude carrier: a blunt bow, the red cargo deck with six tank pairs and their hatches, the cargo pipelines and the vapour line, a catwalk from the house to the forecastle, the midship manifold with valves and a hose crane either side, a store house and foremast, the forecastle with windlasses and bitts, the white house aft with bridge wings, windows and the funnel, and the orange free-fall lifeboat at the stern. HP bar and smoke unchanged. | `close/supertanker.png` |
| Supply Tanker (yours; `drawShip` stash, `supplyDeck`; `drawStash`) | "Just upgrade the look of this cargo ship with  the new t update" | The ship carrying a stored drop now has a look of its own in the round-1 style: the new hull, forecastle and white house, a gold band along the rail and a gold funnel, product tanks under domes forward, a gold-rimmed hold amidships with cranes. The gold crate stays (icon, name, tap ring, guard pip as before) but is a little smaller (34 to 28 px, still wider than the ship) so the ship shows fore and aft; it has a shadow on the deck, a shaded side, corner brackets and straps. | `close/supply-tanker.png` |
| Supply Run cargo plane (`drawCargoPlane`, `paintC130`) | "Can the props on the plane have animations to make it look spinning" | Each of the four props is a blur disc with four blades going round every frame (ghosts trailing each blade); the C-130 got nacelles with exhaust stains, fuel tanks, flap and aileron lines, frames, the cargo ramp, a cockpit and radome, blue roundels. Checked with two frames (`SHIFT_T=0.037`): the blades move. | `close/cargo-plane-drop.png` |

## Not done

- The attack drone, mothership, heavy missile and the enemy-heal note (see
  above): other sessions.
