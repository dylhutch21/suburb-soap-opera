# Engine: profiles, commands, capabilities and limits

The pipeline is described in `engine/README.md` (script → Kokoro voices → timeline → Three.js `renderAt(t)` → Puppeteer frames → FFmpeg). It runs locally and costs nothing. This page covers the Series 1 additions.

## Commands (run in `engine/`)

```bash
node src/cli/make.mjs <file> --check        # script, format and continuity rules; estimated runtime
node src/cli/make.mjs <file> --stills       # review stills (anchors: per scene; --scene N for one)
node src/cli/make.mjs <file> --thumb [sec]  # thumbnail only
node src/cli/make.mjs <file> --test         # full render into build/<id>/, allowed on drafts, never publishable
node src/cli/make.mjs <file>                # full render (needs status.script "approved") → output/<kind>/
node src/cli/qa.mjs <file> [--write]        # QA scorecard
node src/cli/story.mjs [check|status]       # continuity report / check all content / production status + manifest
node src/cli/analytics.mjs <cmd>            # see docs/ANALYTICS.md
```

## Where finished files are (`engine/output/`)

| Folder | What's in it |
|---|---|
| `anchor/`, `meme/`, `confessional/`, `trailer/` | Series 1, the current version of each item. Post the `.mp4` with its `.txt` caption and `.jpg` cover. |
| `pilot/` | The 21-video pilot (`ep001`–`ep021`) and its `15s/` cut-downs |
| `branding/` | Profile pictures |
| `archive/` | Older versions that were replaced. Never post from here. |
| `analytics/`, `performance/`, `catalogue.*`, `manifest.json` | Data, not videos. Alfred reads `manifest.json`, so it stays at the top. |

When a finished item is re-rendered, move the old files into `archive/<date>-<reason>/` first.

## Render profiles

| | MEME | CONFESSIONAL | ANCHOR |
|---|---|---|---|
| Source | `reactions/<name>.json` + overlay | `confessional` set for the character | Several scenes + cutaways |
| Camera | Shots placed by fraction (`at`) | Fixed wide + optional `zoom` beat | Automatic director per scene |
| Overlays | Text overlay, whole run | Name strap 0.3–4.5s | Episode indicator 0–4s (scene 1) |
| Audio | Silent, or a licensed `audio.file` | Voice, -14 LUFS | Voices, stings, optional ducked music, -14 LUFS |
| Packaging | Single piece | Single piece | Scene pieces + 2s end card, joined |

Every profile outputs 1080×1920, 30fps, H.264 yuv420p BT.709, AAC 48kHz stereo, plus `.srt`, `.jpg` and, after a real render, `.meta.json` and `output/manifest.json`.

## New capabilities (all tested on 2026-12-05)

| Capability | How | Tested by |
|---|---|---|
| Format system (`kind`) | `src/pipeline/formats.mjs` expands an item into scenes | `--check` on all three demos; pilot episodes unchanged |
| Multi-scene anchors | each scene rendered separately, joined with the concat demuxer (`-c:v copy`), loudnorm once | `tests/fixtures/t001-anchor-pipeline.json` `--test`: 4 scenes + end card, captions offset correctly |
| Confessional sets | `web/engine/environments/confessional.js` (Martin, Sandra, Kevin, Janet, Doris) | Stills of every set; full test render of Martin |
| Episode indicator, straps, overlays, badges | `web/engine/ui/Overlays.js` | Frames from the test renders |
| End card + drama sting | `src/render/endcard.mjs`, `src/audio/sting.mjs` (procedural: no licensing) | Last frames black with text; sting audible |
| `zoom` shot (punch-in) | `web/engine/camera/Director.js` | Meme and confessional test renders |
| Beat `sfx: "sting"` | `timeline.mjs` | Anchor fixture |
| Ducked music bed | `ep.music { file, gain, duck }` | Code path only: **no licensed track supplied yet, untested** |
| Continuity guard | `src/pipeline/continuity.mjs` | Demos pass; rule cases exercised by `story.mjs check` |
| Metadata + manifest for Alfred | `src/pipeline/metadata.mjs` | `story.mjs status` builds the manifest |
| QA scorecard | `src/cli/qa.mjs` | Run on all three test renders |
| Analytics by format | `src/analytics/analyse.mjs` `byFormat` | Weekly report dry run on real data (pilot posts only) |

## Staging rule: nobody in front of the speaker (added 2026-12-06)

Close-ups must never have another character clipping in front of, or overlapping, the person speaking.

- **The camera enforces it.** Before each `mcu`, `cu`, `xcu` or `zoom` shot, `Director.js` (`#clearSide`) tests the camera position against every other character's head and chest. A blocker is anyone nearer the camera than the speaker and in frame, or anyone not well behind them who overlaps their head. A neighbour level with them at the edge of frame is fine. If the usual angle is blocked, the camera swings less towards the listener, then round the other side, until it is clear. The choice is made once per shot from rest positions, so it is stable and deterministic.
- **It reports what it can't fix.** If no angle is clear, the render log prints `camera: no clear <shot> of <who> at <t>s`. The render writes these to `output/…/<id>.staging.txt` (`-test.staging.txt` for test renders), and QA fails **No blocked close-ups**.
- **Fix the staging, not the camera.** Move someone to another seat, or shift them with `cast.<id>.nudge: [dx, dz]` (metres off their mark; negative z is further from the camera). Give neighbours about 0.6m. Keep gestures that sweep across the body (`point`) off anyone standing shoulder to shoulder.
- **Tested:** E08 and E09 re-staged with the old, clipping positions. The camera cleared Kevin's close-ups in the hotel room and Sandra's in Janet and Kevin's living room. It flagged the close-ups it couldn't clear (Sandra between Martin and Janet). The episodes as staged now report none.

