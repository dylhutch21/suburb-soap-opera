# Script writing guide (pilot episodes)

> **Pilot only.** These rules cover the 21-episode pilot test in `episodes/` (33–63s single-scene sketches). Series 1 uses three formats (meme, confessional, anchor) with their own standards: see `../docs/FORMATS.md`, `../docs/STORY.md` and the rules in `../CLAUDE.md`. The creative direction below (tone, characters, performance directions) still applies to Series 1, within the broad-audience rule in CLAUDE.md.

Rules for every episode script in `episodes/`, whether a person or an automated writer produces it.
Rules marked **[checked]** are enforced by `src/pipeline/validate.mjs`: a script that breaks one will not render.

## Creative direction

This sits above every technical rule below. If a script follows all the rules but isn't funny, it isn't done.

### Philosophy

- Suburb Soap Opera is a dark, absurdist animated sitcom set in an otherwise unremarkable British suburb.
- The comedy comes from ordinary domestic life colliding with extraordinary human irrationality.
- The world should feel familiar at first: mediocre furniture, petty neighbour disputes, unhappy marriages, school runs, supermarket shopping, trivial household rows. Underneath, the universe is increasingly deranged.
- Characters treat ridiculous situations with complete sincerity and never acknowledge they're in a comedy. **The more extraordinary the situation, the more mundane the response.**
- The humour is distinctly British: understated, petty, sarcastic, uncomfortable, occasionally cruel and frequently absurd. The joke is in the logic, not in shouting.
- The goal isn't pleasant, mildly amusing content. It's moments that make viewers laugh unexpectedly, question what they just watched and send it to someone. The audience should never get comfortable predicting what happens next.
- Relatability earns attention. Absurdity earns shares. Character attachment earns followers.
- Callbacks to earlier episodes are welcome, but every episode must work on its own.

### The brief: absurdity, darkness and mechanism

Before writing, every episode gets two ratings from Dylan, like the length. Ask for them if the brief doesn't give them; don't choose them yourself.

**Absurdity (1–10)**

| Level | Feel | Example |
|---|---|---|
| 1–2 | Observational | Martin complains about the price of a Freddo. |
| 3–4 | Exaggerated | Martin keeps a spreadsheet of Sandra's biscuit consumption. |
| 5–6 | Ridiculous | Martin holds a disciplinary hearing for Brian. |
| 7–8 | Surreal | Martin declares war on Kevin's household. |
| 9–10 | Completely deranged | Martin is found living under Kevin's patio. Nobody seems particularly surprised. |

**Darkness (1–10)**

| Level | Feel | What it allows |
|---|---|---|
| 1–2 | Harmless | Ordinary domestic disagreements. |
| 3–4 | Uncomfortable | Brutal honesty, humiliation, passive aggression. |
| 5–6 | Morally questionable | Deception, betrayal, revenge, malicious pettiness. |
| 7–8 | Dark comedy | Macabre implications, disturbing revelations, non-graphic fictional violence. |
| 9–10 | Extreme black comedy | Existential horror, catastrophic consequences, deeply unsettling absurdity. |

Calibration: The Last Biscuit is about 2/2, Kevin's Revenge about 5/5 and The Vigil about 6/6.

**Comedy mechanism.** Pick one main mechanism per episode (others can appear along the way) and name it at the top of the script shown to Dylan. Vary it from episode to episode so the audience can't learn the rhythm.

| Mechanism | How it works | Example |
|---|---|---|
| Escalation | A minor problem becomes increasingly ridiculous. | A wheelie bin dispute becomes a diplomatic crisis. |
| Horrifying revelation | Someone casually reveals something deeply concerning. | Sandra finds out why Martin hasn't paid council tax since 2009. |
| Anti-climax | An elaborate setup leads to a mundane conclusion. | Martin's emergency family meeting is about a missing teaspoon. |
| Literal interpretation | Someone takes something far too literally. | Martin takes the neighbourhood watch far too seriously. |
| Dramatic irony | The audience understands something a character doesn't. | Brian is visibly responsible for something Martin blames on Kevin. |
| Role reversal | The expected dynamic is inverted. | David puts Martin on a performance improvement plan. |
| False competence | Martin confidently demonstrates his incompetence. | Martin explains why the dishwasher is plumbed into the radiator. |
| Casual insanity | An extraordinary event gets a mundane response. | Sandra asks if Martin's finished his tea before dealing with the police outside. |
| Visual contradiction | The animation contradicts the dialogue. | Martin insists Brian respects him while Brian snubs him. (Only use actions the engine can perform; new ones need building first.) |
| Misdirection | The viewer thinks the conversation is about something else entirely. | What sounds like an affair turns out to be Martin shopping at Lidl. |

