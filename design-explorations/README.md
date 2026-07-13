# Design explorations

Four different overall designs for the Bill Splitter app, based on
`specification.md` (restaurant/casual splitting, weighted shares per
expense, full pairwise settle-up ledger, single currency). These are static
HTML/CSS mockups for comparing product direction — not wired to `core/` or
`server.js`.

All four use the same sample data so they're easy to compare side by side:

- **People:** Alice, Ben, Priya, Sam
- **Dinner at Luigi's** — $128.50, paid by Alice, weighted shares (Priya
  ordered the wine): Alice 1, Ben 1, Priya 2, Sam 1
- **Uber to venue** — $22.00, paid by Ben, equal shares among Ben, Priya, Sam
  (Alice arrived separately)
- **Rooftop drinks** — $64.00, paid by Priya, equal shares among Alice,
  Priya, Sam (Ben left early)
- **Resulting pairwise ledger** (net per pair, not simplified):
  - Ben owes Alice $25.70
  - Sam owes Alice $25.70
  - Priya owes Alice $30.07
  - Sam owes Ben $7.33
  - Priya owes Ben $7.33
  - Sam owes Priya $21.34

## The four directions

1. **`01-live-bill/`** — Single continuous scrolling page. Everything (people,
   expenses, running ledger) visible at once, optimized for using live at the
   table on a phone.
2. **`02-wizard/`** — Guided step-by-step flow: add people → log expenses →
   review the settle-up ledger. Optimized for first-time/less confident users.
3. **`03-dashboard-ledger/`** — Ledger-first home screen: the pairwise
   "who owes whom" grid is the centerpiece, expenses are secondary.
   Optimized for people who mainly care about the final answer.
4. **`04-card-feed/`** — Social/chat-style feed of expense cards with a
   separate settle-up summary screen. Casual, Splitwise/Venmo-like visual
   language.

Each folder has 3 screens as standalone HTML files (open directly in a
browser, no server needed).
