# Changelog

All notable changes to this project, following [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [SemVer](https://semver.org/).

## [Unreleased]

## [2.0.0] - 2026-12-23

### Added

- **Runnable CBRM example:** the READMEs and `references/examples.md` link to [`bezael/cbrm-demo`](https://github.com/bezael/cbrm-demo), which takes the vote/unvote Issue to a verified PR with both skills, including a review that returned CHANGES REQUIRED on correct code.
- **Pi package:** the root `package.json` makes the repo installable in [Pi](https://pi.dev) with `pi install git:github.com/bezael/sdd-creator`. It lists the skills one by one, carries the `pi-package` keyword for the Pi gallery, and the READMEs document the install. `dominicode-harness-init` detects `.pi/` and mentions Pi among the agents that read `AGENTS.md`.
- **Verified done, a Pi extension** (`extensions/dominicode-verified-done.ts`, shipped by the Pi package): when the agent stops after changing files, it runs the short loop of the lane in `AGENTS.md`, and a red command sends the failure back to the agent for one more turn, up to three per prompt. Commands annotated `known red` run but never send it back. The footer shows the verdict; `/verify` runs the loop on demand and `/verify off|on` toggles it. Changes made only through bash are caught by a `git status` snapshot that includes each changed file's size and mtime. Tested with `node --test` (`npm test`, now in CI) and end to end in a Pi session with a scripted model.
- **Verified done for Claude Code:** the `dominicode-sdd-creator` plugin ships `hooks/hooks.json`, which runs `hooks/verified-done.mjs` on `UserPromptSubmit`, `PostToolUse` and `Stop`. A red short loop answers the `Stop` with `decision: block` and the failure, so Claude keeps working; same three-try cap and known-red rule as Pi, a `systemMessage` with the verdict, and `DOMINICODE_VERIFIED_DONE=off` to turn it off. Both agents run one implementation, `extensions/verified-done-core.mjs`. Checked in a real Claude Code session: asked only to add a comment to a file with a hidden bug, Claude was sent back by the hook and fixed the bug.
- **ai-workflow-kit compatibility:** verified done falls back to the `Test` / `Lint` / `Typecheck` commands of `.ak/config.md` when `AGENTS.md` has no lane, and `dominicode-harness-init` reads that file as a source of candidate commands (still run before they reach the lane, and never written). The kit reads the lane in return (`verify --final`, `/ak-setup`).
- **This repo follows CBRM:** its `AGENTS.md` has Contract, Lane (short loop `node scripts/check.mjs` + `npm test`) and Verdict, with the light contract template in `.dominicode/` and a PR template.

- **Proof validity:** `references/verification-loop.md` names the four checks a proof must pass before its evidence counts — oracle, floor, canary and determinism. The 🟢 task template gains an optional `Canary:` line (patch files with a known-wrong change the Verify must reject, run by ai-workflow-kit `verify`), Code Review checks proof validity per PASS criterion (no floor evidence on a critical criterion is Critical, a missing canary is a suggestion), and a 🔴 that fails for environment reasons is UNSCORED, not red evidence.
- **UNSCORED:** a check that could not produce a verdict (spawn error, exit 126/127/9009, `cmd.exe` exit 1 with an unresolvable command, timeout) is UNSCORED. Verified done lets the agent stop without counting an attempt and shows `? short loop unscored: …` (Claude Code `systemMessage`, Pi notification); with red commands too, the agent gets the red ones and a separate could-not-run list. Final Verification fails on any UNSCORED required check and lists it on its own line.

### Changed

- **The marketing skills moved to their own repo,** [bezael/dominicode-marketing](https://github.com/bezael/dominicode-marketing), so this one only carries engineering skills. The `dominicode-marketing` plugin is no longer in the `dominicode` marketplace, and the Pi package ships the two engineering skills only. If you installed `dominicode-marketing@dominicode`, uninstall it and install it from the new repo.

- `scripts/check.mjs` keeps `package.json` in line with the plugins (same skills, same version) and fails on frontmatter that strict YAML loaders such as Pi reject. It also fails when a `"pi"."extensions"` entry is missing or not shipped by `"files"`, or when `hooks/hooks.json` lacks its `"hooks"` wrapper or runs a script that doesn't exist.
- `scripts/check.mjs` and `scripts/build-agents.mjs` read every plugin in `marketplace.json`, not only the root `plugin.json`. Every skill gets a generated `AGENTS.md`.

## [1.10.0] - 2026-10-12

### Added

- **Claude Code marketplace:** `.claude-plugin/marketplace.json` makes the repo installable as a plugin with `/plugin marketplace add bezael/sdd-creator` and `/plugin install dominicode-sdd-creator@dominicode`. The READMEs document the install and update commands, and `scripts/check.mjs` keeps the marketplace entry in line with `plugin.json`.

### Changed

- **`AGENTS.md` is now generated from `SKILL.md`** by `scripts/build-agents.mjs` (same body, no frontmatter), for both skills. The hand-maintained mirrors had drifted: the SDD mirror asked for a confirmation after Step 4 (`tasks.md`) that `SKILL.md` never required. `SKILL.md` wins. `scripts/check.mjs` now fails when an `AGENTS.md` is out of date.
- `dominicode-sdd-creator` `SKILL.md` loads less up front: Step 4-bis, the no-TDD hand-off and the `.work/` detail point to `references/test-runner-detection.md` (new "Hand-off in this mode" section) and `templates/implementation.md`, which already held most of it. The Case E gate stays in `SKILL.md`.
- `dominicode-harness-init` `SKILL.md` states that the `AGENTS.md` it generates for the target repo comes from `templates/AGENTS.template.md` (previously only in its mirror).

## [1.9.0] - 2026-10-12

### Added

- **`intent.md` — the idea before the spec (Step 1.5):** a new template, `templates/intent.md`, captures the idea in the originator's words before anything is specced. It records problem, proposed outcome, affected users and systems, constraints, out of scope, open questions, and an explicit accept/reject decision. It is required for LOW-context requests, optional for MEDIUM, and skipped for HIGH, where the Issue or PRD already is the intent. The spec is derived from the accepted intent and points to it with `source: { type: intent }`. Adapted from the `intent.md` artifact in Anthropic's *AI-Native SDLC Playbook* (2026-08-21).
- **Follow-up intents:** tangling code the user doesn't accept is still removed from the change, but the idea behind it can be kept as a new `intent.md` with `origin: follow-up` instead of being lost.
- New hard rule: never draft `spec.md` from a LOW-context request without an accepted `intent.md`.

### Changed

- `templates/specs-index.md`: new **intent** status (and **rejected**) for folders that only hold an idea.
- `templates/spec.md`: `source` is now a list, so a GitHub Issue, an accepted intent and a PRD/doc (`type: doc`) can be recorded together. A single-object `source` from earlier specs still reads as one entry.
- READMEs: the workflow and the template tree include `intent.md`.
- Repository: `node scripts/check.mjs` (run in CI on every PR) checks `plugin.json`, version, `SKILL.md`/`AGENTS.md` mirror structure, links, tables, line endings and credits. `evals/` adds five `claude plugin eval` cases for the SDD hard rules: no-TDD is never inferred, an explicit "no tests" goes through the gate, LOW context interviews before any spec, HIGH context stops after `spec.md`, and a clear bug fix doesn't trigger the skill.

### Fixed

- `SKILL.md` spec and plan rules still required Spanish phrasing (`El usuario puede ...`, `A decidir con el agente`, `Stack final`) while `templates/spec.md`, `templates/plan.md` and the `AGENTS.md` mirror use English. Claude Code and non-Claude agents now produce specs with the same wording.

## [1.8.0] - 2026-09-23

### Added

- **Contract Based Review Method (CBRM):** the repo now names the method it ships, which takes a GitHub Issue to a verified PR as `Issue → Contract → Lane → Verdict → PR`. The **contract** is the spec's acceptance criteria, each with the command that proves it. The **lane** is where the agent may work and how it checks itself (harness, known reds, conventions, boundaries). The **verdict** is per-criterion evidence plus an alignment verdict, delivered in the PR so the reviewer opens the diff only where it is red. New reference `references/cbrm.md` maps the SDD lifecycle onto the three pieces and sets the full-vs-light contract rule.
- **New skill `dominicode-harness-init`:** audits a repository's real verification mechanisms (build, type check, tests, lint, CI, E2E), runs every candidate command, and generates an `AGENTS.md` with three top-level sections: **Contract**, **Lane** and **Verdict**. It also generates a light spec template for small Issues and a PR template with Contract, Lane and Verdict sections. It reports the harness level (0–4) with gaps ordered by impact. It never writes a command it has not run.
- New hard rule in `SKILL.md` and `AGENTS.md`: always deliver Code Review and the PR as a CBRM verdict against the contract, never as a summary of what the implementer did.

### Changed

- `references/code-review.md`: the recommended output is now the **Verdict**. It leads with status, alignment and a criterion → status → evidence table, followed by out-of-scope changes and then findings. The review reads the repository's `AGENTS.md` as scope input, and a change that crosses a lane boundary without recorded permission is at least an Important finding.
- `references/final-verification.md`: when the repo has a lane, its long loop is the authoritative command set for the gate, and any red not on the known-reds list fails it.
- `SKILL.md` / `AGENTS.md`: a new CBRM section maps the lifecycle onto contract, lane and verdict, and recommends `dominicode-harness-init` when the repo has no lane. The PR hand-off now carries the verdict.
- `plugin.json` lists both skills and its description reflects CBRM.
- **Install layout for non-Claude agents:** Codex, Cursor, Gemini CLI, Aider and Continue installs now copy each skill into `.agents/<skill>/` instead of copying the SDD `AGENTS.md` and `templates/` over the project root. The root `AGENTS.md` is reserved for the lane generated by `dominicode-harness-init`; Cursor (`.cursor/rules/dominicode.mdc`) and Gemini (`GEMINI.md` with `@AGENTS.md`) point to it. Claude Code per-project and Claude.ai installs include both skills.
  - **Upgrading from 1.7.x (non-Claude agents):** re-running the copy commands leaves the old files. Delete or move into `.agents/dominicode-sdd-creator/` the root `AGENTS.md` copied from the SDD skill, `GEMINI.md`, `.cursor/rules/dominicode-sdd-creator.mdc`, `./templates` and `./references` before running `dominicode-harness-init`. harness-init now detects that old root file and proposes replacing it with the lane instead of merging into it.
- **Light contract location:** `dominicode-harness-init` always generates `.dominicode/spec.template.md`, including in SDD repos, and filled copies live at `.dominicode/specs/<issue-number>-<slug>.md`. The template is never filled in place.
- Repository: `.gitattributes` enforces LF line endings; `specs/INDEX.md` records the CBRM shared decisions.

## [1.7.0] - 2026-08-30

### Added

- **Alignment verdict in Code Review:** requirements compliance now closes with an explicit PR-issue alignment classification — `Exact`, `Tangling`, `Missing` or `Missing and Tangling` (taxonomy from Isik et al., via *"Rethinking Code Review in the Age of AI"*, arXiv:2605.17548). The recommended review output carries an `Alignment:` line next to `Status:`, and a verdict other than `Exact` cannot be part of a PASS unless the user explicitly accepted the deviation and it was reflowed into the spec first — out-of-scope code is removed or specced, missing work is completed or descoped in writing.
- **Review retrospective feeding project memory:** a review now closes by listing its durable learnings — a cross-cutting decision confirmed or overturned, an alternative rejected with its reason, a risk that materialized in a specific module. The Step 5 hand-off promotes the genuinely cross-cutting ones into `specs/INDEX.md` § Shared decisions, citing the slug, so the next review starts from what this one taught instead of rediscovering it. New "Review retrospective" section in `references/code-review.md`; `templates/specs-index.md` documents the promotion.
- **Risk-prioritized review depth:** when git history is available, review depth goes first to files with high churn and fix history — the strongest deterministic predictors of where defects cluster. A file with no history is new code (unknown risk, not low), and the signal orders the review without ever being a finding itself.
- New hard rule in `SKILL.md` and `AGENTS.md`: always close Code Review with an alignment verdict and promote its durable learnings to `specs/INDEX.md` at hand-off.

### Changed

- Evidence in review findings is now mandatory, not aspirational: every finding cites the affected criterion/task and a file or diff location — a claim that cannot be anchored to the diff is an observation, not a finding — and any verification not executed is reported as *not run*, never assumed PASS.

## [1.6.0] - 2026-08-30

### Added

- Explicit lifecycle status in both task templates: `Not Started`, `In Progress` and `Completed`. `tasks.md` is canonical once created and `specs/INDEX.md` mirrors it; `Completed` requires task evidence, no coverage orphans, a non-blocking Code Review and Final Verification PASS.
- Evidence-based task contracts in both TDD and no-TDD templates: stable `TASK-XX` IDs plus Criterion, Files, Verify, Done when and concise Evidence. Tasks can no longer be closed from an implementer's assertion alone.
- `references/verification-loop.md`: tool-agnostic Implement → Verify → Fix behavior, stopping/reflow rules, manual checks, false-positive prevention and task/module/final verification levels.
- `references/code-review.md`: requirements-first review using the source Issue, SDD artifacts, real diff and verification results, with an independent-reviewer expectation.
- `references/final-verification.md`: the pre-PR gate, including the explicit requirement to recheck previously passed evidence.
- Optional GitHub Issue provenance block in `templates/spec.md` and an end-to-end vote/unvote example covering Issue through PR.

### Changed

- The official lifecycle now closes the full loop: Understand → Spec → Plan → Tasks → Implement → Verify/Fix → Code Review → Final Verify → PR/Handoff.
- Traceability now extends from Issue through Evidence and Review to PR without adding a new source of truth.
- `.work/implementation.md` now drives one-task-at-a-time Verify/Fix retries while remaining ephemeral scratch.
- Autonomous execution is described in host-agnostic terms; `/goal` remains an optional host capability, not a methodology dependency.

## [1.5.0] - 2026-08-14

### Added

- **No-TDD mode (case E), opt-in only:** a user who explicitly asks for no tests now gets a complete, executable task list instead of being left with `spec.md` + `plan.md` and nothing to run. New template `templates/tasks-no-tdd.md`: each Section 3 criterion becomes a 🔨 Build task paired with a ✅ Verify task written as **Given / When / Then**, with a line to record the result. Phase 0 replaces the runner with lint + typecheck + boot smoke — the only automated signals left. The file carries a banner with the date and the fact that the user requested it.
- **Case E gate (Step 3.5) — three conditions, all required:** the user says it in their own words, unprompted; the agent never offers the mode; the agent never infers it from `hazlo rápido`, `es un prototipo`, a deadline, or a repo with no runner. Plus one mandatory question separating *"not now"* (stay in TDD, defer the 🔴 tasks) from *"never"* (case E), the cost stated once without moralizing, and a single explicit confirmation — anything hedged keeps TDD. Full protocol in `references/test-runner-detection.md` § "Case E".
- **Step 4-bis** in `SKILL.md` and `AGENTS.md`: how to write the degraded task list, plus the hand-off note that an autonomous `/goal` loop **cannot close a ✅** — its stop condition is "all tests pass" and there are none, so turn-based is the recommendation.
- **Upgrade path** at the end of `tasks-no-tdd.md`: every ✅ converts 1:1 into a 🔴 (Given = fixture, When = call, Then = assertion) without rewriting the spec. The 🔴 tasks that don't go green immediately are the bugs shipped while there were no tests.

### Changed

- **Case E stops being an exit and becomes a mode.** Until now it declared the skill inapplicable and dropped `tasks.md` entirely, which pushed the user into improvising exactly the execution this methodology exists to prevent. The acceptance criteria now survive; only who verifies them changes.
- **The coverage matrix still gates hand-off in no-TDD mode** (task column reads 🔨/✅) and gains one rule: a checked 🔨 whose ✅ was never run is also an orphan. With no runner, that matrix is the only completeness signal left. Reflected in `references/traceability.md`.
- `specs/INDEX.md` rows carry a `· no-TDD` marker on their status, so project memory remembers which specs shipped without a safety net.
- `templates/plan.md` § "Stack final → CI / Tests" accepts `none — no tests, requested by the user on [date]` as the only alternative to a runner: a recorded decision, never a blank.
- Three new hard rules in `SKILL.md` and `AGENTS.md`: never propose/offer/infer the mode, never ship a `tasks.md` without 🔴/🟢 and without the banner, never drop a criterion or the coverage matrix.

## [1.4.0] - 2026-07-14

### Added

- **Loop execution option:** The user can now choose between **Turn-based (Paso a Paso)** and **Autonomous Loop (Bucle Autónomo)** execution strategy for implementing tasks.
- **Plan strategy mapping:** Added the `Execution strategy` section in `plan.md` (Step 3) to explicitly document this choice.
- **Handoff choice:** Modified Step 5 (Hand-off) in `SKILL.md` and `AGENTS.md` to recommend `/goal` command for autonomous execution.

## [1.3.0] - 2026-06-10

### Added

- **Project grounding (Step 0.5):** before writing the spec, the agent inspects the existing project — stack in use, conventions and prior specs — and states a one-paragraph "Project Context Snapshot". Architecture proposals now anchor on what already exists instead of inventing a stack, and Step 3.5 *confirms* the test runner from this snapshot rather than re-scanning. New reference `references/codebase-inspection.md`.
- **Project memory (`specs/INDEX.md`):** a new committed index — a `Shared decisions` table (reusable cross-cutting choices) plus a per-spec table — maintained by the skill and read at Step 0.5 to avoid duplicating work and to reuse prior decisions. New template `templates/specs-index.md`. This is the zero-dependency, file-based stand-in for persistent semantic memory: no server and no embeddings, recall via the curated index plus `grep`/`Glob`.
- **Completeness validation (coverage matrix):** `tasks.md` now ends with a `## Coverage matrix` tracing every Section 3 feature → plan contract/entity → tasks, and hand-off is gated on having no orphan features. `plan.md` §7 reinforces the spec → plan half. New reference `references/traceability.md`.

### Changed

- `SKILL.md` and `AGENTS.md` gained Step 0.5, the pre-hand-off coverage gate and the `specs/INDEX.md` update at hand-off, three new hard rules, and the new resource links. Step 3.5 reworded to confirm the runner from the Step 0.5 snapshot.

## [1.2.0] - 2026-06-10

### Added

- Ephemeral implementation plan: new `templates/implementation.md` template plus Step 5 instructions in `SKILL.md` and `AGENTS.md`. At the start of each implementation session, the agent writes `specs/<feature>/.work/implementation.md` (gitignored, disposable) with the session's tasks, files to touch, execution order and test command. Includes the reflow rule: every durable decision goes back to `spec.md`/`plan.md`/`tasks.md`.
- Project-local `release-announcer` skill: generates the announcement copy for each release (X thread + LinkedIn post, in Spanish) from `CHANGELOG.md`, never inventing changes.

### Changed

- Attribution corrected across all documentation: SDD is an industry methodology; this repo distributes the **Dominicode adaptation** by Bezael Pérez. Credits change from "Methodology by" to "SDD adaptation by".

## [1.1.0] - 2026-05-24

### Added

- Spanish README (`README.es.md`).

### Changed

- All skill documentation translated to English (`SKILL.md`, `AGENTS.md`, templates and references); `CLAUDE.md` expanded.

## [1.0.0] - 2026-05-22

### Added

- Initial release: repo restructured as an installable plugin collection (`npx skills@latest add bezael/sdd-creator` + Claude Code plugin) with the `dominicode-sdd-creator` skill, which generates `spec.md` + `plan.md` + `tasks.md` (TDD) before writing any code.
