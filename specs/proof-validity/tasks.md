# Tasks — Proof validity and UNSCORED results in the SDD lifecycle

Status: Completed

> Derived from `spec.md` + `plan.md` (accepted 2026-12-23). Execute in strict order: 🔴 failing test → 🟢 minimal implementation → 🔵 refactor when it adds value.
> If a task reveals something missing in the spec → update `spec.md` first.
> 🔴 tasks are proven by their Verify **failing on the new assertion** (not on a syntax, import or environment error — that is UNSCORED, not red); they are ticked by hand with that evidence.

Skill root shorthand: `SK` = `skills/engineering/dominicode-sdd-creator`.

---

## Phase 0 — Runner gate (Route A)

- [x] TASK-00 — ⚙️ **Runner detected:** `node --test "tests/*.test.ts"` (`npm test`), suites `tests/verified-done.test.ts`, `tests/claude-hook.test.ts`, `tests/ak-config.test.ts`. Lane short loop: `node scripts/check.mjs` + `npm test`. Discovery evidence only.
- [x] TASK-01 — ⚙️ **Confirm the lane is green before touching anything**

  Criterion: NFR backward compatibility baseline

  Files: none

  Verify: `node scripts/check.mjs && npm test`

  Done when: exits 0

  Evidence: baseline was red because of this session's own INDEX.md row (5 cells in a 4-column table, inserted into Shared decisions); moved to Specs → `node scripts/check.mjs` ✓ (2 skills, 61 files), `npm test` 40/40 (2026-12-23)

- [x] TASK-02 — ⚙️ **Ignore ephemeral implementation plans**

  Criterion: SDD hard rule "never commit `.work/`"

  Files: `.gitignore`

  Verify: `git check-ignore specs/proof-validity/.work/implementation.md`

  Done when: exits 0

  Evidence: `specs/**/.work/` added; `git check-ignore` exits 0 (2026-12-23)

---

## Phase 1 — Core classification (`extensions/verified-done-core.mjs`)

### Feature: UNSCORED classification (spec §3 verified-done · §6 consistency)

- [x] TASK-10 — 🔴 **Test: unscoredReason**

  Criterion: `spec.md §3 "UNSCORED when … spawn error, exit 126, 127 or 9009, or killed by the 10-minute timeout"`

  Files: `tests/verified-done.test.ts`

  Verify: `node --test --test-name-pattern="unscoredReason" tests/verified-done.test.ts`

  Contract tests: `tests/verified-done.test.ts`

  Done when: fails because the core does not export `unscoredReason`. Cases: `{code:0}` and `{code:1}` → null; 126 → "not executable"; 127, 9009 → "command not found"; `timedOut: true` → "timed out"; `code: null`, not timed out → "could not start"

  Evidence: red: 4/4 unscoredReason tests failed — `core.unscoredReason` is not a function (2026-12-23)

- [x] TASK-11 — 🟢 **Implement unscoredReason; isRed skips UNSCORED**

  Criterion: same as TASK-10

  Files: `extensions/verified-done-core.mjs`

  Verify: `node --test --test-name-pattern="unscoredReason" tests/verified-done.test.ts`

  Contract tests: `tests/verified-done.test.ts`

  Done when: exits 0

  Evidence: `unscoredReason(run, command, { platform, cwd, resolves })` with the kit's cmd.exe rule; `isRed` skips UNSCORED; 49/49 (2026-12-23)

### Feature: verdict and stop decision (spec §3 verified-done · flow 1)

- [x] TASK-12 — 🔴 **Test: onStop with UNSCORED commands**

  Criterion: `spec.md §4 flow 1` · `§3 "no red + an UNSCORED → let it stop, no attempt, user told"` · `"red + UNSCORED → red back to the agent, UNSCORED listed apart"` · `"known red stays out even when UNSCORED"` · `§6 honesty, security`

  Files: `tests/verified-done.test.ts`

  Verify: `node --test --test-name-pattern="unscored" tests/verified-done.test.ts`

  Contract tests: `tests/verified-done.test.ts`

  Done when: fails on the new assertions, using the injected `run`. Cases: [0, 127] → action `unscored`, `state.attempts === 0`, `statusText` starts with `? short loop unscored:` and names the command and "command not found"; [1, 127] → action `red`, attempts 1, message lists the 1-exit as red and the 127 under "could not run", and contains "Do not edit the lane or tests"; [0, timedOut] → `unscored` "timed out"; known-red command exiting 127 + others green → `green`; all green → unchanged `✓ short loop n/n`

  Evidence: red: 4/5 onStop cases failed on assertions (no `unscored` action, attempt counted, message lacked the could-not-run list); known-red case already held; one expectation fixed (3/3, not 2/3) (2026-12-23)

