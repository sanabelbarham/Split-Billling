// Pure calculation logic for Bill Splitter.
// No I/O, no DOM — this is what the tests in /test cover.

/**
 * Split a total amount across weighted `shares` (in dollars, rounded to cents),
 * guaranteeing the result always sums back to exactly `total`.
 *
 * Works in integer cents: each share gets its floor, then the leftover cents
 * (total - sum of floors) are handed out one at a time to the shares with the
 * largest fractional remainder.
 */
function splitByShares(total, shares) {
  if (!shares.length) throw new Error("shares must be a non-empty array");
  const totalShares = shares.reduce((a, b) => a + b, 0);
  const totalCents = Math.round(total * 100);
  const rawCents = shares.map((s) => (totalCents * s) / totalShares);
  const cents = rawCents.map(Math.floor);
  let remainder = totalCents - cents.reduce((a, b) => a + b, 0);

  const byRemainder = rawCents
    .map((c, i) => ({ i, frac: c - cents[i] }))
    .sort((a, b) => b.frac - a.frac);

  for (let k = 0; k < remainder; k++) cents[byRemainder[k].i] += 1;

  return cents.map((c) => c / 100);
}

/**
 * Split a total amount into `n` equal shares (in dollars, rounded to cents).
 * The shares always sum back to the original total.
 */
function splitAmount(total, n) {
  if (n <= 0) throw new Error("n must be a positive number");
  return splitByShares(total, Array(n).fill(1));
}

/**
 * Given an expense `{ amount, participants: [{ name, shares }] }`, return
 * each participant's dollar cost, proportional to their shares.
 */
function costPerParticipant(expense) {
  const amounts = splitByShares(
    expense.amount,
    expense.participants.map((p) => p.shares)
  );
  return expense.participants.map((p, i) => ({ name: p.name, amount: amounts[i] }));
}

/**
 * Given a list of people and expenses, return each person's net balance
 * (what they paid minus what they owe), in dollars.
 *   positive  -> they are owed money
 *   negative  -> they owe money
 *
 * Each expense is: { payer, amount, participants: [{name, shares}] } and is
 * split proportionally to shares among its participants.
 */
function settleUp(people, expenses) {
  const balance = {};
  for (const p of people) balance[p] = 0;

  for (const e of expenses) {
    for (const { name, amount } of costPerParticipant(e)) {
      if (!(name in balance)) balance[name] = 0;
      balance[name] -= amount;
    }
    if (!(e.payer in balance)) balance[e.payer] = 0;
    balance[e.payer] += e.amount;
  }

  for (const name of Object.keys(balance)) {
    balance[name] = Math.round(balance[name] * 100) / 100;
  }
  return balance;
}

/**
 * Given a list of people and expenses, return the full pairwise settle-up
 * ledger: for every pair of people who owe each other money, one entry
 * `{ from, to, amount }` meaning `from` owes `to` `amount`, netted within
 * the pair (not simplified/collapsed across the whole group). Pairs that
 * net to zero are omitted.
 */
function pairwiseLedger(people, expenses) {
  const raw = {};
  const addDebt = (from, to, amount) => {
    if (from === to || amount === 0) return;
    raw[from] = raw[from] || {};
    raw[from][to] = (raw[from][to] || 0) + amount;
  };

  for (const e of expenses) {
    for (const { name, amount } of costPerParticipant(e)) {
      if (name !== e.payer) addDebt(name, e.payer, amount);
    }
  }

  const seenPairs = new Set();
  const debts = [];
  for (const a of Object.keys(raw)) {
    for (const b of Object.keys(raw[a])) {
      const pairKey = [a, b].sort().join("|");
      if (seenPairs.has(pairKey)) continue;
      seenPairs.add(pairKey);

      const aOwesB = raw[a]?.[b] || 0;
      const bOwesA = raw[b]?.[a] || 0;
      const net = Math.round((aOwesB - bOwesA) * 100) / 100;

      if (net > 0) debts.push({ from: a, to: b, amount: net });
      else if (net < 0) debts.push({ from: b, to: a, amount: -net });
    }
  }

  return debts.sort((x, y) => x.from.localeCompare(y.from) || x.to.localeCompare(y.to));
}

module.exports = { splitAmount, splitByShares, settleUp, pairwiseLedger };
