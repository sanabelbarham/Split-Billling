const app = document.getElementById("app");

const STEP_LABELS = ["People", "Expenses", "Settle up"];

let step = 1;
let serverState = { people: [], expenses: [], balances: {}, ledger: [] };
let draft = null;

async function getState() {
  const res = await fetch("/api/state");
  return res.json();
}

async function post(url, body) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return res.json();
}

async function del(url) {
  const res = await fetch(url, { method: "DELETE" });
  return res.json();
}

function money(n) {
  return `$${Number(n).toFixed(2)}`;
}

function avatarClass(name) {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  return `avatar-${hash % 8}`;
}

function initials(name) {
  return (name.trim()[0] || "?").toUpperCase();
}

// Client-side mirror of core/split.js's splitByShares, for a live preview only.
// The server (via core/split.js) is always the source of truth for saved amounts.
function splitPreview(total, shares) {
  if (!shares.length) return [];
  const totalShares = shares.reduce((a, b) => a + b, 0);
  const totalCents = Math.round(total * 100);
  const raw = shares.map((s) => (totalCents * s) / totalShares);
  const cents = raw.map(Math.floor);
  let remainder = totalCents - cents.reduce((a, b) => a + b, 0);
  const order = raw
    .map((c, i) => ({ i, frac: c - cents[i] }))
    .sort((a, b) => b.frac - a.frac);
  for (let k = 0; k < remainder; k++) cents[order[k].i] += 1;
  return cents.map((c) => c / 100);
}

function resetDraft() {
  const participants = {};
  serverState.people.forEach((name) => {
    participants[name] = { included: true, shares: 1 };
  });
  draft = {
    description: "",
    amount: "",
    payer: serverState.people[0] || null,
    participants,
  };
}

function stepChrome(current) {
  const segs = STEP_LABELS.map((_, i) => {
    const idx = i + 1;
    if (idx < current) return `<div class="progress-seg filled"></div>`;
    if (idx === current) return `<div class="progress-seg filled current"></div>`;
    return `<div class="progress-seg"></div>`;
  }).join("");

  const captions = STEP_LABELS.map((label, i) => {
    const idx = i + 1;
    const cls = idx === current ? "active" : idx < current ? "done" : "";
    const goto = idx < current ? ` data-goto-step="${idx}"` : "";
    return `<span class="${cls}"${goto}>${label}</span>`;
  }).join("");

  return `
    <div class="topbar">
      <div class="brand"><span class="dot"></span> Bill Splitter</div>
      <div class="step-label">Step ${current} of 3</div>
    </div>
    <div class="progress-track">${segs}</div>
    <div class="steps-caption">${captions}</div>
  `;
}

function renderStep1() {
  const { people } = serverState;

  app.innerHTML = `
    ${stepChrome(1)}
    <div class="hero">
      <div class="hero-icon">🙋</div>
      <h1>Who's splitting this bill?</h1>
      <p>Add everyone who was there. You can add more people later if someone shows up unannounced.</p>
    </div>

    <div class="add-card">
      <div class="add-row">
        <input type="text" id="person-name" placeholder="Type a name, e.g. Jordan" />
        <button class="add-btn" id="add-person" aria-label="Add person">+</button>
      </div>
      <div class="add-hint">Press Enter or tap + to add them to the bill.</div>
    </div>

    <div class="section-label">
      On the bill
      <span class="count-pill">${people.length} ${people.length === 1 ? "person" : "people"}</span>
    </div>

    <div class="people-list">
      ${
        people
          .map(
            (p) => `
        <div class="person-card">
          <div class="avatar ${avatarClass(p)}">${initials(p)}</div>
          <div class="person-name">${p}</div>
          <button class="remove-btn" data-person="${p}" aria-label="Remove ${p}">✕</button>
        </div>`
          )
          .join("") || `<div class="empty-note">No one added yet.</div>`
      }
    </div>

    <div class="nav-row">
      <button class="btn btn-continue" id="continue-step1">
        Continue to expenses →
      </button>
    </div>
    <div class="reassure">
      ${people.length < 2 ? "Add at least 2 people to continue." : "You're all set!"}
    </div>
  `;

  const addPerson = async () => {
    const input = document.getElementById("person-name");
    const name = input.value.trim();
    if (!name) return;
    serverState = await post("/api/people", { name });
    render();
  };

  document.getElementById("add-person").onclick = addPerson;
  document.getElementById("person-name").onkeydown = (e) => {
    if (e.key === "Enter") addPerson();
  };

  document.querySelectorAll(".remove-btn").forEach((btn) => {
    btn.onclick = async () => {
      const result = await del(`/api/people/${encodeURIComponent(btn.dataset.person)}`);
      if (result.error) {
        alert(result.error);
        return;
      }
      serverState = result;
      render();
    };
  });

  document.getElementById("continue-step1").onclick = () => {
    if (people.length < 2) {
      alert("Add at least 2 people before continuing.");
      return;
    }
    step = 2;
    resetDraft();
    render();
  };
}

