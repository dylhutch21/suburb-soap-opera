# Low-poly TikTok engine

Script in, vertical MP4 out. Everything runs locally and is free: Three.js (rendering), Kokoro-82M via `kokoro-js` (voices, ONNX on CPU), espeak-ng WASM via `phonemizer` (lip-sync phonemes), Puppeteer (headless frame capture) and FFmpeg (encode).

```bash
npm install
node src/cli/make.mjs episodes/ep001-biscuit.json            # -> output/pilot/ep001-biscuit.mp4 + .srt
node src/cli/make.mjs episodes/ep001-biscuit.json --stills    # one review still per shot
node src/cli/make.mjs episodes/ep001-biscuit.json --stills 3.2,9 --cam 0.05,1,2.3,0.05,0.62,-0.6,44 --name freecam
node src/server/serve.mjs                                     # live preview: http://127.0.0.1:5178/?ep=ep001-biscuit
```

The first run downloads the Kokoro model (~90 MB) from Hugging Face. After that everything works offline. Synthesised lines are cached in `.cache/tts`.

**Series 1 formats** (meme, confessional, anchor) live in `content/<kind>/` and use the same command. See `../docs/ENGINE.md` for the profiles and limitations, `../docs/FORMATS.md` for the standards and `../CLAUDE.md` for the non-negotiable rules. Pilot episodes in `episodes/` are unchanged.

Series-specific settings (name, social account, analytics names, cast and tag vocabulary) live in `series.json`; see SCRIPT_GUIDE.md "Starting a new series" to spin up another show from this engine.

## Pipeline

1. **Script** (`episodes/*.json`): cast, environment and beats. Each beat sets the speaker, text, emotion, gesture, listener reaction, pause, and optional shot or look overrides.
2. **Voice** (`src/tts`): Kokoro runs in a child process, so the main process never loads onnxruntime. Alignment needs no forced aligner: energy-envelope silences are matched to punctuation, and words inside each phrase are timed by espeak phoneme counts. Each phoneme then becomes a viseme class (A/E/O/M/F/C).
3. **Timeline** (`src/pipeline`): lays out beats, fits them to the target duration (pauses, then the end hold), mixes the WAV, and builds per-character emotion, gesture, look, viseme and envelope tracks. It also plans camera shots and caption chunks.
4. **Scene** (`web/`): a deterministic `renderAt(t)` (a pure function of time), which renders the same in the preview and in headless capture.
5. **Render** (`src/render/capture.mjs`): Puppeteer steps through every frame, screenshots it and pipes JPEGs to FFmpeg: H.264 yuv420p BT.709, AAC 48k, loudness normalised to -14 LUFS.

## Reusable modules

| Area | File | Extend by |
|---|---|---|
| Characters | `characters/*.json`, `web/engine/characters/Character.js` | new JSON spec; any field omitted is generated from `seed` |
| Expressions | `web/engine/animation/expressions.js` | adding a preset |
| Gestures | `web/engine/animation/gestures.js` | adding a function `(u, ctx) => pose` |
| Lip-sync | `web/engine/animation/lipsync.js` | viseme shapes |
| Environments | `web/engine/environments/*.js` | `build(scene, opts)` returning `{ seats, cameraHints }`, registered in `index.js` |
| Camera rules | `src/pipeline/director.mjs`, `web/engine/camera/Director.js` | new shot types or cutting rules |
| Captions | `web/engine/ui/Captions.js`, `captionStyle` in the script | style overrides |

Voices: any Kokoro voice id (`bf_emma`, `bm_george`, `af_heart`, `am_michael` and others; a `b*` prefix uses British phonemes).

## Scene inspection

`.mcp.json` registers `threejs-devtools-mcp`. Start the preview server and the MCP can attach to the live scene. The page also exposes `window.__engine` (scene, camera, renderer, performers, `freeCam`) for scripted inspection.
