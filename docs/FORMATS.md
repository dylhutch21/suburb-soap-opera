# Formats

Three formats a day, each with a different job. Every content file lives in `engine/content/<kind>/<id>.json` and is checked by `node src/cli/make.mjs <file> --check`. Limits are in `engine/series.json` → `formats`.

| | Meme | Confessional | Anchor |
|---|---|---|---|
| Slot | 13:00 | 19:00 | 17:00 |
| Job | Discovery | Attachment | Loyalty |
| Length | 7–12s | 15–20s | 62–68s (target 65s incl. 2s end card) |
| Canon | Non-canonical | Canon, reveals nothing | Canon: the only place the story moves |
| Numbered | Never | No | Yes: "SERIES 1 • EP 08" |
| Sound | Silent render; trending sound added in-app | Generated voice | Generated voices, drama sting, optional licensed music |
| Render profile | MEME | CONFESSIONAL | ANCHOR |
| Output | `output/meme/` | `output/confessional/` | `output/anchor/` |

## Meme (render profile MEME)

A reusable character reaction plus a relatable text overlay. It has to work for someone who has never seen the show.

- **Reaction:** one of `engine/reactions/*.json`. These are reusable: character, set, seat, emotion beats with relative weights, and shots placed as fractions of the run. Current reactions: `sandra-disappointed-stare`, `martin-looking-guilty`, `kevin-getting-defensive`, `janet-disgusted`, `david-unimpressed`. Add more as needed.
- **Overlay:** required, 70 characters or fewer, top of frame. "POV:" and "when he says…" framings travel best. Must be readable and funny with the sound off.
- **Audio:** the render is silent. Each meme carries an `audio.requirement`: what kind of sound, and where its punch should land (the shot change). The sound is chosen in the TikTok or Instagram app at upload. Never claim a sound is trending without checking it in-app on the day, and check reuse rights on each platform. A licensed local file can be mixed in instead with `audio.file`.
- **Montage:** `reactions: [...]` cuts several reactions together (see `docs/ENGINE.md`, "Launch trailers"). Use shot `frame` to keep faces under the overlay.
- **Rules:** no episode number. Never reveals story (`continuity.reveals` must be empty). References only events the audience has already seen. Should loop cleanly (`loop: true`).

```json
{ "id": "m001-just-a-friend", "kind": "meme", "title": "…", "duration": 9,
  "reaction": "sandra-disappointed-stare",
  "overlay": { "text": "POV: he says she's \"just a friend\"" },
  "audio": { "requirement": "…punch at 4.5s…", "source": "platform-native" },
  "loop": true, "canon": "non-canonical",
  "meta": { "theme": "…", "hook": "absurd premise", "comedy": "deadpan" },
  "continuity": { "asOf": null, "references": [] },
  "status": { "script": "draft" } }
```

## Confessional (render profile CONFESSIONAL)

One character talking to camera in their own set, reality-TV style. It builds attachment. It **never reveals story**: new information belongs in anchors.

- **Sets** (`web/engine/environments/confessional.js`): Martin on a chair at the family kitchen table (the real kitchen set); Sandra at the kitchen island with a mug of tea; Kevin in the driver's seat of his Audi; Janet in her immaculate conservatory; Doris behind the net curtains (set built, no character model yet). **David has no confessional without approval.**
- **Strap:** name plus a one-line sub-title (`strap.sub`), shown from 0.3s to 4.5s.
- **Camera:** fixed confessional framing (`shotBase: "wide"`). Use `"shot": "zoom"` on one beat for a punch-in on the reaction line.
- **Modes** (`meta.mode`): confessional, statement, comment response, rant, opinion, denial, advice, mock interview, reaction, announcement, review.
- **Continuity:** `continuity.asOf` (the last anchor the audience has seen when it airs) is required. A character may only talk about what they know by then; the checker warns if not.
- **Comment responses:** only answer real comments that Dylan supplies. Never invent a viewer comment.

- **End card (optional):** `endCard: { kicker, text, footer, duration }` for a teaser that advertises the series. `duration` then includes the card.

## Trailer

Cut from finished anchor episodes with `src/cli/trailer.mjs` (`content/trailer/<id>.json`): whole lines only, a beat of black and a boom between clips, a "SERIES 1 • TRAILER" pill throughout, and an end card. No new lines and no new canon. Caption files start `Series 1 Trailer┃`.

## Anchor (render profile ANCHOR)

The story. Several scenes, any sets, confessional cutaways, a numbered episode indicator, then a hard cut to a 2s black end card with the drama sting.

### Retention architecture (~65s)

