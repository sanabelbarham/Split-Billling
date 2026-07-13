# 💸 Bill Splitter

A tiny full-stack app for splitting shared expenses: add people, log who paid
for what — split by weighted shares, not just evenly — and see the full
pairwise ledger of who owes whom. Zero dependencies — just Node.

The UI is a 3-step wizard: **People → Expenses → Settle up**.

## Run it
```bash
npm start
```
Then open **http://localhost:3000**.

## Test it
```bash
npm test
```

## How it works
| Part | File |
|---|---|
| Pure calculation logic (the tested core) | `core/split.js` |
| HTTP server + JSON API | `server.js` |
| Frontend (vanilla JS, 3-step wizard) | `public/` |
| Saved data | `data/expenses.json` |
| Tests | `test/split.test.js` |
| Shared Claude Code permissions | `.claude/settings.json` |

The API:
- `GET /api/state` — returns `{ people, expenses, balances, ledger }`. `balances`
  is each person's net position; `ledger` is the full pairwise settle-up list
  (`{ from, to, amount }`, netted per pair, not simplified across the group).
- `POST /api/people` — `{ name }`
- `DELETE /api/people/:name` — fails if that person is on any expense
- `POST /api/expenses` — `{ description, payer, amount, participants }`, where
  `participants` is `[{ name, shares }]` (`shares` defaults to 1 — omit anyone
  who wasn't in on that expense)
- `DELETE /api/expenses/:id`
- `POST /api/reset` — clears all expenses; the people roster is kept, so the
  same group can start a new bill without re-adding everyone

## Requirements
Node.js 18+ (uses the built-in test runner, so nothing to install).

## Where to go next
- `ISSUES.md` — two ready-to-work issues (one bug, one feature) — kept for
  reference, though the rounding bug (issue #1) is now fixed as part of the
  shares-based split logic.
- `TRAINEE.md` — the hands-on exercise.
- `design-explorations/` — the four UI directions this wizard was chosen from.
- Idea for later: an optional simplified view alongside the full pairwise
  ledger that collapses debts into the fewest payments (who pays whom).