function computeSharesPreview() {
  const { people } = serverState;
  const amount = Number(draft.amount) || 0;
  const included = people.filter((p) => draft.participants[p].included);
  const amounts = splitPreview(amount, included.map((p) => draft.participants[p].shares));
  const previewAmounts = {};
  included.forEach((p, i) => (previewAmounts[p] = amounts[i]));
  const totalShares = included.reduce((sum, p) => sum + draft.participants[p].shares, 0);
  const perShare = totalShares ? amount / totalShares : 0;
  return { amount, previewAmounts, totalShares, perShare };
}

// Patches just the amount-dependent numbers in the already-rendered form,
// instead of a full renderStep2() — a full re-render would replace the
// focused <input> with a new DOM node on every keystroke, dropping focus
// mid-typing and scrambling whatever the user types next.
function updateAmountPreview() {
  const { people } = serverState;
  const { amount, previewAmounts, totalShares, perShare } = computeSharesPreview();

  people.forEach((p) => {
    const row = document.querySelector(`.share-row[data-row="${CSS.escape(p)}"] .share-preview`);
    if (row) row.textContent = draft.participants[p].included ? money(previewAmounts[p] || 0) : "—";
  });

  const totalsLabel = document.querySelector(".shares-total span:first-child");
  if (totalsLabel) {
    totalsLabel.textContent = `${totalShares} share${totalShares === 1 ? "" : "s"} total · ${money(perShare)} per share`;
  }
  const totalsBig = document.querySelector(".shares-total .big");
  if (totalsBig) totalsBig.textContent = money(amount);
}

