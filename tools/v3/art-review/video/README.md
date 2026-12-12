# Art review promo video

```bash
node tools/v3/art-review/video/make.mjs [round dir] [out dir]   # default: round1 -> tools/v3/art-review/video/out/
```

Makes `art-review.mp4` (1080x1920, 9:16, H.264, 60 fps, ~75 s), `art-review-poster.png` and
`art-review.timeline.json` (caption times and the pace measured from the recording). About 5 minutes.

- `stage.html`: the 9:16 stage. A caption band, the real review page (`<round>/index.html`) in a phone frame
  (an iframe laid out at 480x720 and drawn at 2x, so it is the page's phone layout), title cards, a finger dot.
- `make.mjs`: the director. Real pointer drags on the page (cards fly as under a thumb), the needs-work sheet with
  tags and a typed note, undo, the round at full speed, the tally, the list, then what was saved, read back.
- Frame-exact: Chromium's headless shell with begin-frame control (as `video/make-clips.mjs`); the page's
  `setTimeout` runs on the same frame clock. The page's database is an in-memory stand-in, so marks "save".
- The stats in the captions (round time, seconds a card) are measured from the take, and "things drawn in code" is
  the count of `draw*` functions in `src/v3`.
- Why 9:16: the review is a phone gesture (swipe), and the player watches on a phone.

Needs node, ffmpeg with libx264, and Playwright's chromium headless shell.
