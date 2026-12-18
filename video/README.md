# Promo videos (X / social)

One command makes short, captioned, smooth gameplay clips of Straitwatch, ready to post:

```bash
npm run video              # every clip  -> video/out/
npm run video -- convoy    # one clip
npm run video -- --list
```

Needs `ffmpeg` and Playwright's Chromium (including its **headless shell**, `chromium_headless_shell-*`, under
`/opt/pw-browsers` or `PLAYWRIGHT_BROWSERS_PATH`). It builds the game first if `dist/` is missing and serves it on port 4180
(`VIDEO_PORT`). A 40-60 s clip renders in about 3 minutes.

## What comes out

H.264 + AAC (a silent track, because X's uploader wants one), 60 fps, +faststart, well under X's limits (140 s, 512 MB):

| file | size | |
|---|---|---|
| `<clip>-9x16.mp4` | 1080x1920 | vertical: the game over a blurred copy of itself, captions on top |
| `<clip>-16x9.mp4` | 1280x720 | landscape (skipped for clips marked `vertical: true`) |
| `<clip>.captions.json` | | the caption timeline (seconds), what the take did, and `studio: true` when enemies were placed |

| clip | what it is |
|---|---|
| `convoy` | the launch clip (studio, vertical only): what the game is, the first missile, an upgrade, a new weapon |
| `railgun` | a natural wave: the game drops a Railgun pickup, tap it, beams through real threats |
| `arsenal` | a natural wave: Thermobaric Shell, Air Strike and Gravity Well as the game drops them |
| `devlog1` | devlog #1 (vertical, about 45 s): the hook over V3 on Sowers' Reach (chapter 3's pack ice), then V1, V2 and V3 really playing, then the end card |
| `short1` | a short (vertical, 9.5 s): one wave 8 on Sowers' Reach from the first shot, the camera close with a flash and a jolt on each big hit, no words burned in (the line goes in the post's caption). Render it by pushing with `[clips: short1]` in the commit message |
| `trailer` | the beta launch trailer (vertical, about 40 s), a game explainer (Dec 18): seven shots, each with a caption in the blurred strip above the game band that says what the game is, never a weapon's name: "A convoy defense game" (The Strait wave 9, the normal gun), "Relentless waves" (The Crossing wave 10, the normal gun); in these first three shots the ship keeps firing back (Dec 18, Calvin), "Play the full campaign" (Thermobaric, Sharra Delta wave 9; Dec 18, Calvin swapped it in for the Tesla Arc), "Weapon pickups" (The Island's boss rounds: the shot opens on the Railgun's drop, tapped on the beat, then three beams), "Boss waves" (Air Strike, Sowers' Reach boss rounds), "Auto weapons" (the Gunship Pair's drop on Kesh's boss rounds, the gun idle while the helicopters work) and "Unlock new weapons" (Orbital Strike's drop on The Citadel's wave 10; an Auto shot whose round clears early ends on the last beat before the clear). The game's own music and sounds (the Auto weapons' own sounds where the game played them); end card "Free beta, out now / Play it in your browser" and @CalvinBuilding. v3 camera: every cut and every shot lands on the music's beat (96 BPM, planned cuts on beats 0, 8, 16, 24, 34, 44, 54, 64; a weapon's shot runs on to a later beat if its last kill comes late), and each shot has one planned camera move or none, eased in and out and never zooming back out, drawn sub-pixel with ffmpeg's `perspective` filter (no added flash or shake). A pickup shot's drop is the game's own: its pity clock is run out so the next kill drops the weapon (a drop out of frame is taken off the water); if none comes in view in 8 s, one is laid in the game's own format where a threat just went down. The game's Call-outs are off while it films, so no tip slows the game down, and the camera keeps the game's HUD rail (wave, score, pause) out of frame. Render it by pushing with `[clips: trailer]`; `VIDEO_ONLY=gunships,orbital npm run video -- trailer` checks single shots |

## How it stays smooth: frames mode (the standard)

Recording a browser in real time loses frames. Chromium's screen capture drops about a quarter of a second of frames now and
then, and a busy machine makes the game's own frame timing wobble. So **nothing is recorded in real time.** Every clip is
rendered one frame at a time:

- It runs in Playwright's chromium headless shell with begin-frame control: the browser draws a frame **only when asked**,
  with an exact timestamp. Each frame is exactly 1/60 s of game time, so the game takes one physics step per frame and
  nothing is dropped, repeated or late, however slow the machine is. A slow moment just takes longer to render.
- The director's clock is the frame counter (`sleep(ms)` waits for frames, `nowMs()` reads them), so a 0.8 s hold on the
  Charge Lance is always 48 frames.
- The game's playtest notes are switched off (no "Rate wave" scorecard, no Note buttons) and its sound is muted.
- Measured on the launch clip: no freezes in play, no repeated frames, no one-frame holds. With real-time capture the same scene
  had 20+ freezes and about 175 repeated-then-jump frames.