- [x] TASK-13 — 🟢 **Implement the unscored verdict, statusText, failureMessage and onStop action**

  Criterion: same as TASK-12

  Files: `extensions/verified-done-core.mjs`

  Verify: `npm test`

  Contract tests: `tests/verified-done.test.ts`, `tests/claude-hook.test.ts`

  Done when: exits 0; the only pre-existing assertions changed are not-found commands moving from red to UNSCORED (spec §6)

  Evidence: `verdictOf` → red (with `unscored`) / unscored / green, `statusText` `? short loop unscored: …`, `failureMessage` could-not-run paragraph, `onStop` `unscored` action; `npm test` 49/49; no pre-existing assertion changed (2026-12-23)

---

## Phase 2 — Renderers

### Feature: Claude Code hook and Pi show UNSCORED to the user (spec §3 verified-done · plan §3 renderers)

- [x] TASK-20 — 🔴 **Test: the Claude Code hook renders unscored as a systemMessage, never a block**

  Criterion: `spec.md §3 "lets the agent stop … tells the user"` · `§6 "never shown with the green status"`

  Files: `tests/claude-hook.test.ts`

  Verify: `node --test --test-name-pattern="unscored" tests/claude-hook.test.ts`

  Contract tests: `tests/claude-hook.test.ts`

  Done when: fails on the new assertion: Stop with a lane command exiting 127 → JSON has `systemMessage` containing `short loop unscored` and no `decision` key

  Evidence: red: hook printed `verified-done: ? short loop unscored: npm test (command not found)` without "Over to you." (assertion) (2026-12-23)

- [x] TASK-21 — 🟢 **Hook: render unscored ("Over to you." like gave-up)**

  Criterion: same as TASK-20

  Files: `hooks/verified-done.mjs`

  Verify: `node --test tests/claude-hook.test.ts`

  Contract tests: `tests/claude-hook.test.ts`

  Done when: exits 0

  Evidence: hook: every non-green, non-red action ends "Over to you."; `node --test tests/claude-hook.test.ts` green; `npm test` 51/51 (2026-12-23)

- [x] TASK-22 — 🟢 **Pi extension: notify on unscored, same channel as gave-up**

  Criterion: plan §5 risk 2 (renderers agree)

  Files: `extensions/dominicode-verified-done.ts`

  Verify: `npm test`

  Done when: exits 0, and `grep -n '"unscored"' extensions/dominicode-verified-done.ts` finds the branch next to the `gave-up` one

  Evidence: Pi: `unscored` notifies next to `gave-up`; added a Pi wiring test (red: no notice) instead of only the grep; `npm test` 51/51, `scripts/check.mjs` ✓ (2026-12-23)

---

## Phase 3 — Skill text (contract and lifecycle guidance)

- [x] TASK-30 — 📝 **Template: optional `Canary:` line on 🟢 tasks + UNSCORED Evidence**

  Criterion: `spec.md §3 task contract` (all three bullets)

  Files: `SK/templates/tasks.md`

  Verify: `node scripts/check.mjs && grep -c "^  Canary:" skills/engineering/dominicode-sdd-creator/templates/tasks.md`

  Done when: exits 0 and the count is ≥1; the bullet explains apply → run → revert and names ai-workflow-kit `verify`; Evidence guidance mentions `UNSCORED — <reason>`; `templates/tasks-no-tdd.md` unchanged (`git diff --quiet -- skills/engineering/dominicode-sdd-creator/templates/tasks-no-tdd.md`)

  Evidence: `Canary:` bullet (apply → run → restore, ai-workflow-kit `verify`, `git diff --no-renames`) + UNSCORED Evidence bullet + optional `Canary:` line in the 🟢 template; `scripts/check.mjs` ✓; `^  Canary:` count 1; `tasks-no-tdd.md` unchanged (2026-12-23)

- [x] TASK-31 — 📝 **verification-loop.md: "Proof validity" (oracle, floor, canary, determinism)**

  Criterion: `spec.md §3 lifecycle guidance, bullet 1`

  Files: `SK/references/verification-loop.md`

  Verify: `grep -n -i "proof validity" skills/engineering/dominicode-sdd-creator/references/verification-loop.md`

  Done when: the section exists and names the four checks and "UNSCORED never closes a task"

  Evidence: § Proof validity table (oracle, floor, canary, determinism), WEAK and "UNSCORED never closes a task" (2026-12-23)

