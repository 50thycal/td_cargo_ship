# Straitwatch on CrazyGames

The CrazyGames portal upload is its own build flavour, `crazygames`, built on
the public web beta (docs/WEB_BETA.md). It plays exactly like the beta:
chapters 1 and 2 open, 3 and 4 "coming soon", no purchases, no dev or Test Lab
tools, saves in the browser (`localStorage`).

## What differs from the web beta

- **No data sent anywhere.** The beta's play-log and feedback sharing
  (`platform/betaShare.ts`) is off: the playtest-log module is the store's
  no-op (`platform/playlogStore.store.ts`), and the consent card, home-screen
  hint, "Send feedback" buttons and the "Share play data" switch don't show
  (`BETA_SHARE` in `platform/flavor.ts`). CrazyGames hosts static files only.
- **No links off the game.** No privacy page or policy link (nothing is
  collected), no share card, no web app manifest. CrazyGames shows its own
  title, covers and links.
- **The CrazyGames HTML5 SDK v3** is loaded in `<head>` before the game
  (`deploy/crazygames/plugin.ts`). `platform/crazygames.ts` starts it after
  the game is up and reports `gameplayStart` / `gameplayStop` from
  `App.inPlay()` (a run on screen, wave or draft, not paused, tab visible),
  plus `loadingStop`. With no SDK, or with the SDK `disabled` (any domain that
  isn't CrazyGames or localhost), the game plays as without it.

## Build and upload

```
npm run pack:crazygames
```

builds `dist-crazygames/` (`vite build --mode crazygames`), checks it
(`deploy/crazygames/check.mjs`), and zips it to
`straitwatch-crazygames-<version>.zip` (index.html at the zip's root). Upload
that zip in the CrazyGames Developer Portal. To try it with the SDK in local
mode, serve `dist-crazygames/` on localhost (`npx vite preview --outDir
dist-crazygames`) or add `?useLocalSdk=true`; the SDK logs its events in the
console. For the real frame, use the portal's Preview tool.

`npm run check:crazygames` fails on: over 1,500 files or 20 MB (the mobile
homepage's first-download limit), dev or Test Lab tools, the beta's log or
feedback code, any address but the SDK's, a missing or misplaced SDK script,
an absolute path, source maps.

## In the portal (the owner's steps)

- Orientation: **landscape** (CrazyGames asks players to rotate; the game's own
  "turn your phone" screen stays as a fallback).
- Covers: 1920x1080 (16:9), 800x1200 (2:3), 800x800 (1:1), title text only.
- Preview videos: 15-20 s, silent, 1080p landscape and 2:3 portrait, starting
  on the cover frame.

## Left for Full Launch

Basic Launch needs only the above. Full Launch (after the test's metrics are
good) adds: midgame and rewarded ads through the SDK, saves through the SDK's
Data module (progress tied to the CrazyGames account), the SDK's mute setting
and locale, new players landing in gameplay within one click, and no reliance
on Escape (the armory sheet closes on Escape; tapping outside also closes it).