**[checked] Tags.** Every episode records its brief in a `tags` block, which the build requires:

```json
"tags": { "absurdity": 5, "darkness": 4, "relatability": 4, "mechanism": "role reversal", "dynamic": "Martin vs Brian", "subject": "the cat", "hook": "absurd premise", "punchline": "topper" }
```

- `absurdity`, `darkness`: whole numbers 1–10 from Dylan's brief.
- `mechanism`: the main comedy mechanism, written in lower case as in the table above (`escalation`, `horrifying revelation`, `anti-climax`, `literal interpretation`, `dramatic irony`, `role reversal`, `false competence`, `casual insanity`, `visual contradiction`, `misdirection`).
- `dynamic`: the relationship the episode is about: `Martin vs Sandra`, `Martin vs Brian`, `Martin vs Kevin`, `David exposes the family` or `Sandra and Janet`. (The list lives in `series.json` → `tags.dynamics`; add a new one there.)
- `relatability`: 1–10, how familiar the situation is to an ordinary UK household (10 = everyone has had this row; 1 = nobody has).
- `subject`: what it's about: `food`, `diet and health`, `household bills`, `chores and rotas`, `occasions and holidays`, `the cat`, `school and parenting`, `neighbour feud`, `secrets and lies`, `home and garden` or `marriage`. (From `series.json` → `tags.subjects`.)
- `hook`: how the first line grabs:

| Hook | First line | Example |
|---|---|---|
| `accusation` | Someone is blamed straight away. | "Sandra. Where's my last biscuit?" |
| `innocent question` | A harmless question that opens a trapdoor. | "David, how was school today?" |
| `announcement` | A character declares something. | "Right. I've officially started a diet." |
| `complaint` | A grievance, often paranoid. | "Why is the cat staring at me?" |
| `rumour` | Second-hand gossip. | "Janet says you've been seeing someone on Thursdays." |
| `absurd premise` | The situation itself is already ridiculous. | "Why are you keeping a diary of Kevin's hot tub?" |
| `mid-situation` | We join something already under way. | "Martin. It's three in the morning." |

- `punchline`: what kind of last line lands it:

| Punchline | What it does | Example |
|---|---|---|
| `comeback` | A sharp reply deflates the other person. | "Sandra. You live here." |
| `doubling down` | Martin digs in after being caught. | "Those are diet crumbs." |
| `topper` | A last detail makes it worse. | "Four." / "Both slippers." |
| `callback` | Brings back something from earlier. | "The Victorians didn't have ladders." |
| `reversal` | The tables turn on the speaker. | "Brian sleeps on the sofa." |
| `reveal` | New information recasts everything. | "When Kevin got a hot tub." |
| `confession` | Someone admits something awful. | "I've already done a poo in it." |
| `threat` | An over-the-top threat. | "I'll make you into a crumble next." |
| `outburst` | Pent-up feeling explodes. | "I fucking hate that cat. And he knows it." |

Everything else is worked out from the script: cast combination (e.g. "Martin + Sandra + Brian"), who speaks, set, night or day, length, word count, f-word, mild swears, malfunction (a `glitch` action beat; tracked as a test in the weekly review), props, and whether the video and caption exist. `node src/cli/catalogue.mjs` writes it all to `output/catalogue.csv` (opens in Excel or Google Sheets) and `output/catalogue.json`; every full render refreshes them.

### Characters

