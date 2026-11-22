# Edge-case checklist

Every edge case listed in [RULES.md](RULES.md#edge-cases-each-must-have-a-test) and the tests that cover it. Test files live in `packages/engine/src/`.

Each covering test is tagged with a comment of the form:

```ts
// RULES.md edge case: <title exactly as in RULES.md>
```

`pnpm lint` runs [`scripts/check-edge-cases.mjs`](../scripts/check-edge-cases.mjs), which fails if an edge case in RULES.md has no tagged test or no row in this table, or if a tag names an edge case that RULES.md does not list. It checks that the tests exist, not that they are right: that is what this table is for.

| Edge case                             | Tests                                                                                                                                                                          |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| First three pass                      | `auction.test.ts`: "lets the fourth player win immediately after three passes"                                                                                                 |
| 13 Spades                             | `auction.test.ts`: "ends the auction immediately on 13 spades"                                                                                                                 |
| Last declarer                         | `declaration.test.ts`: "blocks only the value that would make the total 13"; "blocks 0 when the others already total 13"; "allows any value when the others already exceed 13" |
| Leading trump                         | `play.test.ts`: "allows leading trump on the first trick"; "allows leading trump on a later trick before any trump has been played"                                            |
| Everyone fails, including a zero bid  | `scoring.test.ts`: "cancels the round when everyone fails, and the same dealer deals again" (a zero bidder takes 1 trick)                                                      |
| Failed zero with a positive score     | `scoring.test.ts`: "never counts a failed zero as made, even with a positive score"; "cancels the round when the only positive score is a failed zero" (7 tricks)              |
| Cancelled round with default settings | `scoring.test.ts`: "cancels the round when everyone fails, and the same dealer deals again"; `gameEnd.test.ts`: "does not end the game on a replayed cancelled round"          |
| Failed zero with many tricks          | `scoring.test.ts`: "gives a zero that took %i tricks %i" (1, 3, 6, 7 and 13 tricks: −50, −30, 0, +10, +70)                                                                     |
| Rotating frisch direction             | `round.test.ts`: "rotates right, across, left when configured"; `frisch.test.ts`: "rotates right, across, left and restarts the rotation after a redeal"                       |
| Two frisches before redeal            | `auction.test.ts`: "redeals after the second frisch when only two are allowed"                                                                                                 |
| Custom end-of-game value out of range | `config.test.ts`: "rejects %d rounds as out of range" (0, 21, …); "rejects target score %d as out of range" (49, 501, …)                                                       |
| Tie at target score                   | `gameEnd.test.ts`: "declares every player tied on the highest score a winner"                                                                                                  |
