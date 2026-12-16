# Krillion • Ocean trivia

Open index.html directly for standalone play, or run npm start and visit http://localhost:4173 for a static preview. The earlier five-round build is retained in classic.html. Online rooms require the Pages worker and D1.

- Daily Dive has seven cards, 25 seconds each, and 10 metres per point. The hub tracks score, streak, and completed cards. The Catch can be shared as an emoji grid or saved as an image.
- Tide I and Tide II cover ten original prompts with 657 accepted entries plus aliases. Each uses Plankton, Schooler, Rare, Deep Cut and One in a Krillion. Older prompts may also award Too Clever. The 200-prompt bank uses editorial rarity estimates and finite answer lists.
- The restored Pages client at /party.html supports two to eight players online or on one device. The fuse lasts 10 to 30 seconds with at least eight seconds after a pass. Earn a heart every 200 points. The standalone build links to the online service and includes shared-device play.
- The Pages question bank in public/assets/pages-bank.js preserves the original 153 prompt IDs and daily selection for older archives and unfinished pre-update dives. Progress uses the original storage keys and January 1 epoch.

Run npm test with Node 24 for the rule, content and in-memory multiplayer checks. With esbuild on PATH, npm run build generates release/ and Krillion-Update.zip using the Pages release script. The bundle includes _worker.js and _routes.json for /api/*. Keep the existing ROOMS D1 binding on the krillionme project. Regenerate index.html with python3 standalone.py. See public/data-licenses.txt and public/assets/fonts for licenses.
