# Krillion project handoff

Snapshot of December 16, 2026. Read this first. This folder contains the working source, tests and generated builds. The latest changes are local. They have not been pushed to GitHub or published on Cloudflare. The copy excludes Git metadata and credentials.

## Start here

1. Open index.html directly for standalone play. Use classic.html only for the earlier five-round version.
2. Use Node 24 and run `npm test` from this folder. All 43 tests passed in the handoff copy. Run `npm start` and visit http://localhost:4173 for static development. This server does not run online rooms.
3. Edit public/ and server/. Avoid editing generated files in release/ or the standalone index.html. With Python 3 and esbuild on PATH, run `python3 standalone.py` and `npm run build` to regenerate both builds and Krillion-Update.zip. Run the tests again.

## What changed

The seven-card daily hub, two Tide practice packs, timed questions, skippable three-second lead-in, underwater scenery, animated score and depth, and interactive results chart are integrated. There are 200 prompts. The ten new prompts have 657 accepted entries plus aliases. Ratings are curated estimates. Older questions may use Too Clever as a sixth tier. Unlimited is open-ended. Read docs/playtest-notes.md for the comparison and design decisions.

## Source map

- public/index.html and public/assets/app.js handle screens, routing, timer and game state.
- public/assets/journal.css and journal.js handle the current hub, daily selection, illustrations and result card export. styles.css and reef.css contain earlier styles that still affect layout. scene.js draws the ocean. horizon.svg is in public/.
- public/assets/collection.js has the ten original prompts. content.js combines pages-bank.js and broad.js with the new content. Keep existing IDs and archive dates stable. core.js scores and matches answers. store.js preserves history and drafts.
- public/party.html, public/assets/rooms.js, party-rules.js and server/worker.js run the restored Pages multiplayer game. public/assets/party.js handles the separate shared-device lobby. public/_routes.json sends /api/* to the worker.

## Release and next checks

GitHub base is https://github.com/ReyS-12/krillion-clone at 978e75ab0d6f1c8ed8cb0bcdf688bea58909af95. This snapshot includes newer uncommitted work. Compare before syncing. The original checkout is /Users/Rey_1/Documents/Codex/2026-11-17/new-chat/krillion-clone.

The existing Cloudflare Pages project is krillionme at https://krillionme.pages.dev/. Keep the ROOMS D1 binding and the bundled release/_worker.js. Use release/ for Pages, never a static-only public/ upload. Keep costs at zero unless the owner authorizes spending. Confirm release intent before publishing.

Mobile and desktop playthroughs verified scoring, chart navigation and restored results. Image download was tested with a mock. Verify a real PNG download in Safari. Before production, validate online rooms with two clients on a preview using a test database. Production data and account credentials are not included.