function renderStep2() {
  const { people, expenses } = serverState;
  const { amount, previewAmounts, totalShares, perShare } = computeSharesPreview();

  app.innerHTML = `
    ${stepChrome(2)}
    <div class="hero">
      <div class="hero-icon">🧾</div>
      <h1>Log an expense</h1>
      <p>Enter what was paid and split it by shares — give someone extra shares if they ordered more.</p>
    </div>

    <div class="section-label">
      Already added
      <span class="count-pill">${expenses.length} ${expenses.length === 1 ? "expense" : "expenses"}</span>
    </div>

    <div class="expense-list">
      ${
        expenses
          .map(
            (e) => `
        <div class="expense-mini">
          <div class="icon">🧾</div>
          <div class="info">
            <div class="title">${e.description || "(no description)"}</div>
            <div class="sub">Paid by ${e.payer} · split ${e.participants.length} ways</div>
          </div>
          <div class="amt">${money(e.amount)}</div>
          <button class="del" data-id="${e.id}" title="Remove">✕</button>
        </div>`
          )
          .join("") || `<div class="empty-note">No expenses logged yet.</div>`
      }
    </div>

    <div class="form-card">
      <div class="form-title"><span class="new-badge">Adding now</span> New expense</div>

      <div class="field">
        <label>What was it for?</label>
        <input type="text" id="exp-desc" placeholder="e.g. Dinner at Luigi's" value="${draft.description}" />
      </div>

      <div class="field">
        <label>Amount</label>
        <div class="amount-input-wrap">
          <span class="currency">$</span>
          <input type="text" inputmode="decimal" id="exp-amount" placeholder="0.00" value="${draft.amount}" />
        </div>
      </div>

      <div class="field">
        <label>Who paid?</label>
        <div class="payer-grid">
          ${people
            .map(
              (p) => `
            <div class="payer-chip ${p === draft.payer ? "selected" : ""}" data-payer="${p}">
              <div class="avatar sm ${avatarClass(p)}">${initials(p)}</div>
              ${p}
            </div>`
            )
            .join("")}
        </div>
      </div>

      <div class="field" style="margin-bottom: 6px;">
        <label>Split by shares</label>
        <div class="shares-intro">Uncheck anyone who wasn't in on this one, and bump up shares for anyone who had a bigger portion.</div>

        ${people
          .map((p) => {
            const info = draft.participants[p];
            const preview = info.included ? money(previewAmounts[p] || 0) : "—";
            return `
        <div class="share-row ${info.included ? "" : "excluded"}" data-row="${p}">
          <input type="checkbox" class="include-toggle" data-include="${p}" ${info.included ? "checked" : ""} />
          <div class="avatar ${avatarClass(p)}">${initials(p)}</div>
          <div class="name-block">
            <div class="name">${p}</div>
            <div class="note">${info.included ? `${info.shares} share${info.shares === 1 ? "" : "s"}` : "not in this one"}</div>
          </div>
          <div class="stepper">
            <button data-dec="${p}" ${!info.included || info.shares <= 1 ? "disabled" : ""} aria-label="Decrease ${p} shares">–</button>
            <span class="val">${info.shares}</span>
            <button data-inc="${p}" ${!info.included ? "disabled" : ""} aria-label="Increase ${p} shares">+</button>
          </div>
          <div class="share-preview">${preview}</div>
        </div>`;
          })
          .join("")}

        <div class="shares-total">
          <span>${totalShares} share${totalShares === 1 ? "" : "s"} total · ${money(perShare)} per share</span>
          <span class="big">${money(amount)}</span>
        </div>
      </div>
    </div>

    <button class="add-another-btn" id="save-expense">+ Save and add another expense</button>

    <div class="nav-row">
      <button class="btn btn-back" id="back-step2">Back</button>
      <button class="btn btn-continue" id="continue-step2">Continue to settle up →</button>
    </div>
    <div class="reassure">
      ${
        expenses.length === 0
          ? "Log at least one expense to continue."
          : `${expenses.length} expense${expenses.length === 1 ? "" : "s"} logged so far. You can edit any of them later.`
      }
    </div>
  `;

  document.getElementById("exp-desc").oninput = (e) => {
    draft.description = e.target.value;
  };
  document.getElementById("exp-amount").oninput = (e) => {
    draft.amount = e.target.value;
    updateAmountPreview();
  };

  document.querySelectorAll("[data-payer]").forEach((chip) => {
    chip.onclick = () => {
      draft.payer = chip.dataset.payer;
      renderStep2();
    };
  });

  document.querySelectorAll("[data-include]").forEach((cb) => {
    cb.onclick = () => {
      draft.participants[cb.dataset.include].included = cb.checked;
      renderStep2();
    };
  });

  document.querySelectorAll("[data-inc]").forEach((btn) => {
    btn.onclick = () => {
      draft.participants[btn.dataset.inc].shares += 1;
      renderStep2();
    };
  });

  document.querySelectorAll("[data-dec]").forEach((btn) => {
    btn.onclick = () => {
      const info = draft.participants[btn.dataset.dec];
      if (info.shares > 1) info.shares -= 1;
      renderStep2();
    };
  });

  document.querySelectorAll(".expense-mini .del").forEach((btn) => {
    btn.onclick = async () => {
      serverState = await del(`/api/expenses/${btn.dataset.id}`);
      renderStep2();
    };
  });

  document.getElementById("save-expense").onclick = async () => {
    const amount = Number(draft.amount);
    if (!(amount > 0)) {
      alert("You must add an amount before saving this expense.");
      return;
    }
    if (!draft.payer) {
      alert("Choose who paid before saving this expense.");
      return;
    }
    const participants = people
      .filter((p) => draft.participants[p].included)
      .map((p) => ({ name: p, shares: draft.participants[p].shares }));
    if (participants.length === 0) {
      alert("Include at least one person to split this expense with.");
      return;
    }
    const result = await post("/api/expenses", {
      description: draft.description,
      payer: draft.payer,
      amount,
      participants,
    });
    if (result.error) {
      alert(result.error);
      return;
    }
    serverState = result;
    resetDraft();
    renderStep2();
  };

  document.getElementById("back-step2").onclick = () => {
    step = 1;
    render();
  };

  document.getElementById("continue-step2").onclick = () => {
    if (expenses.length === 0) {
      alert("Log at least one expense before continuing.");
      return;
    }
    step = 3;
    render();
  };
}