- [x] TASK-32 — 📝 **tdd-workflow.md: a 🔴 failing for environment reasons is UNSCORED**

  Criterion: `spec.md §3 lifecycle guidance, bullet 2` · `§4 flow 2`

  Files: `SK/references/tdd-workflow.md`

  Verify: `grep -n "UNSCORED" skills/engineering/dominicode-sdd-creator/references/tdd-workflow.md`

  Done when: found, with the re-run rule

  Evidence: 🔴 bullet: environment/import/config failure is UNSCORED, re-run until the expected failure; "A 🟢 written on top of an unscored 🔴 has no floor" (2026-12-23)

- [x] TASK-33 — 📝 **code-review.md: proof-validity check per PASS criterion**

  Criterion: `spec.md §3 lifecycle guidance, bullet 3` · `§4 flow 3`

  Files: `SK/references/code-review.md`

  Verify: `grep -n -i "proof validity" skills/engineering/dominicode-sdd-creator/references/code-review.md`

  Done when: found; missing floor evidence on a critical criterion is a blocker, missing canary a suggestion

  Evidence: §5 Tests: proof-validity bullet; no floor on a critical criterion = Critical, missing canary = Suggestion (2026-12-23)

- [x] TASK-34 — 📝 **final-verification.md: UNSCORED → gate FAIL, own row**

  Criterion: `spec.md §3 lifecycle guidance, bullet 4` · `§4 flow 4`

  Files: `SK/references/final-verification.md`

  Verify: `grep -n "UNSCORED" skills/engineering/dominicode-sdd-creator/references/final-verification.md`

  Done when: found in the gate rules and the summary template; known red only as listed in the lane

  Evidence: gate rule (UNSCORED → FAIL, not known red), `Unscored checks` line in the summary, PASS condition (2026-12-23)

- [x] TASK-35 — 📝 **SKILL.md: one line for the four checks, one for UNSCORED**

  Criterion: `spec.md §3 lifecycle guidance, bullet 5`

  Files: `SK/SKILL.md`, `.codex`/other distributions if `scripts/check.mjs` requires them in sync

  Verify: `node scripts/check.mjs`

  Done when: exits 0 and `git diff --stat -- skills/engineering/dominicode-sdd-creator/SKILL.md` shows at most a handful of added lines

  Evidence: one paragraph in Step 5 (SKILL.md diff +1/−1 line); `node scripts/build-agents.mjs` regenerated the `AGENTS.md` mirror the check requires; `scripts/check.mjs` ✓, `npm test` 51/51 (2026-12-23)

- [x] TASK-36 — 🔗 **Behavior evals still pass after the skill edits**

  Criterion: plan §5 risk 4 (skill text grows and triggers worse) · AGENTS.md evals rule

  Files: none

  Verify: `claude plugin eval . --ablation none --scaffold --allow-tools Write Edit --trust-plugin --no-publish -j 5`

  Done when: every case passes as in the last recorded run; if not run, reported as *not run* in the PR (AGENTS.md)

  Evidence: a regression, then fixed. `low-context-intent-first`, 24 runs per arm: base branch 22/24, this branch 12/24 (with the earlier 12 runs each: 32/36 vs 18/36, a real drop). Failing answers left out the "I detected a LOW-context request" sentence the grader requires (Step 0). Cause: the two-sentence proof-validity/UNSCORED text in SKILL.md Step 5, the only always-loaded change. Fix: SKILL.md keeps a one-clause pointer ("Evidence counts only from a valid proof that ran: see § Proof validity there (canaries, UNSCORED)."); the detail lives in `references/verification-loop.md`. After: 20/24 (vs base 22/24, within noise); full suite 5/5 cases at 100%. ~$25 of evals in total (2026-12-23)

---

## Phase 4 — Docs

- [x] TASK-40 — 📝 **README (en/es) + CHANGELOG**

  Criterion: `spec.md §6 documentation`

  Files: `README.md`, `README.es.md`, `CHANGELOG.md`

  Verify: `node scripts/check.mjs && grep -c "UNSCORED" README.md README.es.md CHANGELOG.md`

  Done when: exits 0 and each count is ≥1

  Evidence: README en/es: UNSCORED bullet in Verified done + "Proofs that can tell right from wrong" paragraph; CHANGELOG Unreleased (Proof validity, UNSCORED); `scripts/check.mjs` ✓; UNSCORED count 2/2/2 (2026-12-23)

