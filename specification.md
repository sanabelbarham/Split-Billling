# Bill Splitter — Product Specification (draft)

Status: draft, based on an initial brainstorm interview. Open questions at the
bottom still need answers before implementation starts.

## Audience & core use case
Restaurant / casual friend-group splitting. The primary scenario is a single
bill (dinner, drinks, an outing) split among the people who were there —
not long-running roommate-style recurring expense tracking.

## Splitting method
Default: **weighted shares per expense.** Each expense lets you assign a
share count to each participant (defaulting to 1 share / equal split), and
the amount is divided proportionally to shares.

Example:
```
Expense: Dinner $90
  Alice  2 shares -> $60
  Bob    1 share  -> $30
```

## Settle-up view
**Full pairwise ledger.** Show exactly who owes whom and how much for every
pair of people — not a simplified/minimal-payment-count version.

## Currency
Single currency only (matches current code — no conversion, no per-expense
currency field).

## Constraints from project conventions (CLAUDE.md)
- Pure calculation logic goes in `core/`, covered by tests in `test/`.
- Wired into the API in `server.js` and UI in `public/` (vanilla JS, zero
  dependencies).
- Feature branch + Conventional Commits; `npm test` must pass before commit.

## Open questions (unresolved — need answers before writing the spec's "done" version)

1. **Tax & tip.** Is an expense still a single dollar total (as today), or do
   we need separate subtotal + tax% + tip% fields that compute a grand total
   and split it proportionally to each person's shares?
2. **People roster.** Is the people list persistent and reused across many
   bills over time (as today, via `data/expenses.json`), or does each new
   bill start with its own fresh, ad hoc participant list?
3. **Ledger + simplification.** Should the full pairwise ledger be the only
   view, or should there also be an optional toggle to see a simplified
   minimal-payment-count version alongside it?
4. **Multi-payer expenses.** Today an expense has exactly one payer. Does a
   restaurant bill ever need multiple people to have paid a portion of the
   same expense (e.g. two people split the check on two cards)?
5. **Editing shares.** How are per-person share weights entered in the UI —
   a number input per participant, +/- steppers, or something else? Does
   changing shares live-update a preview of each person's dollar amount?

## Out of scope (for now)
- Multi-currency support
- Recurring/scheduled expenses
- Receipt scanning / OCR
- Payment integrations (Venmo, PayPal, etc.)
