# V3 notifications: categories, tips, new enemies

The player's text review, round 1 (wave1-tip, weapon-drop, encounter-callout,
raid-swarm, debut-drone, debut-ballistic) asked for a bigger overhaul of the
in-run notifications. This round sorts every call-out into a category with
its own icon and colour, moves the tips to the middle of the field, cuts a
new enemy's card to its name, and removes the raid warnings and the
encounters' premises. Presentation only: no sim, balance or log change
(LOG_VERSION unchanged; a tip's slow motion changes how many sim steps run
per real second, never the steps, so play logs and replays are untouched).

Code: `src/v3/ui/alerts.ts` (the corner stack, `CATEGORY`), `src/v3/ui/tips.ts`
(the tip card and queue), `src/v3/ui/app.ts` (`drainEvents`, `showTip`,
`drawTipGlow`). Tests: `tests/v3/notifications.test.ts`, `e2e/v3-notify.mjs`.

## Categories

| Category | Icon | Colour | Where | Call-outs: All / Essential / Off |
| --- | --- | --- | --- | --- |
| **New player tip** | light bulb | gold `255,209,102` | across the middle of the field, with an X | shown / – / – |
| **New enemy** | crosshair | orange `255,128,77` | corner stack, title in orange | shown / shown / – |
| **Boss** | crown | violet `214,140,255` | corner stack, title in violet | shown / shown / – |
| **Weapon** | lightning bolt | cyan `127,233,255` | corner stack | shown / one line / – |
| **Alarm** | warning sign | red `255,77,61` | corner stack, red card | shown / shown / shown |
| **Status** | info (a wave: flag; a note: pen; a rating: star; a replay: play) | slate `159,179,189` | corner stack | shown / – (an answer to the player's own tap: one line) / – |

The bulb, crosshair, crown, bolt and warning sign each belong to one category
only. Settings → Call-outs reads: All "Every notice: new player tips, new
enemies, waves and weapons."; Essential "New enemies, the boss, weapons and
the last ship. No tips."; Off "None, except the last-ship alarm."
A type hidden by the setting is not used up: switched back to All, the
player still meets it.

## New player tips

![Wave 1's tip, the ring on an incoming threat](img/notify-overhaul/a-wave1-tip-874x402.png)
![The weapon drop's tip, the ring on the drop](img/notify-overhaul/b-weapon-drop-tip-874x402.png)

- One card at a time, centred on the battlefield, "NEW PLAYER TIP" over a
  short title and one line, an X on the right (36 px, 44 px to tap).
- Taps go through the card to the water: only the X takes a tap, and the X's
  tap never fires a shot.
- A tip can point at its target: a gold ring breathes round it (a threat, a
  drop, the radar tower, a red shot, the ship carrying a stored drop). If
  the target sits under the card, the card stands above or below it
  instead (chosen once, it does not chase the target).
- It goes the moment the player does what it asks (the first shot; the drop
  taken), at the X, or after its time (6 s for a tip that only says
  something; up to 18 s for one that asks for a tap). A wave ending clears it.
- **Slow motion, not a pause.** A tip that asks for a tap (wave 1's, the
  first weapon drop's) eases the game to 35% speed for about 2 s once its
  target is on the field (0.3 s in, 2.2 s held, 0.3 s out), then back to full
  speed with the tip still up. Never while a bot plays, never in a replay.
  Pausing (the pause menu) stops the tip's clock.
- Each tip shows once a save (`platform/seen.ts`; Settings → Show tips
  again brings them back), only at Call-outs: All.

Every tip:

| When | Title | Line | Ring on | Gone when |
| --- | --- | --- | --- | --- |
| Wave 1 of the first campaign run on the Strait | Tap a threat to shoot it down | Hold to keep firing. | one incoming threat | the first shot (slow motion) |
| The first weapon drop | Tap the weapon drop | Your gun fires that weapon for 15 s. | the drop | it is taken or floats off (slow motion) |
| The first Time Warp / Shield / Full Steam / Star Shell / Nuke | Tap the Time Warp (…) | what it does, one line | the pickup | it is taken or floats off |
| A map's first wave, first time (14 maps) | The Hook, Supertanker, Single file, Lock gates, Shore battery, Mines, Oil rigs, Night, Dreadnought Pass, Attack boats, The long river, Two-way traffic, The tide, The Citadel | the map's idea, one line | – | 6 s |
| The radar tower first locks on | Your radar tower | Drones and missiles in its sweep are slowed. Missiles will go for it. | the tower | 6 s |
| The first red shot | Red shots can't be stopped | Hit the launcher instead. | the shot | 6 s |
| A drop could first be stored (Supply Tanker) | Hold a weapon drop to store it | The next cargo ship carries it. Tap that ship to fire it. | the drop | a drop stored, or 9 s |
| The first drop stored is aboard | Tap the ship with the gold crate | It fires the stored drop. If the ship sinks, the drop is lost. | that ship | the drop fired, or 9 s |

## New enemy

![A New enemy card](img/notify-overhaul/c-new-enemy-874x402.png)

"NEW ENEMY · Attack drone", "NEW ENEMY · Ballistic missile": the name only,
the first time the player sees each enemy or launcher (once a save; a Test
Lab map card always shows its own new enemies, rule m-enemy). A chapter 2+
enemy keeps its chapter under the name (rule m-debut-tag): "NEW ENEMY ·
Attack helicopter" / "New on The Narrows". Launchers: "NEW ENEMY ·
Submarine", "NEW ENEMY · Missile truck", "NEW ENEMY · Shore runner".

## Every other remaining call-out

| Category | Title | Line |
| --- | --- | --- |
| Status | WAVE *n* | – |
| Status | RADAR HIT | *n* more hits and it is lost. |
| Status | RADAR LOST | No more tracking this run. |
| Status | BATTERY KNOCKED OUT | Back in a few seconds. |
| Status | LIGHTHOUSE OUT | Dark for *n* seconds. |
| Status | LIGHTHOUSE HIT | One more shell puts it out. |
| Status | LIGHTHOUSE RELIT | – |
| Status | NOTE SAVED / VOLLEY RATED / YOU HAVE CONTROL / BOT HAS CONTROL / REPLAY / a command's name (Hold) | the answer to the player's tap |
| Status | Full game restored / No purchase found (menu, any setting) | – |
| Weapon | RAILGUN · 15s (first time each weapon is loaded) | how to fire it (Supply Run: none; "Tap the crates you want" was obvious) |
| Weapon | WILD CARD + *weapon* · *n*s | Each tap is a random weapon; … |
| Boss | DREADNOUGHT INBOUND | – |
| Boss | SHIP LIVES RESET | Every ship back for the boss rounds. |
| Alarm | LAST SHIP | One more loss and the convoy is lost. |
| Alarm | CARRIER CRITICAL | One more hit could sink the carrier. |

The boss rounds and special events keep their own card in the middle of the
field (`showEventCard`, unchanged).

## Removed

- **Raid warnings**: SWARM / BARRAGE / VOLLEY / AIR STRIKE INBOUND (and their
  ×2, ×3). The player: "I think we have enough visual warnings". The raid's
  bases still ring in its colour and the siren (`raid.warning`, `raid.next`)
  still sounds; only the card is gone.
- **Encounter premises**: "ENCOUNTER: RANGING SHOTS" with its premise (every
  run with authored encounters), and the shorter encounter call-out of the
  `callouts=1` versions. The player: "ain't no one reading all that ... we
  don't display ... how they're attacking". A new type an encounter brings
  gets its New enemy card from its debut instead.
- **A new enemy's description line** ("Slow, in swarms. Tap each one, or
  hold on the swarm.", every enemy's and launcher's, the spotter beacon's).
- **SUPERTANKER UNDER WAY**: it said what the Behemoth Run's own map tip says
  at wave 1.
- The dreadnought's how-to line, wave 1's card's tip line (now the tip), and Supply Run's "Tap the crates you want" when it is loaded.

## Mid-run

![Mid wave 2: nothing over the game](img/notify-overhaul/d-mid-run-874x402.png)

Shots at 844x390 and 667x375 are beside these in `img/notify-overhaul/`.
