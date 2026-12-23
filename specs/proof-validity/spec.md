# Spec — Proof validity and UNSCORED results in the SDD lifecycle

## Source

```yaml
source:
  - type: doc
    title: "Harness² — recursive agent harnessing (google-research/harness2)"
    url: https://github.com/google-research/harness2
    note: a failed evaluation stays unscored, never zero
  - type: doc
    title: "Introducing harness adapters (Hugging Face blog, 2026-11-20)"
    url: https://huggingface.co/blog/harness-adapters-at-scale
    note: openenv validate checks (oracle / floor / canary / determinism); wrong-answer controls found verifiers that accepted known-wrong answers
```

Related: `claude-verified-done`, `pi-verified-done` (the shared core), `ak-config-fallback`. Counterpart in ai-workflow-kit: `specs/verify-proof-validity` (`verify` runs the `Canary:` line and reports WEAK / UNSCORED). Builds on the `Contract tests:` line (branch `feat/contract-tests-field`).

---

## SECTION 1 — Product Vision

A task's evidence counts only when its proof could tell right from wrong and actually ran: the lifecycle names the four checks a proof must pass (oracle, floor, canary, determinism), and every tool in the repo reports a proof that could not run as UNSCORED instead of red or green.

---

## SECTION 2 — Users and Use Cases

**User developer (runs the SDD lifecycle with an agent):** gets 🟢 tasks with an optional canary for criteria that have an obvious wrong answer, and an Evidence vocabulary that separates "failed" from "couldn't run".

**User reviewer (reads the verdict):** sees in Code Review whether each critical criterion's proof was shown to reject wrong code, and in the Final Verification summary how many checks are UNSCORED.

**System agent (Claude Code or Pi with verified-done):** is not sent back to "fix the code" when the short loop could not run (command missing, environment down), and does not burn its three attempts on a problem it cannot fix.

---

## SECTION 3 — Features

**Module task contract (`templates/tasks.md`, `templates/tasks-no-tdd.md` untouched):**
- The system's 🟢 task template includes an optional `Canary:` line: one or more repo-relative patch files in backticks, comma-separated, on a line of its own, same grammar as `Contract tests:`.
- The template explains it in one bullet: a canary is a small known-wrong change to the implementation that the Verify must reject; a proof runner such as ai-workflow-kit `verify` applies it, runs the proof, reverts it.
- The system's Evidence guidance accepts `UNSCORED — <reason>` as a recorded result that never checks a task off.

**Module lifecycle guidance (references):**
- The system documents proof validity as four checks in `references/verification-loop.md`: oracle (the implementation passes), floor (the 🔴 failed for the expected missing behavior), canary (a known-wrong implementation fails, when a `Canary:` line exists) and determinism (the proof passes on every repeat when flakiness is suspected).
- The system states, in `references/tdd-workflow.md`, that a 🔴 whose run failed for environment, import or configuration reasons is UNSCORED, not red evidence, and must be re-run once the cause is fixed.
- The system's Code Review (`references/code-review.md`) checks proof validity for each criterion it marks PASS, and reports a critical criterion whose proof has no floor evidence as a finding; a missing canary is a suggestion, never a blocker.
- The system's Final Verification (`references/final-verification.md`) treats any UNSCORED required check as gate FAIL and lists it in its own row of the summary, apart from FAIL and known red.
- The system's SKILL.md mentions the four checks and UNSCORED in one line each, pointing to the references.

**Module verified-done (`extensions/verified-done-core.mjs`, shared by the Pi extension and the Claude Code hook):**
- The system classifies a short-loop command as UNSCORED when it could not produce a verdict: spawn error, exit 126, 127 or 9009, exit 1 under `cmd.exe` when the first word is neither a built-in nor found by `where`, or killed by the 10-minute timeout. *(Reflow 2026-12-23, from ai-workflow-kit TASK-11: `cmd.exe` exits 1 for a missing command.)*
- The system, when the short loop has no red and at least one UNSCORED command, lets the agent stop, does not count an attempt, and tells the user `? short loop unscored: <command> (<reason>)` — never the green status.
- The system, when the short loop has red and UNSCORED commands, sends the red ones back to the agent as today and lists the UNSCORED ones apart, saying they could not run and that the agent must not edit the lane or tests to work around them.
- The system keeps known-red commands out of the verdict, as today, even when they are UNSCORED.
- The system treats a command that was red earlier in the same prompt and is now UNSCORED as red, saying so in the message: breaking the command is not a way to stop. Accepted cost: if that command then fails for a real environment reason (staging down, timeout), it spends an attempt. (Reflow 2026-12-23, review Minor 3.)
- The system, when it gives up after three red attempts, still lists the UNSCORED commands next to the red ones. (Reflow 2026-12-23, review Minor 2.)