- **Martin, the delusional protagonist.** Believes he's the last competent man in Britain: rational, principled and unfairly persecuted. He cannot admit he's wrong. He would rather spend £400 proving a point than admit he wasted £4. He always has the ridiculous justification.
- **Sandra, the desensitised realist.** Years with Martin mean very little surprises her. She cares more about whether his latest disaster will inconvenience her than about the disaster itself. Her reaction is often disproportionate in the opposite direction to Martin's. She's the straight man who calls it out.
- **David, the accidental antagonist.** The honesty of a child and the observational skills of a prosecuting barrister. He exposes uncomfortable truths without understanding the consequences, and can dismantle Martin's whole argument in one sentence.
- **Brian, the silent sociopath.** His motives are never explained, and he seems to understand far more than a cat should. He actively undermines Martin, and Sandra finds everything he does adorable.
- **Kevin, the eternal nemesis.** Martin's opposite and his mirror. Their hatred is mutual, petty and disproportionate, and neither can let the other enjoy even the smallest victory.
- **Janet, the intelligence network.** Knows everything happening in the neighbourhood. She delivers devastating information as innocent gossip and starts conflicts without ever appearing responsible.

### Structure

1. **Hook (first line, within 2 seconds):** open mid-conflict and create an immediate information gap, so the viewer instinctively wants the answer. **If the opening line could plausibly start an uninteresting conversation in a real household, rewrite it.**

   | Weak | Stronger |
   |---|---|
   | Sandra, have you seen my slippers? | Sandra, why is Kevin wearing my slippers? |
   | David, what have you done? | David, why does your teacher think I'm dead? |
   | Sandra, we need to talk about Brian. | Sandra, your cat has cost me my job. |
   | I've had enough of Kevin. | Sandra, I've reported Kevin to the United Nations. |
   | What are you doing, Martin? | Martin, why is there a priest in the conservatory? |

2. **Payoffs throughout:** don't save all the comedy for the end. A 33s episode needs **at least three distinct payoffs**, with the strongest saved for last. Every exchange must reveal information, land a joke, raise tension, escalate the situation or set up a later payoff; if it does none of these, cut it.
3. **Punchline (final 2–3 seconds):** a short line, ideally 1–4 words, that reframes everything.
4. **Button:** end on a reaction (`"reaction": true`) or a look to camera (`"look": "camera"`). Leave about 1.2–1.6s of `pauseAfter` on the last beat so it lands.

## Format

- Vertical short-form. **[checked]** Minimum **33 seconds**. The length is chosen per video from **33s, 40s, 50s or 63s** (`format.duration`); don't pick one yourself, use what the brief says.
- Growth plan: 33s and 40s episodes grow the account; 63s (1:03) episodes are for monetisation once it's big (they clear TikTok's 1-minute minimum for Creator Rewards).
- Domestic sketch in one environment, usually Martin and Sandra, with Brian, David, Kevin or Janet joining when they serve the joke.
- Recurring cast: **Martin** (`martin`, armchair, voice `bm_george`) and **Sandra** (`sandra`, sofa, voice `bf_emma`).
- Hair (`characters/<id>.json` → `hair`): two looks. **Classic** (the default) is the blocky hair every episode so far uses. **Sculpted** is a Mii-style shell built from big flat panels (like the heads), with a pointed fringe: add `"sculpted": true` to `hair` to switch a character over. Styles for both: `short`, `bob`, `bun`, `spiky`, `buzz`, `quiff`, `bald`. Sculpted-only styles (they switch sculpted on by themselves): `long`, `bangs` (long with a straight blunt fringe), `wavy`, `curly`, `pixie`, `ponytail`, `pigtails`, `topknot`, `shag` (shoulder-length, straight fringe, choppy layers), `waves` (long, straight fringe, big waves), `crew` (short with blade tufts, pairs with a beard), `crop` (short, slightly tufted). For `ponytail`/`pigtails`, `"tie": "#hex"` sets the hair-tie colour. Sculpted extras: `"part"` -1 to 1 sweeps the fringe to one side. `spiky` takes `"spikes"` (how many) and `"spikeLength"` (1 = default height, 0.7 = shorter) and `"sideSpikes"` (extra tufts per side above the ears). Facial hair goes in `extras`: `"beard"` (full beard, colour from `beardColor` or the hair), `"moustache"`, `"stubble"`. Don't change a recurring character's look mid-series without a reason.
- **Brian** (`brian`): their ginger tabby cat. Optional; add him when he's part of the joke. **Martin hates Brian** (and Brian knows it); Sandra adores him and always takes his side. Brian never talks.
- **[checked]** Environments (`environment.type`):
  - `livingRoom`: sofa and armchair.
  - `garden`: the back garden (bench, white plastic patio chair, fence, washing line, gnome).
  - `bedroom`: night time, both sitting up in a double bed under the duvet ("Live Laugh Love" above the headboard). Seats `bedLeft` (Sandra) and `bedRight` (Martin).
  - `kitchen`: daytime, both on chairs at a round kitchen table, with the units, sink, dishwasher, hob and fridge behind. Seats `chairLeft` (Sandra), `chairRight` (Martin), `chairSide` (David). Brian can sit on the `worktop` (Martin hates this) or the `floor`.
  All three accept `sofa` (Sandra) and `armchair` (Martin), so a script can switch sets by changing only the type.
