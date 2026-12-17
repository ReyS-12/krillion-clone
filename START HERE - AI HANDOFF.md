# Krillion project handoff

Snapshot of December 16, 2026. The ocean pivot is checkpointed in Git; the subsequent question/UI/Multiplayer overhaul is local and uncommitted. Neither has been published. The copy excludes credentials.

**Latest update:** use `README.md` for current counts and behavior. There are now 106 broader active prompts, including 12 original questions in `public/assets/accessible.js`; old narrow lists remain only for saved-run/archive compatibility. The answering panel has larger text and a separate countdown, with the dock hidden during countdown/reveal. Puffer Party is now called Multiplayer. The room page has pixel styling, and both local and online rules have additional guards/tests. Cache version is `dive-20261216-ocean-v2`. Older pivot notes below are historical.

## Start here

1. Run the site from `public/` with `python3 -m http.server 4173 -d public` (or `npm start`) and visit http://localhost:4173. The root `index.html` is the pre-pivot standalone build and was not regenerated. Use `classic.html` only for the earlier five-round version.
2. Use Node 24 and run `npm test` from this folder. All 52 tests pass after the latest overhaul. `npm start` serves static files only and does not run online rooms.
3. Edit `public/` and `server/`. Do not hand-edit generated files (root `index.html`, `release/`, `Krillion-Update.zip`). Those artifacts have NOT been regenerated since the pivot because esbuild is not installed and the build is blocked on esbuild. The pipeline scripts are already updated for the pivot: `build-release.py` replaces the `dive-20261216-ocean-v1` service-worker cache string, and `standalone.py` embeds `ocean.css`. Once esbuild is on PATH, run `python3 standalone.py` and `npm run build`, then run the tests again. No deployment has been attempted.

## What changed

The main app was pivoted from the light serif journal hub to a dark pixel-ocean interface matching the general layout and behavior of the live krillion.io site. Styling for the main app now lives in a single new file, `public/assets/ocean.css` (previously `styles.css`, `reef.css` and `journal.css` were referenced). `public/party.html` still uses the older `styles.css` and `party.css` untouched.

`public/assets/scene.js` is now an original low-resolution pixel canvas renderer. Its scenes are: starfield for archive, packs, stats, account, friends, FAQ, privacy and not-found; underwater reef and puffer for party; sky, clouds, sun, boat, waterline and underwater krill and fish for home and unlimited; a sinking camera with darkening water for the game; and deep water for results.

All views are present: home, unlimited, packs, archive, account/stats, friends, party, FAQ, privacy and not-found. `/account` is an alias for `/stats`. The home Puffer Party card routes to the local `#/party` view, which shows honest local-only state (no fake rooms or counts) and links to `/party.html`. Themed Packs are playable locally with honest prompt counts: music 27, lexicon 11, movies 45, sports 31 and geography 47, with 7 prompts per run and original inline SVG pixel art. Music is playable, not "coming soon"; there is no claim of 30 chapters.

My Krillion shows local stats, completed dives, rarity mix, recent dives and 9 earned buddies from streak milestones (0/5/14/30/45/60/75/100/150 days). Friends explains sharing and challenge links honestly (no accounts or leaderboard). Unlimited has a local dive log dialog. Challenge links use `#/challenge?s=SCORE`, and `saveCard()` in `public/assets/journal.js` draws a dark pixel portrait result card (1080×1350). `SITE_EPOCH_UTC` in `public/assets/core.js` is `Date.UTC(2026, 6, 16)`, so 2026-12-16 is dive #154. `public/sw.js` cache version is `dive-20261216-ocean-v1`; it caches `ocean.css`, `party.css`, fonts, scripts, `party.html`, `/horizon.svg` and the other static shell files.

Retained from before the pivot: the seven-card daily format, two Tide practice packs, timed questions, skippable three-second lead-in, animated score and depth, interactive results chart, 200 prompts, the ten new prompts with 657 accepted entries plus aliases, curated editorial rarity estimates, optional Too Clever tier, open-ended Unlimited, local-first storage, and original content, art and wording with no fabricated players or live counts. Read `docs/playtest-notes.md` for the comparison and design decisions.

## Source map

- `public/index.html` and `public/assets/app.js` handle screens, hash routing, timer, game state and inline SVG pixel art for themed packs.
- `public/assets/ocean.css` is the only stylesheet for the main app. `public/assets/journal.js` handles daily selection, prompt stamps and the dark pixel result card export. `public/assets/scene.js` draws the pixel-ocean canvas scenes. `horizon.svg` is in `public/`. `journal.css`, `reef.css` and `styles.css` are legacy; `styles.css` and `reef.css` remain in use by `public/party.html` with `party.css`.
- `public/assets/collection.js` has the ten original prompts. `content.js` combines `pages-bank.js` and `broad.js` with the new content and defines `PACKS` and `promptsForPack`. Keep existing IDs and archive dates stable. `core.js` scores and matches answers and holds the epoch and `BUDDIES`. `store.js` preserves history and drafts.
- `public/party.html`, `public/assets/rooms.js`, `party-rules.js` and `server/worker.js` run the restored Pages multiplayer game. `public/assets/party.js` handles the separate shared-device lobby. `public/_routes.json` sends `/api/*` to the worker. `public/sw.js` caches the static shell.

## Release and next checks

GitHub base is https://github.com/ReyS-12/krillion-clone at 978e75ab0d6f1c8ed8cb0bcdf688bea58909af95. This snapshot includes newer uncommitted work. Compare before syncing. The original checkout is /Users/Rey_1/Documents/Codex/2026-11-17/new-chat/krillion-clone.

The existing Cloudflare Pages project is krillionme at https://krillionme.pages.dev/. Keep the ROOMS D1 binding and the bundled `release/_worker.js`. Use `release/` for Pages, never a static-only `public/` upload. `release/` and `Krillion-Update.zip` are currently absent because they were not regenerated after the pivot; build them with esbuild first. Keep costs at zero unless the owner authorizes spending. Confirm release intent before publishing. No deployment has been attempted.

Pre-pivot mobile and desktop playthroughs verified scoring, chart navigation and restored results. Image download was tested with a mock. The ocean UI has passed `npm test` (43/43), but no manual playthrough is recorded after the pivot. Verify a real PNG download in Safari. Before production, validate online rooms with two clients on a preview using a test database. Production data and account credentials are not included.
