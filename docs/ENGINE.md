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