- **[checked]** Props (`environment.options.props`): `poo` (bedroom; on Martin's side of the bed, with stink lines); `dishwasher` and `yoghurt` (kitchen; the dishwasher has its door open with plates in Martin's system, the yoghurt pot is furry); `chainsaw`, `flask` and `border` (garden; the garden also has `"night": true`). `hotTub` (bedroom): Kevin's hot tub next door, a separate night-time corner seen only through `"shot": "insert", "shotTarget": "hotTub"` cutaways. Seat people in it with `hotTubLeft`/`hotTubRight`, give them `"lookAt": "<cast id or camera>"` so they don't turn towards the bedroom, and `"overrides": { "swim": "trunks" }` (topless) or `{ "swim": "bikini", "bikini": "#e8457a" }`. Show a prop with an insert shot on the line that reveals it: `"shot": "insert", "shotTarget": "poo"` (the line plays over the cutaway).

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

## Post caption

The last step, once the full video has rendered: write the TikTok/Instagram caption to `output/<episode id>.txt`, next to the `.mp4` and `.srt` (UTF-8, so emojis are fine). `make.mjs` reminds you if it's missing. Format:

```text
<one punchy line about the situation, usually ending in an emoji>
Wait for the last line 😭
<one specific question that invites comments>

#suburbsoapopera #britishhumour #animation #fyp #<tag>
```

Always `#animation` and `#fyp`, plus one episode-specific tag; never `#3danimation`. Don't repeat the video's first line word for word.

## Example line

```json
{ "speaker": "martin", "text": "Sandra. Where's my last biscuit?", "emotion": "suspicious", "gesture": "lean_in", "listenerEmotion": "innocent" }
```

See `episodes/ep001-biscuit.json` (33s), `ep002-diet.json` (33s) and `ep004-bins.json` (40s) for complete scripts.

## Analytics

Free, local and automatic. It reads TikTok and Instagram numbers from Buffer, stores them in SQLite and writes briefings. `npm run analytics -- <command>` (or `node --no-warnings src/cli/analytics.mjs <command>`):

