# Story: character bible, continuity and arcs

The single source of truth is `engine/story/continuity.json`. This page explains it; if the two disagree, the JSON wins. `node src/cli/story.mjs` prints the current state (arcs, open questions, events by status, characters without models).

## Characters

| | Who | Confessional | Model |
|---|---|---|---|
| **Martin** | Delusional, overly dramatic suburban father. Self-important, defensive, prone to ridiculous schemes. | Chair at the family kitchen table | ✔ |
| **Sandra** | Martin's wife, the voice of reason. Sharp, sarcastic, exhausted by Martin, devastating deadpan. | Kitchen island, mug of tea | ✔ |
| **David** | Their eight-year-old son. Brutally honest, unimpressed by adults. | None without approval | ✔ |
| **Kevin** | Next-door neighbour and rival. Sweaty, insecure, territorial, financially irresponsible, status-obsessed. | Driver's seat of his Audi | ✔ |
| **Janet** | Kevin's wife. Polished, intimidating, out of Kevin's league, dismantles his excuses. | Immaculate conservatory | ✔ |
| **Doris** | 82, neighbourhood-watch menace. Knows more than she admits. | Behind net curtains | Approved 2026-12-05: white perm, tortoiseshell glasses, pink cardigan, red mobility scooter; voice bf_isabella (low, slow) |
| **Graham** | 63, lives three streets away; the real "Bella_VIP" (Arc 2). Bowls with Doris. | – | **No model yet** |
| **Brian** | The cat (pilot canon). Silent, contemptuous of Martin. Use sparingly. | – | ✔ |

**Vehicles:** Martin's battered silver Vauxhall Corsa (driveway set). Kevin's white leased Audi A3 on finance (driveway set with { house: "kevin", car: "audi" }; interior as his confessional). Doris's red mobility scooter (props/scooter.js).

## Canon status

Every fact in `events` has a status:

| Status | Meaning | Who can use it |
|---|---|---|
| `draft` | An idea under discussion | Nobody: the checker refuses it |
| `approved` | Dylan approved it for a future episode | Only the anchor that reveals it |
| `canon` | On screen (or locked as canon) | Anchors; memes and confessionals once the audience has seen it |
| `published` | Canon and posted | Everyone |

Each event records `episode` (where it happens), `audience` (when viewers have seen it) and `knownBy` (when each character learns it). A content file declares `continuity: { asOf, references, reveals }`, and `continuity.mjs` stops:

- references to drafts, or to approved storylines in spin-offs;
- spin-offs that mention something before the audience has seen it;
- memes or confessionals that reveal story;
- anchors that reveal something not yet approved;
- characters who aren't in the bible or have no model.

It also warns when a character speaks in a script that references something they don't know yet.

## Arcs

Seven-episode arcs that overlap: the cliffhanger of an arc's E7 opens the next arc.

### Arc 1, "Martin's Secret" (S1 E01–E07): canon

- **Question:** Is Martin having an affair with Janet?
- E01: Sandra finds a burner phone in Martin's Corsa.
- Martin and Janet are seen meeting at a Premier Inn in Swindon (episode to be placed).
- **E07 answer:** a black-market TikTok Shop luxury lip-oil dupe hustle, not an affair. **Protected: never rewrite.**
- The same episode opens Arc 2: Janet unlocks Kevin's phone and finds their joint savings at £0, and a contact called Bella_VIP.
- **Production status:** no scripts, renders or posts exist for E01–E07 yet.

### Arc 2, "Kevin's Secret" (S1 E08–E14): storyline approved 2026-12-05

- **Question:** Who is Bella_VIP, and where has the money gone?
- **Answer (approved, not yet aired):** Kevin has been catfished. "Bella", a 29-year-old supposedly stranded in Dubai, is Graham, 63, from three streets away. Doris recognises him from Tuesday bowls. In the finale, Janet sets up a reunion at a restaurant. Arc 3 setup: Graham has other "customers" on the street.
- Outline: `docs/proposals/ARC2-OUTLINE.md`. The twist (`a2-graham`) is protected.

## Planning an arc

1. One question the whole arc answers, and a protected answer, approved before E1 is written.
2. Plan the false leads: each one must be fair in hindsight. Rewatching should show the real answer was there.
3. Mid-arc twist (around E4) that changes what the question means.
4. E7: payoff plus the next arc's opening question.
5. Spin-offs (memes, confessionals) for each episode, written against what the audience knows by `asOf`.
6. Add every new fact to `continuity.json` as `approved` before the anchor that reveals it is written. Flag significant additions for creative approval.

## Hook and retention engineering

- **Open on the question,** not the setup. The first line is an accusation, a discovery or a suspicious object.
- **Rehook by ~30s:** a cutaway that contradicts what was just said, an arrival, or new evidence.
- **Every episode answers one small question** (the payoff) and **opens a bigger one** (the cliffhanger). A cliffhanger that only repeats the arc question is weak.
- **Dramatic irony:** confessionals let a character lie to camera while the audience knows better, which earns comments.
- **Callbacks** reward loyal viewers, but each episode must work cold.
- **Variety:** rotate the engines (money, status, secrets, misunderstandings, rivalries, schemes). Not every storyline is about cheating.