## Caption timing: pause matching (added 2026-12-06)

Kokoro gives no word timings, so `src/tts/align.mjs` splits each line at its punctuation and matches each phrase break to a silence in the audio. It used to take the longest silences, which could pick a trailing gap over a short comma pause: in S1E14 "Doris," sat on screen for most of Graham's line, then the rest rushed through. Series 1 now uses `gaps: "nearest"`: it picks the silences whose phrase lengths best fit each phrase's share of the phonemes, and falls back to an even split by phonemes when nothing fits. Pilots keep `"longest"`, the old behaviour, so their captions are unchanged (`make.mjs` chooses by kind; not re-rendered to confirm).

- **Tested:** S1E12–E14 renders; the E14 `.srt` puts "Doris," at 53.73–54.28s and the rest of the line evenly to 58.38s.
- **Not yet re-checked:** S1E01–E11 were rendered with the old method. An audit found 17 lines where the two methods differ by more than 0.35s; nothing has been re-rendered.

## Blender models (added 2026-12-06)

Detailed props are modelled in Blender in the same low-poly, flat-shaded style and loaded as `.glb`. Characters stay procedural (their rig drives lip sync, expressions and gestures).

| Model | Build script | Used by |
|---|---|---|
| Doris's mobility scooter | `src/blender/scooter.py` | `props/scooter.js` (driveway, living room) |
| Martin's Corsa | `src/blender/corsa.py` | `driveway.js` `corsa()` |
| Kevin's Audi (exterior) | `src/blender/audi.py` | `driveway.js` `audi()` |

- **Rebuild a model** (headless, free): `/Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --python src/blender/<name>.py`. It writes `assets/models/<name>.glb` and the editable `assets/models/src/<name>.blend`. Shared helpers live in `src/blender/lowpoly.py` and use engine axes (x, y up, z towards camera), so sizes copy straight from the procedural props.
- **Loading:** `web/engine/util/models.js` preloads every name in `MODELS` before the scene is built (`app.js`), then rebuilds each material as a flat-shaded Lambert in its Blender colour. Material names are `<model>_<role>`; the role `body` takes a colour override.
- **Fallback:** if a `.glb` is missing or fails to load, the prop uses its original procedural build, so nothing breaks.
- **Tested:** side-by-side stills against the procedural versions; stills of every affected scene; full re-renders of S1E01–E03 (runtimes and captions unchanged, QA passes).

## Launch trailers: montages, end cards and the trailer cutter (added 2026-12-07)

Built for the Series 1 launch day (13:00 montage, 17:00 trailer, 19:00 Sandra confessional).

- **Meme montage.** A meme can list `reactions: [{ reaction, duration?, shots? }]` instead of one `reaction`. Each is rendered as its own piece and joined with hard cuts; the overlay runs across the cuts. Unset durations share what's left of `duration`. Montage pieces have no settling tail. New reactions: `<character>-shocked` for all six characters (Kevin in his Audi, Doris on her scooter).
- **Lower framing.** Any `mcu`/`cu`/`xcu`/`zoom` shot takes `frame` (default 0.36–0.42 by shot type; 0 centres the head) to sit the face lower, e.g. under a meme overlay. `web/engine/camera/Director.js`; episode framing is unchanged.
- **Confessional end card.** A confessional may carry `endCard: { kicker, text, footer, duration }` (the anchor card's look and sting). `duration` is then the whole video including the card; the scene cuts to the card right after the last word.
- **Trailer cutter.** `node src/cli/trailer.mjs content/trailer/<id>.json [--test]` cuts whole lines out of finished anchors (found in `output/anchor/<id>.srt`), with a 0.3s beat of black and a generated low boom between clips, a `label` pill over everything and an end card. Nothing is re-voiced. A full render needs `status.script: "approved"` and goes to `output/trailer/`. Trailers aren't in the manifest and `qa.mjs` doesn't know them: check format and loudness by hand.
- **Tested:** `m002-the-whole-street`, `c002-sandra-just-watching` (QA pass) and `t001-series-1-trailer` (1080×1920 30fps H.264/AAC, −14.0 LUFS). All existing content re-checked with no new errors. The boom and fades were checked by level, not by ear.

## Known limitations

- **Graham has no character model** yet. (Doris has one, plus her set and her scooter.)
- **Scene changes are hard cuts between separately rendered pieces.** There are no transitions or continuous camera moves across scenes, and audio joins at the boundaries (inaudible in tests, but not sample-perfect).
- **No ambience library** (room tone, street, rain). Only the sting and existing SFX.
- **No phone-screen, letter or bank-statement props.** Text messages and the £0 balance can't be shown on screen yet; they're needed for Arc 2. This is the highest-value next build.
- **No over-the-shoulder shot**, and no walking entrances or exits (only the pop-up "enter").
- **Memes render silent.** The trending sound is added in-app; the engine can't fetch or verify trends.
- **One character per confessional** by design. Two-person "joint statements" aren't supported.
- **The Premier Inn, Swindon** has no set.
- **Runtime is estimated** before rendering (from word counts). The real runtime is known only after the voices are generated; `make.mjs` warns if an anchor lands outside 62–68s.