| Command | What it does |
|---|---|
| `collect [--force]` | Fetch from Buffer if due (hourly while a post is under 82h old, else every 6h), update the database and dashboard |
| `daily` / `weekly` | Write the daily briefing / weekly strategic review (collects first) |
| `dashboard` | Rebuild `output/analytics/dashboard.html` (opens in any browser, works offline) |
| `status` | What's collected, each post's 2/24/48/72h numbers, flags |
| `import <file>` | Load posts saved from the Buffer MCP in a Claude session (when the scheduled collector can't run) |
| `followers <tiktok\|instagram> <count>` | Record a follower count from the app; Buffer doesn't provide followers |
| `link <post id> <episode id>` | Fix a post matched to the wrong episode, or not matched |
| `schedule install [--export-dir <folder>]` / `uninstall` / `status` | The launchd jobs: hourly collection, daily briefing 07:30, weekly review Mondays 07:40. `--export-dir` also copies the latest briefing and review to a folder (e.g. a synced notes folder) |

**Buffer key.** The scheduled jobs use Buffer's API (the same data as the Buffer MCP) with a personal key from Buffer → Settings → API, kept in the macOS Keychain, never in the repo. To store it, run this and paste the key at the prompt: `security add-generic-password -a "$USER" -s suburb-soap-opera-buffer -w`.

**How it works.** Every episode is classified in the database (`output/analytics/analytics.db`) when it renders, before it's published. Each Buffer post is matched to its episode by uploaded file name or the caption's first line, and its tags at publication are frozen. Each Buffer measurement is stored with its age (hours from posting to when Buffer measured it). A post's 2/24/48/72h figures are the measurement nearest each age within a window (1–4h, 18–30h, 42–54h, 66–80h). If there is none, the figure is marked missed or pending; nothing is interpolated. Buffer refreshes about once a day, so 2h is often missed.

**What's measured.**
- Views, reach (Instagram), share rate, comment rate, like rate, save rate (Instagram), engagement rate, average watch time.
- Completion: average watch ÷ length. Buffer has no retention curve.
- Follower conversion: account-level, from recorded follower counts.
- Breakout: at least 2× the median of the previous 10 posts on the same platform at the same age. Needs 5 earlier posts.
- "What goes with stronger performance": each tag value against the rest, separately per platform and pooled, with sample sizes. Results are corrected for testing many tags at once, and nothing is judged with fewer than 5 episodes on either side.
- Darkness vs performance, with posting order held constant, and vs follower growth where follower readings allow.
- Fatigue: falling runs and heavy rotation. Possible restrictions: failed posts, no numbers after 30h, 24h views under 15% of typical.

All of these are correlations, not causes. **Before pitching a new episode**, read the latest weekly review (or run `status`): mention what the evidence supports and what is still too thin to call, and offer one of its concepts. The suggested mix and concepts are suggestions; Dylan makes the creative calls and approves every script.

## Starting a new series

The engine is shared; everything that makes it *this* show is in `series.json` plus the creative files below. To spin up a new show (a new concept, or to jump on a trend), copy the engine into its own folder and repo, then open a fresh Claude Code chat there.

```bash
cp -R "/Users/dylanhutchinson/Repositories/3D Content/engine" ~/Repositories/<new-series>
cd ~/Repositories/<new-series> && rm -rf episodes/* output build && git init
```

Keep `node_modules` and `.cache` (the voice model and cached lines), or run `npm install` again.

**1. Edit `series.json`.** Every field must be unique to the new show, or the two series will collide:

| Field | What it is | Collides if shared |
|---|---|---|
| `name` | Show name on the briefings, weekly review and dashboard | No, but confusing |
| `account` | The Buffer channel name for this show's TikTok/Instagram (`SERIES_ACCOUNT` env overrides) | Analytics would mix both shows |
| `keychainItem` | macOS Keychain item holding the Buffer API key. Same Buffer login: reuse the item; different login: new item | Only if the Buffer logins differ |
| `scheduleLabel` | launchd label prefix for the hourly/daily/weekly jobs | **Yes: installing would overwrite the other show's jobs** |
| `port` | Preview server port (`ENGINE_PORT` env overrides) | Only when both previews run at once |
| `cast.order` | Character ids in the order cast lists are written | No |
| `cast.tracked` | Characters whose presence the analytics test (`"id": "Label in it"`) | No |
| `cast.groups` | Named sets of characters, e.g. `"neighbours": ["kevin", "janet"]` | No |
| `tags.dynamics`, `tags.subjects` | The relationship and subject vocab the validator accepts | No |
| `tags.mechanisms`, `tags.hooks`, `tags.punchlines` | Optional; leave out to use the shared defaults in `src/series.mjs` | No |
| `tests` | Tags you're deliberately testing, reported weekly even with a small sample | No |

**2. Replace the creative files:**
- `characters/*.json`: the cast (look, voice, pitch). `Character.js` builds any human and `Cat.js` the cat; colours in `web/engine/characters/palettes.js`.
- `web/engine/environments/*.js`: sets and props. Each `build()` returns seats, props and camera hints; register new ones in `environments/index.js` and the seat/prop lists in `src/pipeline/validate.mjs`.
- `SCRIPT_GUIDE.md`: the creative direction, characters, caption format and hashtags for the new show. The format, pacing, performance directions and analytics sections carry over.
- `src/branding/pfpPresets.mjs`: profile-picture designs.

**3. Analytics.** Store the Buffer key under the new `keychainItem` if it's a different Buffer login (see "Analytics"), then `npm run analytics -- schedule install --export-dir "<vault folder for this show>"`. Each show has its own database in its own `output/analytics`, so comparisons stay within a show; a new show needs about 10 posts before correlations mean anything. Jeeves only reads the Suburb Soap Opera export folder; a second show needs its folder added on the Jeeves side.