function renderStep3() {
  const { people, expenses, ledger } = serverState;
  const totalSpent = expenses.reduce((sum, e) => sum + e.amount, 0);

  app.innerHTML = `
    ${stepChrome(3)}
    <div class="hero center">
      <div class="hero-icon">🎉</div>
      <h1>Here's who owes who</h1>
      <p>Every pair is settled directly below — no need to untangle anything.</p>
    </div>

    <div class="summary-strip">
      <div class="summary-cell">
        <div class="num">${people.length}</div>
        <div class="lbl">People</div>
      </div>
      <div class="summary-cell">
        <div class="num">${expenses.length}</div>
        <div class="lbl">Expenses</div>
      </div>
      <div class="summary-cell">
        <div class="num">${money(totalSpent)}</div>
        <div class="lbl">Total spent</div>
      </div>
    </div>

    <div class="section-label">
      Full pairwise ledger
      <span class="count-pill">${ledger.length} ${ledger.length === 1 ? "debt" : "debts"}</span>
    </div>

    <div class="ledger">
      ${
        ledger
          .map(
            (d) => `
        <div class="debt-row">
          <div class="avatar xs ${avatarClass(d.from)}">${initials(d.from)}</div>
          <div class="debt-pair">
            <span class="who">${d.from}</span>
            <span class="verb">owes</span>
            <span class="debt-arrow">→</span>
            <span class="who">${d.to}</span>
          </div>
          <div class="debt-amt">${money(d.amount)}</div>
        </div>`
          )
          .join("") || `<div class="empty-note">Everyone's settled up! 🎉</div>`
      }
    </div>

    <div class="ledger-note">Every pair is shown separately, on purpose — nothing has been combined or simplified, so it's easy to check against the receipts.</div>

    <div class="nav-row">
      <button class="btn btn-back" id="back-step3">Back</button>
      <button class="btn btn-done" id="done-step3">Done ✓</button>
    </div>
    <button class="start-new" id="start-new">Start a new bill</button>
  `;

  document.getElementById("back-step3").onclick = () => {
    step = 2;
    render();
  };
  document.getElementById("done-step3").onclick = () => {
    step = 1;
    render();
  };
  document.getElementById("start-new").onclick = async () => {
    serverState = await post("/api/reset", {});
    step = 1;
    render();
  };
}

function render() {
  if (step === 1) renderStep1();
  else if (step === 2) renderStep2();
  else renderStep3();

  document.querySelectorAll("[data-goto-step]").forEach((el) => {
    el.onclick = () => {
      step = Number(el.dataset.gotoStep);
      render();
    };
  });
}

async function refresh() {
  serverState = await getState();
  render();
}

refresh();
