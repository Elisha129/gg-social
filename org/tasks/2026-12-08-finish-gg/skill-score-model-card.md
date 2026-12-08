# Model card: GG skill score v1

- **Owner:** skill-score-scientist (Dr. Nili Avraham) · **Reviewed by:** ds-lead (Dr. Gal Hefetz), research-methodologist (Dr. Sarah Ben-Zvi)
- **Accountable:** chief-data-officer (Eitan Rosen) · **Product copy:** pm-skill-score (Guy Harel)
- **Model version:** `v1` (column `skill_scores.model_version`) · **Date:** 08/12/2026
- **Code:** `supabase/migrations/0008_skill_score_data.sql`: view `skill_features_v1`, function `refresh_skill_scores()`
- **Status:** approved for in-app display and the class demo, with the caveats below. **Not yet approved for research claims** (see section 8).

## 1. What it is for

One number per player (0 to 1000) that says how well they play, comparable across games and platforms
("Every game. One rank."), plus one number per player and game. A separate **persistence** measure (hours)
and a **Skilled / Persistent** label say whether a player's achievements run ahead of or behind their hours.

It feeds: profile score ring and player card, Ranks in Find (overall and per game), rivals and teammates
(`/match`), Next game pick, and who counts as an expert in Ask an Expert.

It is **not** for: hiring, money, moderation decisions, or any claim about a real person outside GG.

## 2. Research question it serves

> Does a player's achievement pattern in the games they played predict success in a new game, beyond hours played?

The score is the "achievement pattern" predictor. Persistence is the "hours played" baseline it must beat.
Section 7 is how we test that.

## 3. Inputs

| Input | Table | Source | Notes |
|---|---|---|---|
| Minutes played per game | `player_games.playtime_minutes` | Steam `IPlayerService/GetOwnedGames` | Lifetime minutes. Rows under 60 minutes are ignored. |
| Achievement list and global rarity | `game_achievements.global_percent` | Steam `GetGlobalAchievementPercentagesForApp` | Share of all Steam owners who unlocked it. |
| Player unlocks | `player_achievements` | Steam `GetPlayerAchievements` | Only unlocked achievements are stored. |
| Account status | `profiles.status` | GG | Banned players are excluded. |

Data arrives through the Steam link in settings (`/api/steam/link`, `/api/steam/sync`) and the daily pull in the
private repo `gg-steam-pull`. The Kaggle Gaming Profiles 2025 dataset is used offline for validation only (section 7),
not in production scores. Demo data (`supabase/seed_demo.sql`, `player_games.source = 'demo'`) is synthetic.

## 4. Definition

For player *p* and game *g* (game has achievements, *p* played it 60 minutes or more):

1. **Achievement weight** (rarer counts more): `w(a) = -ln(r(a))`, with `r(a)` the global unlock share clamped
   to [0.001, 1]. A 50 % achievement weighs 0.69, a 5 % one 3.0, a 0.5 % one 5.3. Unknown rarity counts as 50 %.
2. **Rarity share:** `R = sum of w over unlocked / sum of w over all achievements of g` (0 to 1).
3. **Completion:** `C = unlocked / all achievements of g` (0 to 1).
4. **Raw game skill:** `raw = 0.75 R + 0.25 C`.

**Normalisation per game (makes it cross-game).** Within each game, `raw` becomes a percent rank among GG players
of that game (0 to 1), then is shrunk to the middle with a prior worth 3 players:
`skill_g = (n * pr + 1.5) / (n + 3)`, *n* = GG players of that game.
**Per-game score** = `1000 * skill_g`. Per-game percentile = `100 * (1 - rank / n)`.

**Overall.** For the player's *m* scored games:
`overall = (m * (0.8 * mean(skill_g) + 0.2 * (1 - 2 * min(sd(skill_g), 0.5))) + 1) / (m + 2)`.
The 0.2 part is **consistency** (steady across games scores higher than one spike). The `/(m + 2)` part pulls
players with few games toward 500. **GG score** = `1000 * overall`. Percentile = `100 * (1 - rank / N)`.

**Persistence** (hours, kept separate): same per-game percent rank and shrinkage on minutes played,
averaged over games, shown as 0 to 100. Hours never enter the score.

**Skilled vs Persistent.** Across all scored players, fit least squares `skill = a + b * persistence`.
A player above the line (more skill than their hours predict) is **Skilled**; below it, **Persistent**.
The same is done per game. With fewer than 5 players the rule falls back to `skill >= persistence`.

**Refresh.** `refresh_skill_scores()` deletes and rewrites every `v1` row. It runs after each Steam sync and after
the daily pull. It is executable by the service role only.

## 5. Behaviour on the demo data (synthetic, not evidence)

`seed_demo.sql`, fixed seed, 30 players, 12 games, 12 achievements each: 30 overall rows and 150 per-game rows;
overall scores 368 to 737, median 501; 13 Skilled and 17 Persistent; correlation of score with persistence 0.34.
The demo data was generated so that a hidden skill trait drives rare unlocks, so it will always "work".
It shows the pipeline runs end to end. It says nothing about real players.

## 6. Limitations and known risks

- **Population-relative.** Percent ranks are against GG players only, who are not a random sample of Steam players.
  Scores move when new players join. Early on, many games will have under 5 GG players; shrinkage keeps those near 500.