---

## Phase 4b — Review fixes

- [x] TASK-50 — 🔴🟢 **Independent review findings**

  Criterion: `spec.md §6 consistency with the kit`, §3 (red→UNSCORED, gave-up list), template grammar

  Files: `extensions/verified-done-core.mjs`, `tests/verified-done.test.ts`, `templates/tasks.md`, `references/verification-loop.md`, `SKILL.md`, `specs/INDEX.md`, `spec.md`, `plan.md`

  Verify: `node scripts/check.mjs && npm test`

  Done when: exits 0, and each new test was red before its fix

  Evidence: review status CHANGES REQUIRED (Missing and Tangling). Red: 3 new tests failed on assertions (cmd.exe `(`/`@`/`%`/`!`/PATHEXT; gave-up without UNSCORED; red→127 escaped as `unscored`). Fixes: Major 1 kit rule ported literally; Major 2 template `Canary:` line holds only the path, bullet says "no notes after them"; Minor 1 "never a reason to change the behavior under test: fix the environment or the setup"; Minor 2 gave-up carries `unscored`, `statusText` appends `; unscored: …`; Minor 3 `StopState.red`; Minor 4 INDEX rule includes cmd.exe exit 1; Tangling `.gitignore` accepted into plan.md (skill rule). `scripts/check.mjs` ✓, `npm test` 55/55 on Windows; Linux (node:22 container) 54 + 1 skipped (the PATHEXT case is win32-only, as in the kit); PATHEXT guard mutation → its test fails (2026-12-23). Re-review: **Exact**, all 7 fixed; its 2 new minors done — a red-then-timed-out command reads "could not run", not "exited null" (test extended), and the cost of a real environment failure after a red is recorded as accepted in spec §3. `npm test` 55/55 (2026-12-23)

---

## Phase 5 — Final verification

- [x] TASK-90 — ✅ **Final verify (long loop of the lane)**

  Criterion: every §3 feature, §4 flow and §6 NFR

  Files: none

  Verify: `node scripts/check.mjs && npm test`

  Done when: exits 0, plus the lane's long loop per `AGENTS.md`, and TASK-36's eval result recorded

  Evidence: `node scripts/check.mjs` ✓ (2 skills, 61 files) and `npm test` 55/55 on Windows; Linux 54 + 1 skipped (long loop = short loop per `AGENTS.md`). TASK-36 PASS after the SKILL.md fix; lane re-run after it: `scripts/check.mjs` ✓, `npm test` 55/55. Gate PASS (2026-12-23)

---

## Coverage matrix

| Spec §3 / §4 / §6 | plan.md contract | Tasks |
|---|---|---|
| Task contract: `Canary:` line on 🟢 | `templates/tasks.md` | TASK-30 |
| Task contract: one-bullet explanation | `templates/tasks.md` | TASK-30 |
| Task contract: `UNSCORED — <reason>` Evidence | `templates/tasks.md` | TASK-30 |
| Guidance: four checks | `verification-loop.md` | TASK-31 |
| Guidance: 🔴 env failure is UNSCORED | `tdd-workflow.md` | TASK-32 |
| Guidance: review checks proof validity | `code-review.md` | TASK-33 |
| Guidance: final gate FAIL on UNSCORED | `final-verification.md` | TASK-34 |
| Guidance: SKILL.md lines | `SKILL.md` | TASK-35 |
| Verified-done: classification | `unscoredReason`, `isRed` | TASK-10, 11 |
| Verified-done: unscored-only → stop, no attempt, user told | `verdictOf`, `onStop`, `statusText` | TASK-12, 13, 20, 21, 22 |
| Verified-done: red + unscored → listed apart | `failureMessage` | TASK-12, 13 |
| Verified-done: known red stays out | `isRed` | TASK-12, 13 |
| Flow 1 (runner missing) | core + hook | TASK-12, 20 |
| Flow 2 (🔴 wrong reason) | `tdd-workflow.md` | TASK-32 |
| Flow 3 (weak proof in review) | `code-review.md` | TASK-33 |
| Flow 4 (final with unscored E2E) | `final-verification.md` | TASK-34 |
| §6 backward compatibility | — | TASK-01, 13, 90 |
| §6 honesty / security of messages | `statusText`, `failureMessage` | TASK-12, 20 |
| §6 consistency with ai-workflow-kit | `unscoredReason` | TASK-10 |
| §6 language / documentation | — | TASK-40 |
| plan §5 risk 4 (triggering) | evals | TASK-36 |

Orphans: none.
