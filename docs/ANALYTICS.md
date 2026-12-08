# Analytics and Alfred

## What is collected

`engine/src/analytics/` pulls post metrics from Buffer into a local SQLite database (`engine/output/analytics/analytics.db`). Daily and weekly markdown reports and a dashboard go to the analytics export folder. launchd runs it: `com.suburbsoapopera.analytics.{collect,daily,weekly}`.

```bash
node src/cli/analytics.mjs status                      # what's stored, last fetch, each post's milestones
node src/cli/analytics.mjs collect [--force]           # fetch from Buffer now
node src/cli/analytics.mjs daily | weekly | dashboard  # write the reports
node src/cli/analytics.mjs followers tiktok 1234       # record a real follower count (Buffer has none)
node src/cli/analytics.mjs link <postId> <contentId>   # fix a post that wasn't matched
node src/cli/analytics.mjs schedule install|uninstall|status
```

Posts are matched to content by uploaded file name (start it with the content id, e.g. `s1e08-….mp4`) or by the first line of the caption `.txt`. Matching works for pilot episodes and for Series 1 items in `content/`.

## By format

Each post carries `format` (meme, confessional, anchor, pilot, or null if unmatched). The weekly review has a **By format** table: median views, shares, comments, likes and saves per 1,000 views, and completion, at 24h, per platform. Judge each format on its own job:

| Format | Job | Watch |
|---|---|---|
| Meme | Discovery | Views, shares per 1k |
| Confessional | Attachment | Comments and shares per 1k |
| Anchor | Loyalty | Completion, comments per 1k, follower growth on anchor days |

Never rank formats against each other on raw views.

## Not available (never estimate these)

Buffer does not provide: follows per post, profile visits, non-follower reach, retention curves (only average watch time, so "completion" is a proxy that can exceed 100% with rewatches), returning viewers, search traffic, demographics or TikTok saves. Read these in the TikTok and Instagram apps. Follower counts come only from manual `followers` entries.

## Current issues (2026-12-08)

- **Fixed 2026-12-08: the launchd jobs pointed at the old `3D Content` folder.** They failed with MODULE_NOT_FOUND from 2026-12-03 to 2026-12-08, so readings due in that gap are missing for good (they show as `missed`). They were reinstalled from this repo with `schedule install`, and the first collection fetched all 42 posts.
- **Instagram posts for Eps 4–6 show no numbers** after more than 70h. Check in Buffer that they actually went out.

## Alfred (social media HQ)

Alfred (the local dashboard) reads `engine/output/manifest.json`, which `story.mjs status` and every real render rebuild. It has one entry per content item, plus `output/<kind>/<id>.meta.json` beside each video.

Fields: `id, format, title, series, episode, arc, arcEpisode, characters, theme, hook, conflict, comedy, rehook, payoff, cliffhanger, cta {type, text}, question, newQuestion, audio {source, requirement, file}, canon, continuity, runtime, estimatedRuntime, caption, hashtags, thumbnail, video, render {status, renderedAt}, approval, publication {status, plannedAt, publishedAt, posts}, tags`.

Fields with no real source are `null`. Alfred should show the schedule slot (from `series.json` → `schedule`), approval state and QA state, and must never post. Publication stays manual.
