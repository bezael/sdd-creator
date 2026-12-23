// Verified done — the part shared by the Pi extension (dominicode-verified-done.ts) and the
// Claude Code hook (hooks/verified-done.mjs). Plain JavaScript, no dependencies, so the hook runs
// on any Node that Claude Code runs on and Pi loads it as is.
//
// The lane written by dominicode-harness-init names the commands that prove a change (the short
// loop). When the agent stops after changing files, onStop() runs them; a red result goes back to
// the agent, up to maxAttempts times per prompt.
//
// CBRM by Bezael Pérez · Dominicode

import { execFile, spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

/** @typedef {{ command: string, knownRed: boolean }} LoopCommand */
/** @typedef {{ code: number | null, output: string, timedOut: boolean }} CommandRun */
/** @typedef {LoopCommand & CommandRun & { unscored?: string | null }} CommandResult */
/** @typedef {{ command: string, reason: string }} Unscored */
/**
 * @typedef {{ kind: "green", passed: number, total: number }
 *   | { kind: "red", failing: string[], unscored: Unscored[] }
 *   | { kind: "unscored", unscored: Unscored[] }
 *   | { kind: "gave-up", failing: string[], tries: number, unscored?: Unscored[] }} Verdict
 */
/**
 * What one prompt has done so far. Kept in memory by Pi, in a file per session by Claude Code.
 * @typedef {{ attempts: number, gaveUp: boolean, edited: boolean, recheck: boolean, baseline: string | null, red?: string[] }} StopState
 * `red`: lane commands that were red earlier in this prompt.
 */

export const MAX_ATTEMPTS = 3;
const TIMEOUT_MS = 10 * 60_000;
const OUTPUT_TAIL = 4_000;

/**
 * The commands of the first fenced block under the `Short loop` heading, without blank lines,
 * comment lines or trailing `# comments`. A trailing comment saying "known red" marks the command.
 * @param {string} markdown
 * @returns {LoopCommand[]}
 */
export function parseShortLoop(markdown) {
	const lines = markdown.split(/\r?\n/);
	const heading = lines.findIndex((l) => /^#{1,6}\s+short loop\b/i.test(l));
	if (heading === -1) return [];

	let i = heading + 1;
	while (i < lines.length && !lines[i].startsWith("```")) {
		if (/^#{1,6}\s/.test(lines[i])) return []; // next section before any code block
		i++;
	}

	/** @type {LoopCommand[]} */
	const commands = [];
	for (i++; i < lines.length && !lines[i].startsWith("```"); i++) {
		const line = lines[i].trim();
		if (!line || line.startsWith("#")) continue;
		const comment = line.match(/\s+#\s.*$/);
		commands.push({
			command: comment ? line.slice(0, comment.index).trim() : line,
			knownRed: comment ? /known red/i.test(comment[0]) : false,
		});
	}
	return commands;
}

// ─── UNSCORED: a command that could not produce a verdict ─────────────────────

const NOT_FOUND = new Set([127, 9009]); // POSIX sh · cmd.exe in batch context
/** cmd.exe internal commands: `where` can't find them, yet they exist. Same list as ai-workflow-kit. */
const CMD_BUILTINS = new Set([
	"assoc", "break", "call", "cd", "chdir", "cls", "color", "copy", "date", "del",
	"dir", "echo", "endlocal", "erase", "exit", "for", "ftype", "goto", "if", "md",
	"mkdir", "mklink", "move", "path", "pause", "popd", "prompt", "pushd", "rd",
	"rem", "ren", "rename", "rmdir", "set", "setlocal", "shift", "start", "time",
	"title", "type", "ver", "verify", "vol",
]);

/** @param {string} command */
const firstWord = (command) => {
	// `(cd pkg && npm test)` and `@echo off` start with cmd syntax, not the command.
	const m = command.trim().replace(/^[(@\s]+/, "").match(/^"([^"]*)"|^'([^']*)'|^(\S+)/);
	return m ? (m[1] ?? m[2] ?? m[3]) : "";
};

/** @param {string} word @param {string} [cwd] */
function resolvesOnWindows(word, cwd = process.cwd()) {
	const exts = ["", ...(process.env.PATHEXT ?? ".COM;.EXE;.BAT;.CMD").split(";").filter(Boolean)];
	if (exts.some((ext) => fs.existsSync(path.resolve(cwd, word + ext)))) return true;
	if (/[\\/]/.test(word)) return false;
	return spawnSync("where", [word], { stdio: "ignore", cwd }).status === 0;
}

/**
 * Why a run produced no verdict, or null when it did. Same rule as ai-workflow-kit `verify`:
 * could not start, timed out, 126, 127/9009 — and, because cmd.exe exits 1 for a missing command
 * and words the error in the OS language, exit 1 on win32 when the first word (after a leading
 * `(` or `@`) is not a built-in, holds no `%`/`!` variable, and resolves neither as a file
 * (PATHEXT tried) nor through `where`. Keep in step with ai-workflow-kit `classifyRun`.
 * @param {CommandRun} run
 * @param {string} command
 * @param {{ platform?: string, cwd?: string, resolves?: (word: string, cwd?: string) => boolean }} [options]
 * @returns {string | null}
 */
export function unscoredReason(run, command, { platform = process.platform, cwd, resolves = resolvesOnWindows } = {}) {
	if (run.timedOut) return "timed out";
	if (run.code === null) return "could not start";
	if (run.code === 126) return "not executable";
	if (NOT_FOUND.has(run.code)) return "command not found";
	if (run.code === 1 && platform === "win32") {
		const word = firstWord(command);
		// `%BIN%\vitest`, `!TOOL!`: expanded by cmd at run time — can't tell, so not "not found".
		const expanded = /[%!]/.test(word);
		if (word && !expanded && !CMD_BUILTINS.has(word.toLowerCase()) && !resolves(word, cwd)) return "command not found";
	}
	return null;
}

/** @param {CommandResult} r */
const isRed = (r) => !r.knownRed && !r.unscored && r.code !== 0;
/** @param {CommandResult} r */
const isUnscored = (r) => !r.knownRed && Boolean(r.unscored);

/**
 * What the agent reads when the short loop is red.
 * @param {CommandResult[]} results
 * @param {number} attempt
 * @param {number} maxAttempts
 */
export function failureMessage(results, attempt, maxAttempts) {
	const failures = results.filter(isRed).map((r) => {
		const output = r.output.length > OUTPUT_TAIL ? `…${r.output.slice(-OUTPUT_TAIL)}` : r.output;
		return `\`${r.command}\` ${r.code === null ? "could not run" : `exited ${r.code}`}:\n\n\`\`\`\n${output.trim()}\n\`\`\``;
	});
	const unscored = results.filter(isUnscored);
	const couldNotRun = unscored.length
		? [
				`These could not run, so they are not a verdict on your change: ${unscored.map((r) => `\`${r.command}\` (${r.unscored})`).join(", ")}. Do not edit the lane or tests to work around them; say so in your answer.`,
			]
		: [];
	return [
		`The lane's short loop is red, so the task is not done (verified-done, attempt ${attempt} of ${maxAttempts}).`,
		...failures,
		...couldNotRun,
		"Fix the cause in the code and stop again; the short loop will run again. Do not edit tests or the lane to make it pass.",
	].join("\n\n");
}

/** @param {Verdict} verdict */
export function statusText(verdict) {
	switch (verdict.kind) {
		case "green":
			return `✓ short loop ${verdict.passed}/${verdict.total}`;
		case "red":
			return `✗ short loop: ${verdict.failing.join(", ")}`;
		case "unscored":
			return `? short loop unscored: ${verdict.unscored.map((u) => `${u.command} (${u.reason})`).join(", ")}`;
		case "gave-up":
			return `✗ short loop still red after ${verdict.tries} tries: ${verdict.failing.join(", ")}` +
				(verdict.unscored?.length ? `; unscored: ${verdict.unscored.map((u) => `${u.command} (${u.reason})`).join(", ")}` : "");
	}
}

/**
 * @param {string} command
 * @param {string} cwd
 * @returns {Promise<CommandRun>}
 */
export function runInShell(command, cwd) {
	return new Promise((resolve) => {
		const child = spawn(command, { cwd, shell: true });
		let output = "";
		let timedOut = false;
		const timer = setTimeout(() => {
			timedOut = true;
			child.kill();
		}, TIMEOUT_MS);
		child.stdout.on("data", (d) => (output += d));
		child.stderr.on("data", (d) => (output += d));
		child.on("error", (err) => {
			clearTimeout(timer);
			resolve({ code: null, output: err.message, timedOut });
		});
		child.on("close", (code) => {
			clearTimeout(timer);
			resolve({ code, output, timedOut });
		});
	});
}

/**
 * The changed files with their size and mtime, or null outside a git repo. The status alone is not
 * enough: a file that is already modified or untracked keeps the same status line when bash
 * changes it again.
 * @param {string} cwd
 * @returns {Promise<string | null>}
 */
export function gitSnapshot(cwd) {
	return new Promise((resolve) =>
		execFile("git", ["status", "--porcelain", "-z", "--untracked-files=all"], { cwd }, (err, stdout) => {
			if (err) return resolve(null);
			const lines = stdout.split("\0").filter(Boolean).map((entry) => {
				const file = entry.length > 3 && entry[2] === " " ? entry.slice(3) : entry; // a rename's source has no status
				try {
					const s = fs.statSync(path.join(cwd, file));
					return `${entry} ${s.size} ${s.mtimeMs}`;
				} catch {
					return `${entry} gone`;
				}
			});
			resolve(lines.join("\n"));
		}),
	);
}

/** The `.ak/config.md` keys that make a short loop; Build and E2E are long-loop work. */
const AK_SHORT_LOOP_KEYS = ["Test", "Lint", "Typecheck"];

/**
 * The short-loop commands of ai-workflow-kit's `.ak/config.md`: the `- Key: value` bullets under
 * `## Commands`, backticks stripped, values starting with "unknown" skipped. Same rules as the
 * kit's own parseConfigCommands.
 * @param {string} markdown
 * @returns {LoopCommand[]}
 */
export function parseAkCommands(markdown) {
	/** @type {Map<string, string>} */
	const found = new Map();
	let inCommands = false;
	for (const line of markdown.split(/\r?\n/)) {
		const heading = line.match(/^##\s+(.+?)\s*$/);
		if (heading) {
			inCommands = /^commands$/i.test(heading[1]);
			continue;
		}
		if (!inCommands) continue;
		const m = line.match(/^\s*-\s*([A-Za-z0-9 ]+?):\s*(.+?)\s*$/);
		const key = m && AK_SHORT_LOOP_KEYS.find((k) => k.toLowerCase() === m[1].trim().toLowerCase());
		if (!key) continue;
		const value = m[2].trim().replace(/^`(.+)`$/, "$1");
		if (!/^unknown\b/i.test(value)) found.set(key, value);
	}
	return AK_SHORT_LOOP_KEYS.filter((k) => found.has(k)).map((k) => ({ command: /** @type {string} */ (found.get(k)), knownRed: false }));
}

/** @param {string} file */
const readText = (file) => {
	try {
		return fs.readFileSync(file, "utf8");
	} catch {
		return "";
	}
};

/**
 * The short loop of the repo: the CBRM lane in AGENTS.md, or, when there is none, the
 * Test / Lint / Typecheck commands ai-workflow-kit's /ak-setup recorded in .ak/config.md.
 * @param {string} cwd
 * @returns {LoopCommand[]}
 */
export function readLane(cwd) {
	const lane = parseShortLoop(readText(path.join(cwd, "AGENTS.md")));
	return lane.length ? lane : parseAkCommands(readText(path.join(cwd, ".ak", "config.md")));
}

/**
 * @param {LoopCommand[]} commands
 * @param {string} cwd
 * @param {(command: string, cwd: string) => Promise<CommandRun>} run
 * @param {{ platform?: string, resolves?: (word: string, cwd?: string) => boolean }} [classify]
 * @returns {Promise<CommandResult[]>}
 */
export async function runLoop(commands, cwd, run = runInShell, classify = {}) {
	const results = [];
	for (const c of commands) {
		const r = await run(c.command, cwd);
		results.push({ ...c, ...r, unscored: unscoredReason(r, c.command, { cwd, ...classify }) });
	}
	return results;
}

/** @param {CommandResult[]} results @returns {Verdict} */
export function verdictOf(results) {
	const failing = results.filter(isRed).map((r) => r.command);
	const unscored = results.filter(isUnscored).map((r) => ({ command: r.command, reason: /** @type {string} */ (r.unscored) }));
	if (failing.length) return { kind: "red", failing, unscored };
	if (unscored.length) return { kind: "unscored", unscored };
	return { kind: "green", passed: results.filter((r) => r.code === 0).length, total: results.length };
}

/** @returns {StopState} */
export const freshState = () => ({ attempts: 0, gaveUp: false, edited: false, recheck: false, baseline: null, red: [] });

/**
 * A new user prompt: the attempt counter starts over and the git snapshot becomes the baseline.
 * @param {string} cwd
 * @param {(cwd: string) => Promise<string | null>} snapshot
 * @returns {Promise<StopState>}
 */
export async function startPrompt(cwd, snapshot = gitSnapshot) {
	return { ...freshState(), baseline: await snapshot(cwd) };
}

/**
 * The agent wants to stop. Mutates `state` and says what to do:
 * - `skip`: nothing to check (no lane, no change, already gave up)
 * - `green`: the short loop passed, let it stop
 * - `red`: send `message` back to the agent and keep it working
 * - `unscored`: no red, but a command could not run: let it stop, count no attempt, tell the user
 * - `gave-up`: still red after maxAttempts, let it stop and tell the user
 * @param {StopState} state
 * @param {string} cwd
 * @param {{ maxAttempts?: number, run?: (command: string, cwd: string) => Promise<CommandRun>, snapshot?: (cwd: string) => Promise<string | null>, platform?: string, resolves?: (word: string, cwd?: string) => boolean }} [options]
 * @returns {Promise<{ action: "skip" } | { action: "green" | "gave-up" | "unscored", verdict: Verdict } | { action: "red", verdict: Verdict, message: string }>}
 */
export async function onStop(state, cwd, { maxAttempts = MAX_ATTEMPTS, run = runInShell, snapshot = gitSnapshot, platform, resolves } = {}) {
	if (state.gaveUp) return { action: "skip" };
	const commands = readLane(cwd);
	if (!commands.length) return { action: "skip" };

	const changed = state.edited || state.recheck || (state.baseline !== null && (await snapshot(cwd)) !== state.baseline);
	if (!changed) return { action: "skip" };
	state.edited = false;

	const classify = { ...(platform ? { platform } : {}), ...(resolves ? { resolves } : {}) };
	const results = await runLoop(commands, cwd, run, classify);
	// Red earlier in this prompt and now unable to run: breaking the command is not a way out.
	const wasRed = new Set(state.red ?? []);
	for (const r of results) {
		if (r.unscored && wasRed.has(r.command)) {
			r.output = `(${r.command} was red earlier in this prompt and now could not run: ${r.unscored}.)\n${r.output}`;
			r.unscored = null;
		}
	}
	const verdict = verdictOf(results);
	if (verdict.kind === "green") {
		state.recheck = false;
		return { action: "green", verdict };
	}
	if (verdict.kind === "unscored") {
		state.recheck = false;
		return { action: "unscored", verdict };
	}

	state.attempts++;
	if (state.attempts > maxAttempts) {
		state.gaveUp = true;
		state.recheck = false;
		return { action: "gave-up", verdict: { kind: "gave-up", failing: verdict.failing, tries: maxAttempts, unscored: verdict.kind === "red" ? verdict.unscored : [] } };
	}

	state.recheck = true;
	if (verdict.kind === "red") state.red = [...new Set([...(state.red ?? []), ...verdict.failing])];
	return { action: "red", verdict, message: failureMessage(results, state.attempts, maxAttempts) };
}