---

## SECTION 4 — Flows

### Flow 1 — The lane's runner is missing
1. The lane's short loop is `npm run lint` and `npx vitest run`; vitest is not installed in this checkout.
2. The agent edits a file and stops.
3. verified-done runs the loop: lint exits 0, vitest exits 127.
4. The system lets the agent stop, keeps the attempt counter at 0 and shows the user `? short loop unscored: npx vitest run (command not found)`.
5. **Error:** lint also fails with exit 1 → the agent gets the lint failure as attempt 1 of 3, plus a separate note that `npx vitest run` could not run.

### Flow 2 — A 🔴 that fails for the wrong reason
1. TASK-20 🔴 runs `pytest tests/test_votes.py`; it fails with `ModuleNotFoundError: no module named 'app'`.
2. Following `tdd-workflow.md`, the agent records `Evidence: UNSCORED — import error, not the missing behavior` and leaves TASK-20 unchecked.
3. The agent fixes the import path, re-runs, sees the expected assertion failure, and records the red evidence.
4. **Error:** the agent writes the 🟢 before a scored red exists → Code Review reports the missing floor evidence for that criterion as a finding.

### Flow 3 — Review of a weak proof
1. Code Review reads TASK-21 🟢 (criterion: "the vote count increments by exactly one") and its test, which only asserts the response is 200.
2. The reviewer reports: proof does not reject a known-wrong implementation; suggests an assertion on the count and a `Canary:` patch that increments by two.
3. **Error:** the criterion is critical and its 🔴 has no recorded failure → finding raised as a blocker for the PASS verdict on that criterion, not as a suggestion.

### Flow 4 — Final Verification with an unscored check
1. The long loop's E2E command times out because the staging database is down.
2. Final Verification records `E2E — UNSCORED (timed out)`.
3. The gate result is FAIL; `tasks.md` stays `In Progress`; the summary's Unscored row names the check and the reason.
4. **Error:** the agent re-labels the E2E as known red to pass the gate → not allowed: known red is only what the lane lists as known red.

---

## SECTION 5 — Architecture

Fixed by the project (`specs/INDEX.md` shared decisions), not re-opened:

- Skills and templates stay plain Markdown; the CBRM vocabulary (contract, lane, verdict) is reused, and UNSCORED / WEAK are added as verdict labels.
- One implementation of the stop rule: the UNSCORED classification lives in `extensions/verified-done-core.mjs`; the Pi extension and `hooks/verified-done.mjs` only render the new `unscored` action.
- Tests with `node --test` in `tests/verified-done.test.ts` and `tests/claude-hook.test.ts`, with the injected `run` already used there (no real shell needed for exit codes).
- This repo does not run canaries: sdd-creator writes the `Canary:` line; ai-workflow-kit `verify` runs it (shared decision "separate tools that read each other's format").

---

## SECTION 6 — Non-functional requirements

- **Backward compatibility:** a task list without `Canary:` lines and a lane whose commands all run behave exactly as today; every existing test in `tests/` passes unchanged except the ones asserting that a not-found command is red, which change to UNSCORED.
- **Honesty of output:** an UNSCORED result is never shown with the green status and never counted as passed; it never consumes an attempt.
- **Security:** the agent-facing message never tells the agent to change the lane, tests or `AGENTS.md`; it says the opposite.
- **Consistency:** the same exit conditions (spawn error, 126, 127, 9009, the `cmd.exe` exit-1 rule, timeout) define UNSCORED here and in ai-workflow-kit `verify`.
- **Language:** skill text, templates, code and tests in English; README.es.md in Spanish.
- **Documentation:** README (en/es) and CHANGELOG describe the `Canary:` line, the four checks and UNSCORED.

---

## Decisions on open questions (accepted 2026-12-23)

1. A timeout is UNSCORED in verified-done: the user is told, the status is never green.
2. This branch stacks on `feat/contract-tests-field`, since `Canary:` sits next to `Contract tests:`.
