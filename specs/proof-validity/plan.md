# Technical Plan — Proof validity and UNSCORED results in the SDD lifecycle

> Derived from `spec.md` (accepted 2026-12-23, open questions closed: a timeout is UNSCORED in verified-done; this branch stacks on `feat/contract-tests-field`).

---

## 1. Final stack

Nothing new — the project's commitments:

- **Skills / templates:** plain Markdown under `skills/engineering/dominicode-sdd-creator/`.
- **Verified done:** plain ESM `extensions/verified-done-core.mjs` (no dependencies), rendered by the Pi extension and `hooks/verified-done.mjs`.
- **Test runner (unit):** `node --test "tests/*.test.ts"`, already in use (Step 3.5 case A); `run` is injected in `onStop`, so exit codes and timeouts are faked without a real shell.
- **CI:** existing workflow; nothing to change.

### Discarded options

- **Running canaries from this repo:** discarded — ai-workflow-kit `verify` already owns proof execution; two runners would drift (shared decision: separate tools, each reads the other's format).
- **Counting UNSCORED as an attempt:** discarded — the agent can't fix a missing runner, so it would burn three tries and end in a misleading "still red".
- **Making a missing canary a review blocker:** discarded — canaries are opt-in; only missing floor evidence on a critical criterion blocks.

---

## 2. Data model

- **CommandRun** (existing) — `{ code, output, timedOut }`, unchanged. A new helper `unscoredReason(run)` returns `"could not start"` (code null, not timed out), `"timed out"`, `"not executable"` (126), `"command not found"` (127, 9009, or on win32 exit 1 with an unresolvable first word — same rule and built-in list as ai-workflow-kit `classifyRun`; the helper takes `command` and an injected `resolves`), or `null`.
- **Verdict** (existing union) — gains `{ kind: "unscored", unscored: { command, reason }[] }`; `red` gains an optional `unscored` list.
- **onStop action** — gains `"unscored"`: let the agent stop, attempts untouched, `recheck` cleared.
- **Task Evidence** (Markdown) — accepts `UNSCORED — <reason>`; the task stays unchecked.

---

## 3. Contracts

**Core (`extensions/verified-done-core.mjs`):**

| Function | Change |
|---|---|
| `unscoredReason(run)` | new, pure, exported |
| `isRed(r)` | red only when not known red, not UNSCORED and `code !== 0` |
| `verdictOf(results)` | red if any red (with `unscored` attached); else `unscored` if any unscored non-known-red; else green |
| `failureMessage(results, …)` | appends "These could not run, so they are not a verdict on your change: … Do not edit the lane or tests to work around them." when any are unscored |
| `statusText(verdict)` | `? short loop unscored: <command> (<reason>)[, …]` |
| `onStop` | `unscored` verdict → `{ action: "unscored", verdict }`, no attempt counted |

**Renderers:** `hooks/verified-done.mjs` sends `statusText` as `systemMessage` for `unscored` (as for `gave-up`), never `decision: block`; the Pi extension shows it as a notification, same as `gave-up`.

**Skill text:**

- `templates/tasks.md` — 🟢 task gains `Canary: \`specs/[slug]/canaries/[case].patch\`` (optional) and one bullet in the contract section explaining it; the Evidence guidance mentions `UNSCORED — <reason>`.
- `references/verification-loop.md` — new section "Proof validity": oracle, floor, canary, determinism; UNSCORED never closes a task.
- `references/tdd-workflow.md` — a 🔴 failing for environment / import / config reasons is UNSCORED, not red evidence.
- `references/code-review.md` — proof-validity check per PASS criterion; missing floor evidence on a critical criterion = blocker; missing canary = suggestion.
- `references/final-verification.md` — UNSCORED required check → gate FAIL; own row in the summary; known red only as listed in the lane.
- `SKILL.md` — one line each for the four checks and UNSCORED, pointing to the references.
- README.md / README.es.md / CHANGELOG.md.

---

## 4. External dependencies

None. The `Canary:` line is executed by ai-workflow-kit `verify` (counterpart spec `verify-proof-validity`); without the kit it is still a reviewable statement of what the proof must reject.

---

## 5. Technical risks and mitigations

- **Risk:** an agent change that hangs the tests ends as UNSCORED and the agent stops. **Mitigation:** accepted in the spec; the user always sees `? short loop unscored … (timed out)`, never green.
- **Risk:** the Claude Code and Pi renderers disagree on the new action. **Mitigation:** both render from `statusText`; `tests/claude-hook.test.ts` asserts the hook output for `unscored`.
- **Risk:** the cmd.exe rule drifts from ai-workflow-kit `classifyRun` (it did: `(`/`@`, `%`/`!`, PATHEXT were fixed in the kit only). **Mitigation:** same wording and the same three test cases in both repos; the core JSDoc says to keep them in step. A shared module is a follow-up. (Reflow 2026-12-23.)
- **Risk:** the agent breaks a red command so it becomes UNSCORED and stops. **Mitigation:** `StopState.red` remembers the prompt's red commands; one of them turning UNSCORED stays red. (Reflow 2026-12-23.)
- `.gitignore` gains `specs/**/.work/`, which the skill's own rule requires for the ephemeral plan of this spec.
- **Risk:** a lane command that legitimately exits 127 as a test result. **Mitigation:** none needed in practice; documented in the core header.
- **Materialized 2026-12-23:** two sentences in SKILL.md Step 5 halved the LOW-context eval (22/24 → 12/24). Reflow: SKILL.md carries only a one-clause pointer; every rule lives in references.
- **Risk:** skill text grows and triggers worse. **Mitigation:** one line in SKILL.md, detail in references; run the existing evals (`claude plugin eval`) before release.

---

## 6. Build order

1. **Core classification** (`unscoredReason`, `isRed`, `verdictOf`, `statusText`, `failureMessage`, `onStop`) — the only code; everything else describes it.
2. **Renderers** (Claude hook, Pi extension) — depend on the new action.
3. **Template + references + SKILL.md** — independent of the code, written after so the vocabulary matches the shipped messages.
4. **Docs + evals** (README en/es, CHANGELOG, `claude plugin eval`).

---

## 7. Execution strategy

- [x] **Modo Paso a Paso (Turn-based)**
- [ ] **Modo Bucle Autónomo (Goal-based Loop)**

---

## 8. Definition of done for the plan

- [x] Every Section 3 feature maps to a contract: task contract → `templates/tasks.md`; lifecycle guidance → the four references + SKILL.md; verified-done → core + renderers
- [x] Every risk has a mitigation
- [x] The build order has no cycles
- [x] The test runner is decided: `node --test`, already in use
- [x] The execution strategy is selected
- [x] The stack matches the project
- [x] The user confirmed the stack (spec approved 2026-12-23)