- **Achievements are not skill.** Many achievements reward time or exploration, not skill. Weighting by rarity helps
  but rare can also mean "tedious". Some competitive games (Dota 2, Valorant, League of Legends) have no or few Steam
  achievements and get no score. Non-Steam platforms are not scored in v1.
- **Completionist trait.** A player who completes everything will score high in every game. That may be a trait
  ("thoroughness") rather than skill, which matters for section 7.
- **Fake unlocks.** Achievement unlock tools exist. v1 does not detect them. Planned check: many unlocks with the same
  timestamp, or impossible unlock order.
- **Account ownership.** Linking uses a Steam ID or profile link, not Steam sign-in, so a player could link someone
  else's public account. Profiles enforce one GG account per Steam ID. Steam OpenID is the planned fix (be-steam-integration, appsec-lead).
- **Label near the line.** Players close to the regression line can flip between Skilled and Persistent after a small
  change. The UI calls the score "a rough guide" and shows model v1.
- **Weights are chosen, not learned** (0.75 / 0.25, 0.8 / 0.2, priors 3 and 2). They are transparent defaults to be
  tuned on the validation split only, never on the test split.

## 7. Validation plan (owner: skill-score-validator, Dr. Ofer Levi)

**Hypothesis.** H1: achievement pattern in earlier games predicts performance in a new game better than hours alone.
H0: after controlling for hours, it adds nothing.

**Design: held-out games, temporal.** For each player with at least 3 scored games:

1. Order the player's games by first unlock time (Steam unlock timestamps). The **new game** is the last game started;
   players whose last game started less than 30 days before the data cut are dropped (not enough time to perform).
2. **Predictors** are computed only from the other games and only from unlocks before the new game's first unlock:
   the v1 overall score (re-normalised without the held-out game) and persistence.
3. **Outcome** is the per-game skill percentile in the held-out game, plus, where the Kaggle Gaming Profiles 2025
   data has a performance field for that game (rank, rating, win rate), that field as a second outcome that does not
   come from achievements.
4. **Models:** M0 = hours in the new game + persistence in earlier games; M1 = M0 + GG score.
   Report incremental R², the partial Spearman correlation of score with the outcome given hours, and the
   standardised coefficient, each with 95 % bootstrap confidence intervals resampled by player.
5. **Robustness:** leave-one-game-out across games (no single game drives the result); restrict to skill-gated
   achievements (global rarity under 10 %) to separate skill from completionism; repeat with the non-achievement
   outcome from Kaggle; check by game genre.
6. **Split:** players are split 70 / 30 into tune and test by player id hash before anything is looked at.
   Weights in section 4 may be tuned on the tune split only. The test split is opened once.

**Success criterion.** H1 is supported if the incremental R² of M1 over M0 is above 0 with the 95 % interval
excluding 0 on the test split, and the sign holds on the non-achievement outcome. Effect sizes and failures are
reported either way.

## 8. Review: research-methodologist (Dr. Sarah Ben-Zvi), 08/12/2026

**Decision: sign-off for in-app display and the class demo. Sign-off for research claims withheld until the required
changes below are done and the test-split result exists.**

What I checked: the SQL in `0008_skill_score_data.sql` against section 4 (formulas match), the demo run in section 5,
and the validation design in section 7 for leakage, circularity and sampling.

Required before any research claim (academic report, poster, deck):

1. **Circularity.** With achievement-based predictor and outcome, a positive result may only show that completionists
   complete. The non-achievement outcome (Kaggle performance fields) and the skill-gated-only robustness check in
   section 7 are therefore **mandatory**, not optional. If no non-achievement outcome is available for enough players,
   the claim must be worded as "predicts achievement performance", not "predicts success".
2. **Leakage.** Per-game percent ranks must be recomputed without the held-out game and with only unlocks before its
   start date. Using the production `skill_scores` table directly in the analysis is not allowed. Global rarity
   includes the player's own unlock; at Steam scale this is negligible, but it must be stated.
3. **Sample size.** State the number of players with 3 or more scored games before running anything. Under 100
   players in the test split: report as exploratory, with intervals, no p-value headline.
4. **Pre-registration.** Freeze section 7 (with the split hash) in the repo before the test split is opened.
5. **Demo data.** Never include `source = 'demo'` rows or `@demo.gg.invalid` players in any analysis or figure.

Fine as is for v1 display: the formula is transparent, shrinkage for small games is reasonable, hours are kept out of
the score, and the UI copy calls it a rough guide. Recommended for v2 (not blocking): a neutral band around the
Skilled / Persistent line, and fake-unlock detection before scores are used for rewards.

**Required changes for the code before display: none.** Required changes before research claims: items 1 to 5.

## 9. Sign-off trail

| Role | Decision | Date |
|---|---|---|
| skill-score-scientist | Built v1, model card written | 08/12/2026 |
| ds-lead | Reviewed SQL and demo run; matches card | 08/12/2026 |
| research-methodologist | Display and demo: pass. Research claims: pending items 1 to 5 | 08/12/2026 |
| chief-data-officer | Approves v1 for display; research claim waits for section 7 result | 08/12/2026 |
