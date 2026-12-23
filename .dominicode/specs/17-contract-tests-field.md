# Spec: Optional `Contract tests:` field in tasks.md

> CBRM light contract, copied from `.dominicode/spec.template.md`.

**Issue:** https://github.com/bezael/sdd-creator/issues/17
**Date:** 2026-12-13

## What is wanted

A `tasks.md` generated from the SDD template can name, for each 🔴/🟢 task, the
test files its proof relies on, in the exact syntax ai-workflow-kit `verify`
reads (`Contract tests:`), so `verify --freeze` locks those tests and a weakened
test shows up as SUSPICIOUS instead of a green box. The skill says when to freeze
and that accepting a changed proof is a human decision.

## What is out of scope

- No change to `SKILL.md` (no new step; the evals do not need to re-run).
- No change to `templates/tasks-no-tdd.md`: it has no test files to lock.
- No change to the one-line compact task rows (TASK-20, TASK-30…): `verify`
  only reads a `Verify:` that sits on its own line, so a `Contract tests:`
  there would be ignored. That is a separate gap, not this Issue.
- No change to ai-workflow-kit, no release, no version bump.

## Acceptance criteria

| # | Criterion | How it is verified |
|---|-----------|--------------------|
| 1 | The 🔴 and 🟢 multi-line examples in `templates/tasks.md` carry a `Contract tests:` line after `Verify:` | `grep -n "Contract tests:" templates/tasks.md` |
| 2 | The Conventions section says the field is optional, a repo-relative path or glob (comma-separated for several), and when to use it | `grep -n "Contract tests" templates/tasks.md` |
| 3 | A tasks.md filled from the template parses with ai-workflow-kit and `--freeze` locks the listed test file | fixture repo: `node ai-workflow-kit/bin/cli.js verify demo --freeze --yes` → `verify.lock.json` has the test file under TASK-10 and TASK-11 |
| 4 | A tasks.md without the field keeps working (field optional on both sides) | same fixture without the lines: `--freeze` exits 0 and locks the command text |
| 5 | `references/verification-loop.md` says to freeze once the 🔴 tests are written, and that `--accept-change` is for the human only | `grep -n "accept-change" references/verification-loop.md` |
| 6 | Lane stays green: generated files in sync, links valid, tests pass | `node scripts/check.mjs` · `npm test` |

## Change scope

- `skills/engineering/dominicode-sdd-creator/templates/tasks.md`
- `skills/engineering/dominicode-sdd-creator/references/verification-loop.md`
- `.dominicode/specs/17-contract-tests-field.md` (this contract)

## Risks

- `check.mjs` rejects CRLF and broken relative links: both caught by the short loop.
- A syntax drift between the template and the `CONTRACT` regex in
  ai-workflow-kit `bin/plan-verify.js` would silently lock nothing: criterion 3
  runs the real parser.

---

## Verdict

Status: PASS
Alignment: Exact

| # | Criterion | Status | Evidence |
|---|-----------|--------|----------|
| 1 | 🔴/🟢 examples carry `Contract tests:` | PASS | `grep -n "Contract tests:" templates/tasks.md` → lines 87 (TASK-10) and 103 (TASK-11) |
| 2 | Conventions explain the field | PASS | line 31: optional, repo-relative path or glob, comma-separated, own line |
| 3 | Real parser locks the listed test | PASS | fixture from the template, ai-workflow-kit 5cec96d `verify demo --freeze --yes` → exit 0, "2 command(s) and 2 file(s)"; before the change: "0 file(s)" with two warnings (Red) |
| 4 | Field stays optional | PASS | same fixture with the lines stripped → exit 0, "2 command(s) and 0 file(s)", warnings only |
| 5 | Freeze timing and human-only `--accept-change` documented | PASS | `references/verification-loop.md` § "Locking the proof (optional)" |
| 6 | Lane green | PASS | `node scripts/check.mjs` → "All checks passed (2 skills, 60 Markdown files)"; `npm test` → 40/40 |

**Long loop:** check.mjs PASS · npm test 40 pass, 0 fail
**Out-of-scope changes:** none
**Not run:** behavior evals (`claude plugin eval`): `SKILL.md` is unchanged and the template edit adds an optional field; the evals assert trigger and no-TDD rules this change doesn't touch.
