# Suburb Soap Opera: rules for every session

Britain's most unhinged animated soap opera. A serialised British animated soap told in three daily formats. The engine lives in `engine/`; the docs are in `docs/`. Story canon is in `engine/story/continuity.json`.

## Non-negotiables

1. **Canon is protected.** Arc 1 "Martin's Secret" (S1 E01–E07) is canon. Its answer, the lip-oil dupe TikTok Shop hustle (not an affair), is never rewritten. Nothing becomes canon without Dylan's approval. Arc 2's answers (Bella_VIP, the money) are **not canon** until he approves a storyline. Flag every significant addition to canon for creative approval.
2. **Approval before render.** Show the full script and get approval first. A full render of a Series 1 item needs `status.script: "approved"`; `make.mjs` enforces this. `--test`, `--stills` and `--thumb` are allowed on drafts; test renders go to `build/` and are never publishable. Don't render large batches without approval.
3. **Never publish or schedule.** Nothing goes to Buffer, TikTok or Instagram unless Dylan explicitly authorises that specific post. He schedules manually.
4. **Never fabricate.** No invented analytics, trending audio, search volume, viewer comments or platform data. If a number has no real source, it is null or "unavailable".
5. **Don't destroy.** Never overwrite a completed episode, delete assets or touch scheduled content. Use git; the pilot is tagged `pilot-baseline`. Commit only when asked, then push.
6. **No surprise costs.** No paid APIs or external services without asking. Everything in the pipeline runs locally and free.
7. **Don't claim it works until it's tested.** Report what was verified (render, stills, QA) and what wasn't.
8. **Secrets.** Never read `alfred.secrets.local`. Never request or display the Buffer API key (Keychain only). Nothing Jeeves-related goes in this repo.
9. **Audience.** Keep it suitable for a broad audience, including younger viewers. Max one f-word per video. Don't stereotype viewers, and not every storyline is about cheating.
10. **David** gets no confessional without approval. **Doris** was approved on 2026-12-05 (`characters/doris.json`). **Graham** was approved on 2026-12-06 (`characters/graham.json`).

## Daily schedule (UK time)

| Slot | Format | Job |
|---|---|---|
| 13:00 | Meme (7–12s) | Discovery: reach people who've never seen the show |
| 17:00 | Anchor episode (~65s incl. 2s end card) | Loyalty: the story; one numbered episode per day |
| 19:00 | Confessional (15–20s) | Attachment: make people care about a character |

Set in `engine/series.json` → `schedule`.

## Working rules

- Read `docs/FORMATS.md` before writing any script, `docs/STORY.md` before touching story, `docs/ENGINE.md` before changing the engine.
- Check every script: `node src/cli/make.mjs <file> --check` (format, script and continuity rules). Then QA: `node src/cli/qa.mjs <file>`.
- Ask Dylan for the length and the absurdity and darkness ratings if the brief doesn't give them.
- Nobody stands in front of the speaker. The camera avoids it and QA fails on `<id>.staging.txt` when it can't. Fix it in the staging (seat or `nudge`); see `docs/ENGINE.md` "Staging rule".
- Keep pacing quick. Write the post caption `.txt` after each render.
- Pilot episodes (`engine/episodes/`, the 21-video test) keep their own rules in `engine/SCRIPT_GUIDE.md`. They are finished: don't edit them.
