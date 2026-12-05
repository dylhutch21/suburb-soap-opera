# Strategy, weekly workflow and production buffer

## Positioning

"Britain's most unhinged animated soap opera." A serialised story that viewers follow daily, told through a hybrid engine:

- **Anchors** move the story. They give people a reason to come back tomorrow (loyalty, follows).
- **Confessionals** make people pick favourites and take sides (attachment, comments).
- **Memes** reach people who have never seen the show, through relatable reactions (discovery, shares).

Each format feeds the next: a meme finds a viewer, a confessional makes them care about a character, and an anchor makes them follow.

## Audience

A broad UK audience, including younger viewers, who know British suburban life (cul-de-sacs, Premier Inns, finance deals, TikTok Shop, nosy neighbours). There are no real audience demographics yet; Buffer doesn't provide them. Check the TikTok and Instagram apps' own analytics before making any audience claims. Never stereotype viewers.

**Tone:** British, understated and petty. The bigger the situation, the more mundane the response. Keep it suitable for a broad audience: one f-word at most, no cruelty aimed at real groups. Vary the story engines: money, status, schemes, secrets, rivalries, misunderstandings, not only cheating.

## Weekly workflow

| Day | Work |
|---|---|
| Mon | Read the weekly analytics review (`docs/ANALYTICS.md`). Pick next week's 7 anchors from the approved arc plan. |
| Mon–Tue | Write 7 anchor scripts plus 7 confessionals and 7 memes against them. `--check` everything. Dylan approves. |
| Tue–Wed | Stills for review, then full renders. Run QA on every item. Write captions. |
| Thu | Dylan schedules the next week manually in Buffer. Update `status.publish.plannedAt` in each content file. Run `story.mjs status`. |
| Daily | 13:00 meme, 17:00 anchor, 19:00 confessional go out. Analytics collect runs on its own (launchd). |
| Fri | Check comments for real responses to answer in confessionals. Note what to test next week. |

## Production buffer

- **Target:** 7 days of approved, rendered and QA-passed content (21 items) ready before anything in that week is posted.
- **Minimum:** 3 days. Below that, stop new arc writing and catch up.
- **Emergency stock:** 3 evergreen memes and 2 evergreen confessionals that reference nothing time-sensitive, for a missed day.
- `node src/cli/story.mjs status` shows each item's approval, render and publication state. Alfred reads the same data from `output/manifest.json`.

## Experimentation

Test one variable at a time, for at least a week (7 posts of that format), against that format's own baseline:

- Meme: overlay framing ("POV:" vs "when…"), reaction character, length (7s vs 12s).
- Confessional: mode (denial vs rant vs advice), strap jokes, which character.
- Anchor: hook type, CTA type (follow vs speculation), rehook timing, cutaway count.

Register tests in `engine/series.json` → `tests` so the analytics report them. A result counts only if it survives the report's multiple-testing correction. Anything else is a hunch.

## Arc 1 production question

Arc 1 is canon, but none of its seven episodes has been made. Either produce S1 E01–E07 before Arc 2, or open the series on Arc 2 with a "previously" recap. That is Dylan's decision.