| Time | Beat | Rule |
|---|---|---|
| 0–3s | **Hook** | Open on the question or the shock: no preamble, no "previously". The indicator pill shows for the first ~4s. |
| 3–25s | Setup | Who wants what, and what's in the way. Must make sense to a newcomer. |
| ~30s | **Rehook** | A new turn just before halfway (cutaway, new evidence, arrival). |
| 30–55s | Escalation | Each exchange reveals, lands a joke, raises tension or sets up a payoff. |
| ~55s | **Payoff** | Answer this episode's own question. |
| ~58–63s | **Cliffhanger** | Open a NEW question. Hard cut, no fade. |
| last 2s | **End card** | Black, white text, sting. A CTA of 6 words or fewer that fits the cliffhanger. |

### Fields

`meta` needs `series`, `episode`, `arc`, `arcEpisode`, `hook`, `payoff`, `cliffhanger` (from the vocabularies in `formats.mjs`), `cta.type` (follow, speculation, loyalty, discussion or judgement) and `cta.text`, plus `question`, `newQuestion` and `rehook`. The end card uses `endCard.text`, then `meta.cta.text`, then "TO BE CONTINUED.".

Each entry in `scenes` is a normal scene (`environment`, `cast`, `beats`) or a cutaway: `{ "confessional": "kevin", "beats": [...] }`. Scenes run at their natural length and are joined; aim the word count at ~150 words for 63s of story.

`continuity.reveals` lists the events this episode puts on screen. They must already be in `story/continuity.json` as approved.

### CTAs

Match the CTA to the cliffhanger. The end card has three tiers on near-black: a small grey kicker, the CTA large in white (written in normal case; `\n` for line breaks), and a small grey footer. The kicker and footer come from the CTA type (`series.json` → `formats.anchor.endCard.byCta`), and `endCard.kicker` / `endCard.footer` override them:

| CTA type | Kicker | Example CTA | Footer |
|---|---|---|---|
| follow | TO BE CONTINUED | Follow for Part 2. | SUBURB SOAP OPERA |
| speculation, discussion, judgement | THE VERDICT | Is Martin lying? | LET US KNOW IN THE COMMENTS |
| loyalty | CHOOSE YOUR SIDE | TEAM MARTIN\nOR\nTEAM KEVIN? | SUBURB SOAP OPERA |

Never "like and subscribe" stacks.

## Overlays and subtitles

**Top safe zone:** TikTok's search bar and For You tabs cover the top 12% of the frame (about 230px of 1920). All readable text (episode tag, titles, meme overlays, phone screens) sits below it; `Overlays.js` clamps `indicator` and `text` overlays to it, whatever `top` a script sets.

Overlays are timed HTML layers (`web/engine/ui/Overlays.js`) inside the safe area: `indicator` (episode pill, upper left), `text` (meme overlay), `strap` (confessional name) and `badge` (thumbnails). Captions are word-highlighted. Presets per format are in `series.json` → `formats.<kind>`: memes sit lower (0.70) under the overlay, confessionals at 0.72, anchors use the standard position.

## Thumbnails

Rendered with the video (`--thumb [seconds]` to redo): a clean frame (no subtitles, episode pill or phone screens) plus a badge in the lower third, clear of faces and inside the profile grid's 3:4 crop. Anchors get "SERIES 1 • EP 08". Confessionals get the character's name. Memes get optional `thumbnail.text`.

Anchors choose their own cover: a close-up of one character, given a shocked face. Who gets it rotates by episode (Sandra, Kevin, Martin, Doris, Janet, David, then round again; the first in that order with a close-up in the episode), so covers don't all show the same person. Override with `thumbnail.character` and `thumbnail.expression`, or pin an exact frame with `thumbnail.at` and `thumbnail.scene`.

## Captions

Write `output/<kind>/<id>.txt` after each render. It is matched to the Buffer post by its first line, so keep that line unique.

- Under 2,200 characters including hashtags; aim for one or two lines.
- Anchors start with `Season X Episode Y┃` (heavy vertical bar U+2503, no spaces around it), then the caption, e.g. `Season 1 Episode 1┃Sandra found his burner phone in a sock.`
- The first line gives a reason to comment (a question, a side to take). Anchors: "Who is Bella_VIP? Wrong answers only." Confessionals: in-character. Memes: relatable, no show knowledge needed.
- 3–5 hashtags at the end, mixed reach: `#suburbsoapopera` plus one broad tag and one or two specific to the video. Never 10 or more.
- Never invent a number, a quote or a comment.

## QA scorecards

`node src/cli/qa.mjs <file> [--write]` measures the technical half from the rendered file: format and continuity rules, approval, 1080×1920 30fps H.264/AAC, runtime range, loudness ≈ -14 LUFS (memes: silent), the black end card and episode indicator (anchors), captions, thumbnail, post caption and metadata. It then prints the creative questions for the format, scored 1–5 by a person. Publish only with every technical check passing and 4+ on every creative line.
