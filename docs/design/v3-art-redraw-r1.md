# V3 art redraw, round 1

The player's marks from art swipe review round 1 are saved in
`tools/v3/art-review/round1/marks.json`. Seven assets were marked FIX; three
were GOOD and are unchanged (enemy-missile, player-shot, weapon-pickup). The
player's general comment on drones ("they kinda look like tiny paper
airplanes") is answered for every common drone kind too.

Render only: no sim change, no hitbox or size change (each sprite keeps the
footprint of the shape it replaces), the same meaning colours (enemy red, the
Rocket Truck's red cab and target outline, the armored drone's plate cue and
its plate bar, the warning and telegraph colours), and the same log version.

## How it is drawn

- `src/v3/ui/art.ts`: a sprite cache. A unit's fixed detail is painted once
  into an offscreen canvas at the frame's pixel scale (rounded up to a
  quarter step) and stamped with one `drawImage` per frame, so the added
  detail costs no more per frame than the old flat shapes. Rotors, props,
  the launcher's raise, the shield and every ring or flash are still drawn
  live on top. Without a DOM (unit tests) it paints directly.
  `setSprites(false)` turns the cache off (to compare).
- `src/v3/ui/drones.ts`: the drone bodies (attack drone, mini-drone,
  mothership, guard drone, armored drone). They replace `deltaWing`.
- The carrier's colours are one `CarrierSkin` (`CARRIER_SKINS` in
  `render.ts`); the sprite cache keys on the skin's id, so a skin later is a
  new entry there and a way to choose it.

## Per asset

Before / after images (640 x 640 close crops, and 16:9 phone context shots)
are in `tools/v3/art-review/round1/redraw/before/` and `.../after/`, made by
`tools/v3/art-review/render.mjs` (unchanged) on the base build and on this
build. The drones have no entry there, so
`tools/v3/art-review/round1/redraw/drones.mjs` takes their close-ups the same
way (`close/drone-<kind>.png`, and `close/drones.png`, all the kinds side by
side at phone scale).

| Asset | The player's note | What changed | Before / after |
| --- | --- | --- | --- |
| Cargo ship (`render.ts` `paintFreighter`) | "needs just a little more detail and variety between ships" | 24 looks from the ship's id: the hull paint (five), the line's funnel colours, five or six bays of containers four rows across, mostly in the line's own colour (how much varies) with the rest mixed, now and then an empty row; some ships half loaded (forward bays bare); deck cranes on some. On all: a raked bow, a forecastle with windlass and foremast, a breakwater, a white house aft with bridge wings, windows and funnel, the far side shaded. The tanker (VIP) is unchanged. | `close/cargo-ship.png`, `context/cargo-ship.jpg` |
| Carrier (`render.ts` `paintCarrierDeck`) | "resemble a US modern aircraft carrier"; skins later | A Nimitz-style flight deck: the angled landing area canted to port on its sponson (worn darker, edge lines, dashed centreline, four arresting wires, tyre marks), two bow and two waist catapults with blast deflectors, three deck-edge lifts to starboard and one to port, the island to starboard with its shadow, bridge windows, mast and radar domes, parked strike fighters (folded wings) off the bow and aft, a helicopter on its spot, a yellow safety line. The overdrive glow and outline, the HP bar and the ammo rack are as before. All colours from `CARRIER_SKINS.navy`. | `close/carrier.png`, `context/carrier.jpg` |
| Attack helicopter (`foes.ts` `paintHind`) | "an old soviet style attack helicopter" | A Mi-24 Hind from above in the enemy's dark red with darker camouflage: a long slim body, the stepped tandem canopies (gunner's bubble ahead of the pilot's), the chin gun, twin engines on top with intakes and exhausts, stub wings with two rocket pods a side and launch rails at the tips, a tail boom with its tailplane and a red star, the tail rotor (a blurred bar) and a five-blade main rotor. The shadow is now its silhouette. | `close/attack-heli.png`, `context/attack-heli.jpg` |
| Torpedo sub (`foes.ts` `paintSub`) | "make it more clear it is a slim modern attack submarine" | A slim hull just under the water (soft halo at its edge), a round bow and a long parallel body tapering to a pump-jet; the sail with its dive planes under the periscope; stern planes; a light line along the spine, hatches, the missile tubes forward; a faint wake and churn astern. The periscope, its red glint and its V wake are as before; a boss sub is still dark red with its pulsing red bands. | `close/torpedo-sub.png`, `context/torpedo-sub.jpg` |
| Armored drone (`foes.ts` `drawArmored`, `drones.ts` `drawArmoredBody`) | "the front could be more like a shield bubble, only protecting the front"; drones like paper airplanes | The shield is now a glassy bubble over the nose: a dome out to exactly the arc the sim checks (FOE.armored.front either side) and no further back, its rim the plate (one bright segment per hit left, spent ones dim), a highlight on the glass, the humming energy rim and the deflection flash and sparks as before; the plate bar is unchanged. The body is a heavy plated drone: a wedge nose, plate seams and rivets, chunky wings, twin canted fins, a pusher prop. The banking window (yellow flank, tail ring) is unchanged. | `close/armored-drone.png`, `context/armored-drone.jpg` |
| Rocket truck (`foes.ts` `paintGrad`) | "an old soviet rocket truck" | A BM-21 Grad: a 6x6 Ural chassis in olive drab (one axle under the bonnet, two at the back), the long bonnet and cab in red (the red roof that says it can be shot), the windscreen, a roof hatch, a spare wheel and stowage on the bed, a turntable and the pack of forty tubes. As it raises the pack's top shortens and the muzzle face comes into view (one to four rows of ten); firing, the muzzles glow. The raise ring, target outline, mark line and HP pips are as before. | `close/rocket-truck.png`, `context/rocket-truck.jpg` |
| Stealth bomber (`foes.ts` `paintB2`) | "just needs a bit more detail too, plan on top" | The B-2 seen from above: the raised centre body, four cockpit windows, the engine humps with saw-tooth intakes, the exhaust trenches set into the top of the wing (a warm glint), panel lines inside the leading edges, hinge lines for the elevons, split rudders and beaver tail, the far half a shade darker. Same planform and shadow. | `close/stealth-bomber.png`, `context/stealth-bomber.jpg` |

### The drones (the player's general comment)

| Kind | Before | After |
| --- | --- | --- |
| Attack drone (`drawAttackDrone`) | a cream delta | a Shahed-style loitering munition: a cropped delta wing, a tube fuselage with a dark warhead nose, wingtip fins, elevons, a pusher prop |
| Mini-drone (`drawMiniDrone`) | a small pale-green delta | a Switchblade-style tube with two pairs of wings, a seeker in the nose, a prop |
| Mothership (`drawMotherDrone`) | a big green delta | a twin-boom carrier drone: a long straight wing with four mini-drones hung under it, a pod with a sensor ball, booms and tailplane, a pusher prop |
| Guard drone (`drawGuardDrone`) | a tiny yellow delta | a ducted fan: a yellow ring round a turning rotor, a sensor nose, tail vanes |
| Sprinter | an orange dart | the same dart with a jet body, seeker and nozzle |
| Scavenger | a quadcopter | unchanged (already not a delta) |

Images: `close/drone-drone.png`, `close/drone-minidrone.png`,
`close/drone-mothership.png`, `close/drone-guard.png`,
`close/drone-sprinter.png`, `close/drone-scavenger.png`, `close/drones.png`
(in both `before/` and `after/`).

## Not done

- Carrier skins themselves (the player: for the final build). Only the
  palette structure is in place.
