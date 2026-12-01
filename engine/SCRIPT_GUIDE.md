# Script writing guide

Rules for every episode script in `episodes/`, whether a person or an automated writer produces it.
Rules marked **[checked]** are enforced by `src/pipeline/validate.mjs`: a script that breaks one will not render.

## Format

- Vertical short-form. **[checked]** Minimum **33 seconds**. The length is chosen per video from **33s, 40s, 50s or 63s** (`format.duration`); don't pick one yourself, use what the brief says.
- Growth plan: 33s and 40s episodes grow the account; 63s (1:03) episodes are for monetisation once it's big (they clear TikTok's 1-minute minimum for Creator Rewards).
- Two-hander domestic sketch: two speaking cast members in one environment.
- Recurring cast: **Martin** (`martin`, armchair, voice `bm_george`) and **Sandra** (`sandra`, sofa, voice `bf_emma`).
- **Brian** (`brian`): their ginger tabby cat. Optional; add him when he's part of the joke. **Martin hates Brian** (and Brian knows it); Sandra adores him and always takes his side. Brian never talks.
- **[checked]** Environments (`environment.type`):
  - `livingRoom`: sofa and armchair.
  - `garden`: the back garden (bench, white plastic patio chair, fence, washing line, gnome).
  - `bedroom`: night time, both sitting up in a double bed under the duvet ("Live Laugh Love" above the headboard). Seats `bedLeft` (Sandra) and `bedRight` (Martin).
  - `kitchen`: daytime, both on chairs at a round kitchen table, with the units, sink, dishwasher, hob and fridge behind. Seats `chairLeft` (Sandra), `chairRight` (Martin), `chairSide` (David). Brian can sit on the `worktop` (Martin hates this) or the `floor`.
  All three accept `sofa` (Sandra) and `armchair` (Martin), so a script can switch sets by changing only the type.
- **[checked]** Props (`environment.options.props`): `poo` (bedroom; on Martin's side of the bed, with stink lines); `dishwasher` (kitchen; door open, bottom rack out, plates in Martin's system plus a wooden spoon). Show a prop with an insert shot on the line that reveals it: `"shot": "insert", "shotTarget": "poo"` (the line plays over the cutaway).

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

- **[checked]** Quick pacing: gaps between lines average **~0.5s** (never above 0.6s). Fill the duration with dialogue, not silence: the build fails if a script is too short for its length, and tells you how many words to add. Deliberate holds (`pauseFixed`, actions) are excluded.
- **[checked]** Total speech must still fit: Kokoro speaks ~3.1 words per second.
  Word budgets at quick pacing (fewer if the script has held reactions or actions):

  | Length | Words | Lines |
  |---|---|---|
  | 33s | 70–78 | 12–14 |
  | 40s | 86–95 | 15–17 |
  | 50s | 108–120 | 18–21 |
  | 63s (1:03) | 140–155 | 23–27 |
- **[checked]** No single line over 16 words (it becomes a monologue and breaks the cutting rhythm).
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
- **[checked]** Action beats (no `text`): `{ "speaker": "sandra", "action": "glitch", "freeze": 1.0, "glitch": 1.4, "settle": 0.45 }` makes the character deliberately "malfunction": a dead freeze (mouth stuck mid-word), then frame-rate limb vibration with the head snapped sideways and legs flung up, then a settle back to normal. Split the line around it (`pauseAfter: 0, pauseFixed: true` on the line before and on the action) so the dialogue resumes straight after. Use `"shot": "full", "shotDelay": 1.0` to cut wide as the malfunction starts so the legs are visible. **Opt-in only:** never write a malfunction into a script unless the brief for that video explicitly asks for one. Even then, use it once per video at most. Action time counts against the length budget.
- **[checked]** `say` (optional): a phonetic respelling when the voice gets a word wrong, e.g. `"text": "That's where crumbs live.", "say": "That's where crumbs liv."` (verb "live", not "live music"). Captions still show `text`; word counts must match.
- **[checked]** `shot` (optional override): `wide, two, mcu, cu, xcu, full`. Normally leave it to the automatic director; use `mcu` for variety mid-sketch and `xcu` for the punchline.
- Don't repeat the same gesture on consecutive lines from the same character.

## Brian the cat

```json
"cast": { "martin": {...}, "sandra": {...}, "brian": { "character": "brian", "seat": "rug", "emotion": "smug" } }
```

- **Where he sits** (`seat`): `rug` or `coffeeTable` in the living room, `patio` or `table` in the garden, `sofaLeft` (next to Sandra) in either; `bedside` (Sandra's bedside table), `floor` or `bedFoot` in the bedroom (`bedFoot` blocks Martin's close-ups).
- **[checked]** He can't have `text`. He performs **action beats** in the gaps between lines; the camera cuts to him automatically:
  `{ "speaker": "brian", "action": "hiss", "hold": 1.3, "emotion": "angry", "listenerEmotion": "shocked" }`
  (the listener is Martin by default, so `listenerEmotion` is Martin's reaction).
- **[checked]** Cat actions: `hiss` (arched back, ears flat, fangs, puffed tail), `meow` (silent, mouth open), `groom` (licks paw), `tail_flick` (annoyed), `sleep`, `snub` (turns his head away, eyes shut). Emotions are the same list as the humans; `shocked` gives huge round pupils, `smug` half-lidded eyes.
- **[checked]** Sound: every Brian `hiss` (as a beat `action` or a `cast` gesture) automatically plays a synthetic hiss (`assets/sfx/hiss.wav`, made from filtered noise, so no licence issues) about as loud as the dialogue, sized to the hold. Set `"sfx": false` at the top level of an episode to mute sound effects.
- **During someone else's line**, direct him with `cast`: `"cast": { "brian": { "gesture": "meow", "delay": 0.9, "hold": 0.8, "emotion": "happy", "look": "martin" } }`.
- By default he watches whoever is talking. Action time counts against the length budget like any held beat.

## David (their son)

- About 8, chaotic and blunt: he says the things his parents won't, usually to their faces. A gleeful little snitch.
- Cast as `"david": { "character": "david", "seat": "sofaLeft" }` in the living room. He's child-sized (`scale` in his character file) and voiced by `bf_lily` pitched up (`pitch`).
- With three people talking, give every beat a `"listener"` so reactions land on the right person. Whoever isn't in the exchange watches the speaker automatically.

## Kevin and Janet (the neighbours)

- **Kevin**: next door. Martin's petty rival: two equally petty men in a cold war over fences, hedges, bins and parking. **Martin hates Kevin**, and Kevin gives as good as he gets.
- **Janet**: Kevin's wife and Sandra's friend. Gossips with Sandra about their husbands.
- In the garden they lean over the back fence: `"kevin": { "character": "kevin", "seat": "fenceRight" }`, `"janet": { "character": "janet", "seat": "fenceLeft" }`, and set `"options": { "washingLine": false }` so the washing doesn't hide them.

## Example line

```json
{ "speaker": "martin", "text": "Sandra. Where's my last biscuit?", "emotion": "suspicious", "gesture": "lean_in", "listenerEmotion": "innocent" }
```

See `episodes/ep001-biscuit.json` (33s), `ep002-diet.json` (33s) and `ep004-bins.json` (40s) for complete scripts.
