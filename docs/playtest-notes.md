# Krillion practice playtest · December 16, 2026

I played a seven-round run in [Unlimited](https://krillion.io/unlimited/classic) in a desktop browser. I left the daily attempt unused. The run ended at 150 points and 1,500 metres. Timings below are approximate observations of one run, including browser response time. This is a product comparison, not a survey of players.

> Later on December 16, after this playtest, the main app was pivoted from the light serif journal hub to a dark pixel-ocean interface (`public/assets/ocean.css`) with original low-resolution pixel canvas scenes in `public/assets/scene.js`. The observations and decisions below remain the record of this session; references to the old hub, static illustrations or lighthouse describe the pre-pivot build, and the scenery notes in the table were superseded by the pixel scenes. The answer flow, scoring, Unlimited scope and reduced-motion behavior still apply.

| Stage | What I observed | Change to this project |
| --- | --- | --- |
| Entering a round | The surface moved away before the answer field became available. One transition took about 3.5 seconds. The clock still showed 25 at entry. | A three-second lead-in plays inside the existing scene. Start now skips it. The countdown consumes no answer time. |
| Answering | The player can keep typing after a rejection. A suggested correction needed a second submission. | Disable empty submissions, clear old feedback on edits and preserve the existing spelling confirmation. |
| Scoring | After a 30-point answer the depth read 400 m before the score finished climbing from 10 to 40. Bubble motion and a tier reveal marked the change. | Commit each answer immediately, animate the displayed total, and move the submarine. Advancing early cancels the old count. |
| Going deeper | The sky disappeared and more distant objects moved differently from the foreground. The round markers remained visible. | Animate the waterline and particle layers with depth. The pre-pivot build reused its lighthouse, boat, fish and light shafts; the later pixel-ocean pivot replaced that scenery with pixel canvas scenes (boat, waterline, krill, fish, sinking camera and darkening water). |
| Timeout | An expired round left the score and depth unchanged. It waited for the player to continue. | Preserve player-controlled advances and zero scoring. |
| Results | A chart showed individual rounds on a common scale. The site also showed a comparative ranking. | A selectable chart opens each round’s answer. This project has no verified player distribution, so it displays personal results only. |

## Choices and scope

- The seven-prompt daily structure, question bank and prompt stamps stay in place. After the pivot the main app uses a dark pixel-ocean interface that follows the reference site's general layout and behavior while keeping original pixel art, wording and content. The websites use different visual designs.
- The practice sample on the reference site ended after seven questions. This project's Unlimited mode remains open-ended. Fast solo Puffer practice keeps its shorter clock.
- Reduced motion and low power skip transitions and display the final score immediately.
- This project uses editorial tiers and finite answer lists. [Krillion’s FAQ](https://krillion.io/faq) discusses familiarity and editorial judgment. No measured guess percentages are available for these local prompts.

