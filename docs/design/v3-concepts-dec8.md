# Concept round, 2026-12-08: enemy health bars, heavy missile, carrier skins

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
