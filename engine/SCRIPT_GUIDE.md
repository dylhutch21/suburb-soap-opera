# Script writing guide

Rules for every episode script in `episodes/`, whether a person or an automated writer produces it.
Rules marked **[checked]** are enforced by `src/pipeline/validate.mjs`: a script that breaks one will not render.

## Format

- Vertical short-form, 15 / 30 / 60 seconds (`format.duration`).
- Two-hander domestic sketch: two cast members, one reusable environment (currently `livingRoom`).
- Recurring cast: **Martin** (`martin`, armchair, voice `bm_george`) and **Sandra** (`sandra`, sofa, voice `bf_emma`).

## Voice and tone

- British observational humour: small domestic stakes taken far too seriously.
- Dry, deadpan, understated. The joke is in the logic, not in shouting.
- Characters stay consistent: Martin is the one with the ridiculous justification; Sandra is the straight man who calls it out.
- Callbacks to earlier episodes (the biscuit, the diet, the thermostat) are welcome but never required to follow the joke.

## Structure

1. **Hook (first line, within 2 seconds):** open mid-conflict. A question or accusation, never small talk.
2. **Escalation:** each exchange raises the stakes or exposes a worse truth. Alternate speakers.
3. **Punchline (final 2–3 seconds):** a short line, ideally 1–4 words, that reframes everything.
4. **Button:** end on a reaction (`"reaction": true`) or a look to camera (`"look": "camera"`). Leave about 1.2–1.6s of `pauseAfter` on the last beat so it lands.

## Length and pacing

- **[checked]** Total speech must fit the duration: Kokoro speaks ~3 words per second, and at least 25% of the runtime stays free for pauses and reactions.
  Word budgets (sweet spot – hard max): 15s ≈ 25–34, 30s ≈ 55–67, 60s ≈ 110–135.
- **[checked]** No single line over 16 words (it becomes a monologue and breaks the cutting rhythm).
- Aim for 5 lines per 15s, 10–12 per 30s, 20–24 per 60s.
- Short lines are funnier. Cut every word that doesn't serve the joke.

## Language

- **[checked]** Swearing: "fuck"/"fucking" **at most once per video**, and only where it gives a line real punch (e.g. "It's fucking freezing."). Most episodes won't need it.
- Mild British swearing ("bloody", "sod", "git") is fine, used sparingly.
- No slurs and no punching down. The target of the joke is the character's own logic.
- On-screen captions censor profanity by default (`"captions": { "censor": true }` → "F*CKING"); the audio is unchanged. Censored captions avoid TikTok's reach limits on on-screen profanity.

## Performance directions

Every dialogue beat sets:

- **[checked]** `speaker`: must be in `cast`.
- **[checked]** `emotion`: one of `neutral, happy, suspicious, innocent, nervous, deadpan, shocked, angry, awkward, sad, smug`.
- **[checked]** `gesture` (optional but recommended): one of `lean_in, shrug, point, wipe_mouth, hands_up, cross_arms, facepalm, explain, head_shake, nod, none`.
- `listenerEmotion` (+ `listenerDelay` so the reaction lands after the line's key word, or `"end"` to react exactly as the line finishes), optionally `listenerGesture`.
- Silent reaction holds: a held stare is often the funniest frame. Use `"reaction": true` with `"pauseAfter": 2.5, "pauseFixed": true` for an exact-length hold (fixed pauses are never stretched or squeezed to fit the duration). `shocked` holds don't blink.
- **[checked]** `shot` (optional override): `wide, two, mcu, cu, xcu`. Normally leave it to the automatic director; use `mcu` for variety mid-sketch and `xcu` for the punchline.
- Don't repeat the same gesture on consecutive lines from the same character.

## Example (15s)

```json
{ "speaker": "martin", "text": "Sandra. Where's my last biscuit?", "emotion": "suspicious", "gesture": "lean_in", "listenerEmotion": "innocent" }
```

See `episodes/ep001-biscuit.json` (15s), `ep002-diet.json` (15s) and `ep003-thermostat.json` (30s) for complete scripts.
