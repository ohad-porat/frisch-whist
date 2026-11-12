# Israeli Whist — Rules Specification

This document is the source of truth for the game engine. Default values below are the defaults of `RulesConfig`; the [House rules](#house-rules) section lists what can be changed. The end-of-game condition is not a house rule: it is chosen at the start of each game (see [End of game](#7-end-of-game)).

## Overview

- 4 players, each playing for themselves.
- Standard 52-card deck, no jokers. Each player receives 13 cards per round.
- Card rank: Ace (high) down to 2.
- Suit rank in the auction, low to high: **Clubs < Diamonds < Hearts < Spades < No Trump**.
- Direction: turns and the dealer role pass **to the right**. Frisch cards also pass to the right by default (see [House rules](#house-rules)).
- The first dealer of a game is chosen at random (through the game's seeded RNG).

## Round flow

The chart shows the flow with default settings. Several steps (frisch count, minimum bid increase, round cancellation) change with the [House rules](#house-rules).

```mermaid
flowchart TD
  Deal[Deal 13 cards each] --> Auction[Trump auction]
  Auction --> HasWinner{Winner?}
  HasWinner -- all pass --> FrischCount{3 frisches done?}
  FrischCount -- no --> Frisch[Frisch: pass 3 cards right]
  Frisch -- minimum bid +1 --> Auction
  FrischCount -- yes --> Redeal[Same dealer redeals]
  Redeal --> Deal
  HasWinner -- yes --> Declare[Declarations]
  Declare --> Play[Play 13 tricks]
  Play --> Made{Anyone made their contract?}
  Made -- yes --> Score[Scoring]
  Made -- no --> Cancel[Round cancelled: 0 for everyone]
  Score --> GameOver{Game over?}
  Cancel --> GameOver
  GameOver -- no --> Deal
  GameOver -- yes --> End[End of game]
```

## 1. Trump auction

The auction winner chooses the trump suit and commits to exactly the number of tricks they bid.

- **Opening bidder:** the player to the right of the dealer (configurable: the dealer).
- **A bid** is a number of tricks plus a suit (or No Trump). A higher bid is a higher number, or the same number in a higher suit.
- **Minimum bid:** 5, plus 1 for each frisch already played this round. **Maximum:** 13 No Trump.
- **Pass is final:** a player who passes is out of the auction until the next frisch.
- **End of auction:** when exactly one active player remains and that player has bid, they win the auction.
- **All pass:** if all four players pass without any bid, a frisch takes place.
- **Dealer advantage:** with the default opening order, the dealer speaks last and sees every other bid first. If the first three players pass, the dealer may bid and wins immediately.

## 2. Frisch

A frisch happens only when all four players passed in the auction, and always before declarations.

1. Each player chooses exactly 3 cards from their hand, before seeing what they will receive.
2. All players pass simultaneously, by default to the player on their right (see [House rules](#house-rules) for the other directions).
3. Cards received in an earlier frisch may be passed on.
4. The auction restarts with all players active, and the minimum bid increases by 1.

| Auction        | Minimum bid |
| -------------- | ----------- |
| Initial        | 5           |
| After frisch 1 | 6           |
| After frisch 2 | 7           |
| After frisch 3 | 8           |

If all players pass again after the last allowed frisch (3 by default, or 2 if configured), the cards are collected and **the same dealer redeals**. A redeal does not count as a round.

**Rotating direction (house rule):** frisch 1 passes right, frisch 2 passes across, frisch 3 passes left. With 2 frisches per round, the order is right, then across. The rotation restarts with each new deal.

## 3. Declarations

After the auction, every player commits to an exact number of tricks. The total of all declarations must not equal 13.

- **Auction winner:** their declaration is their winning bid and cannot be changed.
- **Other players:** declare in turn order, starting with the player to the right of the auction winner. Any value from 0 to 13 is allowed, with no limit relative to the winning bid.
- **Last player:** may not declare the value that would make the total exactly 13.
- **Over / Under:** a total above 13 is an **Over** round; below 13 is an **Under** round. This affects zero-bid scoring.

## 4. Trick play

- The auction winner leads the first trick. The winner of each trick leads the next.
- The leader may lead any card, including trump, on any trick; there is no "trump breaking" restriction.
- Players must follow the suit led if they can.
- A player who cannot follow suit may trump or discard any card.
- The highest trump wins the trick; if no trump was played, the highest card of the suit led wins.
- **No Trump:** there is no trump suit; all other rules are unchanged.
- A round has exactly 13 tricks.

## 5. Scoring

| Outcome                         | Score                                        | Example                               |
| ------------------------------- | -------------------------------------------- | ------------------------------------- |
| Made contract of 1–13           | tricks² + 10                                 | Declared 4, took 4: +26               |
| Missed contract (over or under) | −10 per trick of difference                  | Declared 4, took 6: −20               |
| Zero made, Under round          | +50                                          |                                       |
| Zero made, Over round           | +25                                          |                                       |
| Zero failed                     | −50, then +10 for each trick after the first | Took 1: −50. Took 3: −30. Took 7: +10 |

A failed zero has no cap: 6 tricks score 0, and 7 or more score positive (13 tricks: +70).

A failed zero is always a missed contract, even when its score is positive. It never counts as "made" for the purpose of [round cancellation](#6-cancelled-round).

## 6. Cancelled round

If **no player** made their contract, the round is cancelled and nobody scores, positive or negative. This includes a player who declared zero and failed, which is what makes the "chaos" tactic possible.

- **Default:** a cancelled round does not count; the same dealer deals again.
- **Option:** the cancelled round counts as a round in which everyone scored 0, and the dealer role passes to the right as usual.

## 7. End of game

Chosen at the start of each game (a game setting, not a house rule):

- **Fixed number of rounds:** 5, 10, or a custom number from 1 to 100. The game ends after the chosen number of counted rounds.
- **Target score:** 50, 100, or a custom number from 10 to 1000. The game ends at the end of the round in which at least one player reaches the target.

Custom values must be whole numbers within the range above; anything else is rejected.

The player with the highest score wins. If several players share the highest score, they are all winners.

## House rules

| Setting                          | Default                              | Alternatives                         |
| -------------------------------- | ------------------------------------ | ------------------------------------ |
| Opening bidder                   | Player to the right of the dealer    | Dealer                               |
| Frisch direction                 | Right                                | Left; rotating (right, across, left) |
| Frisches before redeal           | 3                                    | 2                                    |
| Minimum bid after frisch         | +1 per frisch                        | Stays at 5                           |
| Cancel round when everyone fails | On                                   | Off                                  |
| Cancelled round                  | Replayed by same dealer, not counted | Counted, dealer passes right         |

## Edge cases (each must have a test)

- **First three pass:** the fourth player bids and immediately wins the auction at that bid.
- **13 No Trump:** the highest possible bid; nobody can outbid it.
- **Last declarer:** blocked only from the value that makes the total 13. If the others already total 13, they may not declare 0. If the others already exceed 13, any value is allowed.
- **Leading trump:** the leader may lead a trump on any trick, including the first, even if no trump has been played yet.
- **Everyone fails, including a zero bid:** the round is cancelled.
- **Failed zero with a positive score:** a zero bidder who takes 7+ tricks scores positive but still counts as failed; if nobody else made their contract, the round is cancelled.
- **Cancelled round with default settings:** the same dealer deals again and the round counter does not advance.
- **Failed zero with many tricks:** score follows the formula with no cap (see Scoring).
- **Rotating frisch direction:** frisches 1, 2 and 3 pass right, across and left; the rotation restarts after a redeal.
- **Two frisches before redeal:** with the setting at 2, all-pass after the second frisch triggers a redeal by the same dealer.
- **Custom end-of-game value out of range:** rejected (e.g. 0 rounds, 101 rounds, target 5).
- **Tie at target score:** two players pass the target in the same round with equal scores; both win.