## Making a video for someone with no context

A caption does not work while the action moves: nobody can read and watch at once, least of all someone who has never seen
the game. So the launch clip uses **explain beats**:

- The key moment pauses the game, a ring and a short label are drawn **on the thing itself** (YOUR CARRIER, CARGO SHIPS, ENEMY
  MISSILE, NEW WEAPON, PICK AN UPGRADE), it holds long enough to read, and play carries on.
- Top captions stay short (a headline of five words or fewer, a short second line), sit in their own area above the game, and
  never stay up for less than 2.8 s.
- Open with a paused title beat that names what is on screen, then show, then explain only when something new appears.

`VIDEO_EXPLAIN=0` renders the same footage with captions only, no pauses or rings. Compared side by side, captions-only left
the viewer looking at empty sea while reading, so explain beats are the default.

## Writing a clip

Add an entry to `CLIPS` in `make-clips.mjs`: an async `play(page, t)` that drives the game with real taps.

- `t.start = t.now()` sets where the clip starts; `t.cue(head, sub, secs)` shows a caption from that moment;
  `t.stopAt` ends it; `t.cuts.push([from, to])` takes a stretch out (later captions move up to match).
- Set `vertical: true` for 9:16 only, `viewport` for the render size, `takes` to render several and keep the best `t.score`.
- Natural waves: `startFreePlay` (wave, weapons held, frequent drops), `defend`, `playUntil`, `weaponPickup`, `fireAt`.
- Studio mode (`studio: true`) shoots to a script instead of waiting for the right wave. It empties the wave's own launch list
  (`studioBegin`), then launches what the script asks for when it asks (`studioSpawn`, `studioDrop`, `studioDropWeapon`) and
  holds the wave open until `studioEnd`. `studioDealOnDraft(page, id)` deals a chosen weapon card first in the next upgrade
  draft. Only ammo and repair drops (and the picked weapon) stay on the water (`window.__onlySupplies`, `__allowWeapon`).
  Everything else is the game's own: its enemies, its interceptors, its draft screens. The clip's `.captions.json` says
  `"studio": true`, so use natural-wave clips when a post should say "this was a natural wave".
- Explain beats: `explain(page, [{ what: 'carrier'|'ship'|'threat'|'pickup'|'card', kind?, idx?, head, sub? }], ms)`.
  `waitForThreat` waits for a kind to be out on the water so a beat can point at it; `playFor(page, secs)` plays with the normal gun.

The bot plays calmly: it taps only with rounds in the rack, one tap at a time, and not while three interceptors are in the air.

## Composite clips (the devlog)

A clip with `segments` is cut together from several recordings: each segment is recorded like a clip of its own (its own
page, takes and best take), encoded to 9:16 with its label, then all are joined with hard cuts and an end card. `devlog1`
records the hook (V3), V1 (`index.html?legacy=1`), V2 (`v2.html`) and V3 (`v3.html`). V1 is read through `window.__v1`
(a read-only hook in `src/ui/transitView.ts`), V2 through `window.__v2`.

It writes `devlog1-9x16.mp4` (60 fps, capped at 4 Mbit/s, under 30 MB), `devlog1-9x16-small.mp4` (30 fps, two-pass, about
9 MB, for uploading from a browser), `devlog1-contact.jpg` (a frame every 2 s with its time) and `devlog1.beats.json`.
`VIDEO_ONLY=v1,v2 npm run video -- devlog1` renders just those segments, each to its own file, to check a driver.

A cue with `noFade` shows from its first frame (the hook: the first frame is the X thumbnail), and `atStart` pins a cue to
the clip's first frame.

GitHub Actions can render a clip too (`.github/workflows/video.yml`): it runs on a push to a `claude/*video*` branch that
touches the pipeline, or by hand with the clip names, and uploads `video/out/` as an artifact.
On a push it also commits the review files back to the branch: the contact sheet, the beats, a preview sheet with a frame
a second, and the first frame (the X thumbnail). A take that fails leaves `debug-<clip>-take<n>.jpg` (a frame every
4 s), which is committed too. When the pushed commit's message has `[video-final]` in it, the run commits only what
ships (the MP4s, the contact sheet and the beats) and takes the review files back out.

## Older real-time modes

`capture: 'cdp'` (Chromium's screen capture, with hole-filling) and Playwright's own `recordVideo` still exist in the code for
reference. They stutter and are not used by any clip. Do not use them for new work.

**The story captions (devlog1).** `video/devlog1.story.json` holds the on-screen lines that tell the V1 → V2 → V3 story
(too busy; too much to manage; simplified, and it came together), with their times in the finished cut.
`node video/overlay-story.mjs <in.mp4> <out.mp4>` lays them over the cut in the band under the game. The committed
devlog1-9x16.mp4 already has them; run it again on a fresh render if the cut's timing changes.
