# Concept round, 2026-12-08: enemy health bars, heavy missile, carrier skins

> **Picked and built:** hit ring, boosted heavy rocket, Night Ops unlocked by
> clearing chapter 1. See [Picked (Dec 8)](#picked-dec-8) at the end; the
> toggles below are gone (but `?hp=pips` and `?skin=`).

Three concept sets for the player to choose from. Each is a working,
render-only prototype behind a URL toggle (playtest builds only; the store
and web beta always draw the default). With no toggle the game looks exactly
as before.

| Topic | Toggle | Code |
|---|---|---|
| Enemy health bars | `?hp=a`, `?hp=b`, `?hp=c` | `src/v3/ui/hpLooks.ts` (via `hpPips` in `render.ts`, the boats' `hpBar`, the armoured drone's plate) |
| Heavy cruise missile | `?heavy=a`, `?heavy=b`, `?heavy=c` | `src/v3/ui/heavyLooks.ts` (the `heavy` case in `render.ts` `drawThreat`) |
| Carrier skins | `?skin=night`, `?skin=desert`, `?skin=dazzle` | `CARRIER_SKINS` in `src/v3/ui/render.ts` |

The toggles are read once from the page URL in `src/v3/ui/looks.ts` and can be
combined, e.g. `v3.html?hp=b&heavy=a&skin=dazzle`. Nothing in the sim reads
them.

Pictures (a 640×640 close-up and a 1280×720 in-play crop per concept, plus the
current look) and the page data are in `tools/v3/concepts/dec8/`
(`concepts.json`). Re-render with
`npx vite build && npx vite preview --port 4191 &` then
`node tools/v3/concepts/dec8/render.mjs`.

## A. Enemy health bars

The player: *"We need a better way to show the enemy health bars as it is just
covering up the artwork. Come up with 3 concepts to improve this and show that
detail in a more creative and interesting way."*

Today every multi-hit enemy has a row of red pips in a black box above it
(`hpPips`), and the armoured drone a blue plate row above that.

- **hp-a, Battle damage.** No bar. Each hit leaves a glowing scorch mark on the
  enemy; a smoke trail streams off it, thicker and darker as it weakens; on its
  last hit it burns and throws sparks. The armoured drone's plate is read off
  its shield dome (its rim already loses a segment per plate hit).
  *Trade-off:* the most creative and nothing covers the art, but it shows how
  hurt, not exactly how many hits are left.
- **hp-b, Hit ring.** No bar. A thin ring of segments round the enemy (one per
  hit, plate segments first in blue) pops up when it is hit, the segment just
  lost flashing white, and fades out after about 2 s. An enemy on its last hit
  keeps a dim pulsing ring. *Trade-off:* exact count when you need it, but an
  untouched enemy shows nothing.
- **hp-c, Under-strip.** The pips, smaller and quieter, moved under the enemy:
  faint while untouched, full strength once hurt, the lost pip flashing white,
  spent pips hollow. One- and two-hit enemies show nothing at full health.
  *Trade-off:* always exact, but still a bar.

All three: the Dreadnought's boss bar and its turrets' counts are unchanged
(see `context/hp-boss-b.jpg`); oil rigs, the Citadel and the siege battery's
gun pit keep their own counts. Draw cost is a few arcs or rects per enemy (a),
one ring (b) or one strip (c); hp-a uses one small gradient per scorch mark.

## B. Heavy cruise missile

The player: *"I've always thought this is weird looking; come up with three
concepts I could review that will more closely match a large, heavy-hitting,
slow object."*

Today it is the generic flat missile (`missile()`), 64×17, olive-grey with a tan
nose. The concepts keep that footprint (about 70 long), the hitbox (sim
untouched) and the enemy colours, and add shading and a shadow on the water.

- **heavy-a, Turbofan cruise missile** (Tomahawk / Kh-55): a long tube, short
  wings, cross tail fins, an air scoop, a small jet glow and a long grey smoke
  trail.
- **heavy-b, Glide bomb**: a fat bomb on long straight wings, boxed tail fins,
  two red warhead bands, wingtip vapour, no motor.
- **heavy-c, Boosted heavy rocket**: a chunky banded core with two strap-on
  boosters, three fires and a thick dark plume.

## C. Carrier skins

The player: *"Are we still going to make skins for the carrier so the player
can customize?"* Yes, the carrier's paint has come from one `CARRIER_SKINS`
entry since art round 1. Three examples were added (pure paint, sprite cached
per skin):

- **skin-a, Night Ops**: dark charcoal, blue markings, red safety lines.
- **skin-b, Desert**: tan deck, sand island, brown lines.
- **skin-c, Dazzle**: black/white/grey dazzle slabs (a new optional `camo`
  field on a skin: polygons painted under the markings).

No unlock or economy was built: that is a question for the player.

## Questions for the player

- `c8-skin-unlock`: how should a player get skins? (Unlocked by clearing
  chapters / Bought with scrap in the Armory / Store purchases after the web
  launch / All free in Settings)
- `c8-hp-bosses`: apply the new health look to every enemy, or keep the current
  pips (bars) for bosses?

## After the review

Build the chosen ones for real: make the chosen hp look the default (and drop
the others), replace the heavy missile's draw, and wire skins into whatever
unlock the player picks. Remove `ui/looks.ts` toggles that are no longer
needed.

## Picked (Dec 8)

The player's marks (concept review page, saved in
`tools/v3/concepts/dec8/marks.json`): **hp-b** Hit ring, **heavy-c** Boosted
heavy rocket and **skin-a** Night Ops; `c8-hp-bosses` → *Every enemy, bosses
keep their big bar*; `c8-skin-unlock` → *Unlocked by clearing chapters*.
Built for real, render and UI only (no sim or log change), in every build
(playtest, store, web beta):

