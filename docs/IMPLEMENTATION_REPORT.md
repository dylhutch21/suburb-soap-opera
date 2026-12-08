# Master Project Reconfiguration V2: implementation report (2026-12-05)

Nothing has been committed, published or scheduled. The pilot is tagged `pilot-baseline` (local tag, not pushed). All 21 pilot episodes still pass `--check`, except Ep 3, which was already 30s, under the 33s minimum, before this work.

## Built and tested

| Area | What | Tested |
|---|---|---|
| Formats | `kind` system: meme, confessional, anchor (`src/pipeline/formats.mjs`); limits and presets in `series.json` | `--check` on all demos and pilot episodes |
| Schedule | 13:00 meme · 17:00 anchor · 19:00 confessional (`series.json` → `schedule`) | Config only |
| Anchors | Multi-scene, confessional cutaways, episode indicator pill (configurable), hard cut to a 2s black end card with a CTA and the procedural drama sting | Full `--test` render of the fixture: joins, captions, end card and sting checked frame by frame |
| Confessionals | Sets for Martin (family kitchen, as you asked), Sandra (island and tea), Kevin (Audi), Janet (conservatory), Doris (net curtains); name strap; zoom punch-in | Stills of every set; full test render of Martin's demo |
| Memes | Reusable reactions (`reactions/`, 5 so far), text overlay, silent render with an audio requirement for in-app sound | Full test render of the demo |
| Camera and audio | `zoom` shot; explicit shot lists; beat `sfx: "sting"`; ducked music bed | Zoom and sting tested. **Music bed untested** (no licensed file yet) |
| Continuity | `story/continuity.json` (bible, vehicles, locations, events, beliefs, questions); a checker that blocks drafts, early references and reveals in spin-offs | Demos pass; `story.mjs` report and check |
| Metadata | `.meta.json` per item and `output/manifest.json` for Alfred | `story.mjs status` |
| QA | `src/cli/qa.mjs`: measured technical checks plus a creative scorecard per format | Run on all three test renders |
| Analytics | Series 1 posts matched by file name or caption; a format dimension; weekly "By format" table (per 1k views) | Dry run on real Buffer data (only pilot posts exist) |
| Approval gate | Full renders of Series 1 items need `status.script: "approved"`; `--test` goes to `build/` only | Exercised |
| Docs | `CLAUDE.md` (non-negotiables), `docs/FORMATS`, `STORY`, `ENGINE`, `STRATEGY`, `ANALYTICS`; the pilot guide is marked pilot-only | – |

## Deliverables

- **Demo A (meme):** `engine/content/meme/m001-just-a-friend.json`. Test render: `engine/build/m001-just-a-friend/`.
- **Demo B (confessional):** `engine/content/confessional/c001-martin-statement.json`. Test render: `engine/build/c001-martin-statement/`. Re-render needed since Martin moved to the kitchen.
- **Demo C (anchor beat sheet):** `docs/proposals/DEMO-C-S1E08.md`
- **Arc 2 proposals:** `docs/proposals/ARC2.md` (three options, with a recommendation)

All are drafts. Nothing is canon.

## Needs your decision

1. ~~Arc 2 storyline~~ **Approved 2026-12-05: "Kevin's imaginary girlfriend"** (`docs/proposals/ARC2-OUTLINE.md`). Still to approve: the episode outline, and models for Graham and Doris and a restaurant set.
2. **Arc 1 is canon but unmade.** No S1 E01–E07 scripts, renders or posts exist. Produce them first, or open on Arc 2 with a recap?
3. **Doris:** approve a model and voice, which proposal B needs early. Also the mobility scooter and Corsa models.
4. **Canon flags:** Martin's "forty boxes of lip oil in the loft" (Demo B); Brian's role in Series 1 (currently "use sparingly").
5. **Two kitchen confessionals:** Martin (family kitchen) and Sandra (island) now both sit in kitchens. Keep, or move one?
6. **Tone:** the pilot guide's "dark, sometimes cruel" direction against the brief's broad, younger audience. CLAUDE.md now says broad-audience wins; confirm.
7. **Analytics fix (done 2026-12-08):** the launchd jobs pointed at the old `3D Content` folder and failed from 2026-12-03. They were reinstalled from this repo with `schedule install`.
8. **Instagram Eps 4–6** show no numbers after more than 70h. Check in Buffer that they actually posted.

## Next phase: testing and refinement

Before any Series 1 episode is made, a dedicated pass on how everything looks:

- **Sets and backgrounds:** every confessional set and every episode environment at every shot type (wide, MCU, zoom, xcu), checking framing, lighting, clutter, empty edges and readability behind captions and straps.
- **Models:** each character's look against the bible (hair, clothes, proportions), seated and standing poses, gestures, and expressions in close-up. Doris once she's built.
- **Objects and props:** scale, placement and contact (hands on mugs, characters on chairs), and new props for Arc 2 (phone screens, bank statement, plate, or candles).
- **Overlays:** indicator, straps, meme text and captions in the platform safe zones (TikTok and Instagram UI covers parts of the frame).
- **End-to-end:** one of each format rendered, QA-scored and reviewed on a phone before anything is approved for posting.

## Known limitations (details in `docs/ENGINE.md`)

- No phone-screen, letter or statement props.
- No over-the-shoulder shot and no walking entrances.
- No ambience library.
- Scenes join by hard cuts.
- Memes are silent (sound is added in-app).
- No Premier Inn set.
- No Doris model.
