# Gold T Workbench Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build and deploy a usable iPhone sized gold trading ledger with local data, three pages, calculators, and JSON backup.

**Architecture:** A dependency free static PWA uses pure ledger functions in `ledger.js`, local persistence and seed data in `data.js`, and browser forms and views in `app.js`. HTML and CSS provide mobile navigation. GitHub Pages serves the files without a backend.

**Tech Stack:** HTML, CSS, vanilla JavaScript modules, browser localStorage, Node built in test runner.

**Spec:** `docs/superpowers/specs/2026-12-19-gold-t-workbench-design.md`

## Global Constraints

- Target iPhone 13 Pro Max and Safari Add to Home Screen.
- Three pages: dashboard, details, calculator; bottom buy and sell actions.
- User entered transaction values are authoritative.
- Buy fee defaults to zero; sell fee estimate defaults to 0.4%.
- Seed G1 to G3, I1, O1, I2, and September historical loss exactly once.
- Keep all data local and offer JSON export and import.

---

### Task 1: Ledger and seed

**Files:** Create `ledger.js`, `data.js`, `tests/ledger.test.mjs`, `package.json`.

**Interfaces:** `derive(state)` returns dashboard metrics and per task balances; `seedState()` returns versioned transactions and tasks; `validateState(state)` throws on malformed input.

- [ ] **Step 1: Write a failing test** in `tests/ledger.test.mjs` for `derive(seedState())` checking `cutGrams === 36.616`, `remainingDebt` rounds to `1088.76`, `cash` rounds to `13863`, and `tGrams === 19.092`.
- [ ] **Step 2: Run** `node --test tests/ledger.test.mjs`; expect missing module failure.
- [ ] **Step 3: Implement** `seedState()` with the exact six trades and one history item from the spec. Implement `derive` by chronological cash and P&L folds, pro rata allocation, and open lot quantities. Keep full floating precision until display rounding.
- [ ] **Step 4: Run** `node --test tests/ledger.test.mjs`; expect pass.
- [ ] **Step 5: Commit** `git add ledger.js data.js tests package.json && git commit -m 'feat: add gold trading ledger'`.

### Task 2: Mobile dashboard and navigation

**Files:** Create `index.html`, `styles.css`, `app.js`, `manifest.webmanifest`, `icon.svg`.

**Interfaces:** `render()` reads `derive(state)` and updates the three page DOM regions; `showPage(name)` changes the active page.

- [ ] **Step 1: Add a smoke test** that loads `index.html` and asserts the three page IDs, both bottom actions, and manifest reference exist.
- [ ] **Step 2: Run** `node --test`; expect failure.
- [ ] **Step 3: Implement** responsive HTML and CSS, drawer and swipe navigation, metric cards, task/history/lot lists, and calculator controls. `app.js` calls `derive` and formats currency and grams.
- [ ] **Step 4: Run** `node --test` and inspect at 430 by 932 browser viewport; expect pass and no horizontal overflow.
- [ ] **Step 5: Commit** `git add index.html styles.css app.js manifest.webmanifest icon.svg tests && git commit -m 'feat: add mobile gold dashboard'`.

### Task 3: Entry, task completion, and local backup

**Files:** Modify `app.js`, `ledger.js`, `data.js`, `index.html`; add `tests/flows.test.mjs`.

**Interfaces:** `addTrade(state, trade)`, `completeTask(state, taskId)`, `reactivateHistory(state, historyId)`, `exportState(state)`, `importState(json)`.

- [ ] **Step 1: Add tests** for partial sell, negative T P&L, mixed cash priority, pro rata distribution, completion, reactivation, and backup round trip.
- [ ] **Step 2: Run** `node --test`; expect failures.
- [ ] **Step 3: Implement** buy and sell dialogs with automatic estimates but manually editable authoritative fields. Add task completion and history activation actions. Persist after each valid action. Import validates before replacing; export downloads JSON.
- [ ] **Step 4: Run** `node --test` and manually enter a sample trade, reload, export, then import; expect retained totals.
- [ ] **Step 5: Commit** `git add . && git commit -m 'feat: add transaction entry and backup'`.

### Task 4: Review and deploy

**Files:** Create `README.md`, optional `.nojekyll`.

**Interfaces:** Public GitHub Pages URL showing the same app and retaining local records after refresh.

- [ ] **Step 1: Run** `node --test` and inspect the seeded dashboard totals, calculators, navigation, and iPhone layout.
- [ ] **Step 2: Write** README with local run command, backup instructions, and GitHub Pages configuration.
- [ ] **Step 3: Commit** `git add README.md .nojekyll && git commit -m 'docs: add usage and deployment instructions'`.
- [ ] **Step 4: Check** Git remote and GitHub authentication, then publish to GitHub Pages when available; verify the public URL. If unavailable, report the exact missing connection and retain the locally usable app.