- **Hit ring is the enemy health look.** `src/v3/ui/hitRing.ts` (was
  `hpLooks.ts`; Battle damage and Under-strip are gone). Every enemy that drew
  pips (`hpPips` with its threat), the boats' bar and the armoured drone's
  plate draw the ring: nothing until a hit, then the ring pops up (the lost
  segment flashing white, plate segments first in blue) and fades by about
  2 s. Readability: an enemy on its last hit keeps the ring on at 75-100 %
  with a full red circle and its one segment lit, so a 1-of-8 heavy reads as
  nearly down at phone scale (`after-hp-last.jpg`). Bosses keep their own
  counts: the Dreadnought's bar and turret counts, the Citadel, the oil
  rigs, and the siege battery (its gun and its pit keep the pips: a ring
  would sit on its timer ring). The old pips stay only behind the playtest
  build's `?hp=pips`, for comparison.
- **The heavy cruise missile is the boosted heavy rocket.**
  `src/v3/ui/heavyMissile.ts` (was `heavyLooks.ts`; the turbofan and glide
  bomb are gone), drawn by the `heavy` case in `render.ts` `drawThreat`. The
  `?heavy=` toggle is gone.
- **Carrier skins, unlocked by clearing chapters.** `src/v3/data/skins.ts`:
  Navy Grey (always) and Night Ops, unlocked once every chapter 1 map is
  cleared (the log v102 clear: wave 10 survived; read from
  `progress.cleared`). The pick is saved in progress (`skin`, with
  `skinsSeen` for the notice) by `chooseSkin` in `platform/save.ts`, and
  `carrierSkinOf` gives the skin a run wears (a locked or unknown one wears
  the default). The picker is a **Paint** tab in the Armory, after Gun, Hull
  and Supply: a card per skin with its deck painted on it, *PAINTED* on the
  one worn, a lock and "Unlock: Clear Chapter 1 (3/5)" on a locked one, and
  the bar's *Paint it on*. When a run's clear unlocks a skin, the result
  screen says "New carrier skin: Night Ops. Paint it on in the Armory."; a
  save that had already cleared chapter 1 gets the same line once as the
  menu's toast. Desert and Dazzle stay in `CARRIER_SKINS` (`render.ts`) in
  code only, not offered; the playtest build's `?skin=<id>` still paints any
  skin over the save's pick.
- Settings at 667×375 and 844×390 (the e2e "Settings fits", failing on the
  base branch): the rows are tighter below 400 px high and Reset progress
  drops its line there, so both columns fit.

`tools/v3/concepts/dec8/render.mjs` drew the concept pictures with the
toggles of PR #334, which are gone; re-render them from that commit.

Screens (874×402 phone, before = the base branch, after = this build;
`node tools/v3/concepts/dec8/picked.mjs`, see its header), in
`docs/design/img/concepts-picked/`:

| | Before | After |
|---|---|---|
| Several enemies, one heavy just hit | ![](img/concepts-picked/before-hp.jpg) | ![](img/concepts-picked/after-hp.jpg) |
| 2.5 s on, a heavy on its last hit | ![](img/concepts-picked/before-hp-last.jpg) | ![](img/concepts-picked/after-hp-last.jpg) |
| The armoured drone's plate chipped | ![](img/concepts-picked/before-hp-plate-close.png) | ![](img/concepts-picked/after-hp-plate-close.png) |
| Heavy cruise missile | ![](img/concepts-picked/before-heavy-close.png) | ![](img/concepts-picked/after-heavy-close.png) |
| The carrier in a run | ![](img/concepts-picked/before-carrier-close.png) | ![](img/concepts-picked/after-carrier-close.png) |

The Paint tab: `after-paint-874.png`, `after-paint-667.png` (Night Ops
painted on) and `after-paint-locked.png` (3 of 5 chapter 1 maps cleared);
the menu's notice: `after-skin-toast.png`.
