const { test } = require("node:test");
const assert = require("node:assert");
const { splitAmount, splitByShares, settleUp, pairwiseLedger } = require("../core/split");

test("splitAmount divides evenly when it can", () => {
  assert.deepStrictEqual(splitAmount(10, 2), [5, 5]);
});

test("splitAmount shares always sum back to the original total", () => {
  const shares = splitAmount(10, 3);
  const total = shares.reduce((a, b) => a + b, 0);
  assert.strictEqual(Math.round(total * 100) / 100, 10);
});

test("splitByShares divides proportionally to weights", () => {
  assert.deepStrictEqual(splitByShares(128.5, [1, 1, 2, 1]), [25.7, 25.7, 51.4, 25.7]);
});

test("splitByShares with weights always sums back to the original total", () => {
  const amounts = splitByShares(22, [1, 1, 1]);
  const total = amounts.reduce((a, b) => a + b, 0);
  assert.strictEqual(Math.round(total * 100) / 100, 22);
});

test("settleUp: the payer is owed by the others (even split)", () => {
  const balances = settleUp(
    ["Sam", "Alex"],
    [
      {
        id: 1,
        description: "Lunch",
        payer: "Sam",
        amount: 20,
        participants: [
          { name: "Sam", shares: 1 },
          { name: "Alex", shares: 1 },
        ],
      },
    ]
  );
  assert.strictEqual(balances.Sam, 10);
  assert.strictEqual(balances.Alex, -10);
});

test("settleUp: balances net to zero with even splits", () => {
  const balances = settleUp(
    ["Sam", "Alex", "Jordan"],
    [
      {
        id: 1,
        description: "Pizza",
        payer: "Sam",
        amount: 30,
        participants: [
          { name: "Sam", shares: 1 },
          { name: "Alex", shares: 1 },
          { name: "Jordan", shares: 1 },
        ],
      },
    ]
  );
  const sum = Object.values(balances).reduce((a, b) => a + b, 0);
  assert.strictEqual(Math.round(sum * 100) / 100, 0);
});

test("settleUp: weighted shares cost more for the person with more shares", () => {
  const balances = settleUp(
    ["Sam", "Alex"],
    [
      {
        id: 1,
        description: "Dinner",
        payer: "Sam",
        amount: 30,
        participants: [
          { name: "Sam", shares: 1 },
          { name: "Alex", shares: 2 },
        ],
      },
    ]
  );
  assert.strictEqual(balances.Sam, 20);
  assert.strictEqual(balances.Alex, -20);
});

test("pairwiseLedger: single expense produces one debt per non-payer", () => {
  const ledger = pairwiseLedger(
    ["Sam", "Alex", "Jordan"],
    [
      {
        id: 1,
        description: "Pizza",
        payer: "Sam",
        amount: 30,
        participants: [
          { name: "Sam", shares: 1 },
          { name: "Alex", shares: 1 },
          { name: "Jordan", shares: 1 },
        ],
      },
    ]
  );
  assert.deepStrictEqual(ledger, [
    { from: "Alex", to: "Sam", amount: 10 },
    { from: "Jordan", to: "Sam", amount: 10 },
  ]);
});

test("pairwiseLedger: nets opposite-direction debts between the same pair", () => {
  const ledger = pairwiseLedger(
    ["Sam", "Alex"],
    [
      {
        id: 1,
        description: "Lunch",
        payer: "Sam",
        amount: 20,
        participants: [
          { name: "Sam", shares: 1 },
          { name: "Alex", shares: 1 },
        ],
      },
      {
        id: 2,
        description: "Coffee",
        payer: "Alex",
        amount: 6,
        participants: [
          { name: "Sam", shares: 1 },
          { name: "Alex", shares: 1 },
        ],
      },
    ]
  );
  assert.deepStrictEqual(ledger, [{ from: "Alex", to: "Sam", amount: 7 }]);
});

test("pairwiseLedger: omits pairs that net to zero", () => {
  const ledger = pairwiseLedger(
    ["Sam", "Alex"],
    [
      {
        id: 1,
        description: "Lunch",
        payer: "Sam",
        amount: 20,
        participants: [
          { name: "Sam", shares: 1 },
          { name: "Alex", shares: 1 },
        ],
      },
      {
        id: 2,
        description: "Coffee",
        payer: "Alex",
        amount: 20,
        participants: [
          { name: "Sam", shares: 1 },
          { name: "Alex", shares: 1 },
        ],
      },
    ]
  );
  assert.deepStrictEqual(ledger, []);
});
