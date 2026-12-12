# Text review (swipe review 2: words)

The art review's swipe page (`tools/v3/art-review`), for every piece of
player-facing text. Each card shows the words large, the real phone screen
(874 x 402, DPR 2) with the words boxed, where and when they show, and the
code they come from (`file:line`).

- `render.mjs`: drives the game (menus, or a real run on the Strait through
  the `window.__v3` test hook) to each moment, shoots the screen, and writes
  `round<N>/manifest.json` (strings, boxes, sources) and `round<N>/context/*.jpg`.
- `page.mjs`: builds `round<N>/index.html` from the manifest.

The player marks each card **Good** (swipe right), **Fix** (left: tags, a
note, and a "Suggested wording" box pre-filled with the current text) or
**Cut** (up). Marks are stored in the artifact's database at `text/<id>`:

```
{ verdict: 'good' | 'fix' | 'cut', note, tags: string[], suggestion, round, at }
```

`suggestion` is one line per string, as the player edited it; `''` when the
wording was left as it is. Published with capability `db` only. Without the
store the page still works and keeps marks in the browser (with a message).

## Round 1

```
npx vite build && npx vite preview --port 4174 &
node tools/v3/text-review/render.mjs            # or: render.mjs <id> ... for some items
node tools/v3/text-review/page.mjs tools/v3/text-review/round1 tools/v3/text-review/round1/index.html
```

Publish `round1/index.html` with `files` mapping each `context/<img>.jpg`
to `tools/v3/text-review/round1/context/<img>.jpg` (the manifest's `shots[].img`).

## Making round 2

1. In `render.mjs`, add an `ITEMS2` list and `2: ITEMS2` to `ROUNDS`. Each
   item is `{ id, name, group, where, when, src, run }`:
   - `src`: `[file, anchor]` pairs, a literal from the code; the line is
     found at render time (an anchor not found fails the item, so a moved or
     changed string is caught).
   - `run(page, h)`: get there with the helpers (`menu`, `briefing`,
     `startRun`, `until(page, test)`, `alertUp(text)`, `endWave`,
     `clearWave`, `toDraft`, `waitFor`, `shootAt`), then call
     `h.shot(specs, caption, { field: true })` once per screen (`field`
     for a run on screen: a blank canvas is retaken). A spec boxes one
     element and reads its strings: `{ sel, has, up, label }` or
     `{ sel, has, up, parts: [[label, selector, own?], ...] }`.
   - Use new ids: never reuse a round-1 id (its marks stay readable).
2. `ROUND=2 node tools/v3/text-review/render.mjs`, then
   `node tools/v3/text-review/page.mjs tools/v3/text-review/round2 tools/v3/text-review/round2/index.html`.
   Look at every shot (the boxes on the text, nothing still fading in), and
   at the page at 874 x 402 and 390 x 844.
3. Publish it as a new artifact (or the same one, with the round's files).
   The page keeps only marks whose `round` matches its own.
4. Read the marks back (`ArtifactData` `list` of `text`) into
   `round<N>/review-<date>.json`, and make the fixes from the suggestions.

Candidates left for round 2: the locked-map line on the menu ("Clear The
Strait to open The Kesh Hook"), the "Rate wave" screen, the pause menu, the
remaining enemy and launcher call-outs (`DEBUT_HINT`, `VECTOR_HINT`,
`MAP_HINT`), the other draft cards and their level lines, the loss causes
(`SUNK_BY`), the Armory card bar, the unlock screen and the store build's
Settings.
