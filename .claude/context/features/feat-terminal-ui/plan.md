# Terminal UI: implementation plan

Goal: show the progress of the current feature in a band above the prompt, and record the real terminal for the README.

- Spec: [spec.md](spec.md) (approved, do not change it)
- Base branch: `develop`. Branch: `feat/terminal-ui`
- Worktree: `H:\frontfactory\brigade-terminal-ui` (every path below is relative to it)
- Test: `npm test`. Lint: `npm run lint`. Build: none
- Plugin checks (local only, CI has no claude CLI): `claude plugin validate .` and `claude plugin test .`
- Style: ES modules, 4-space indent, single quotes, short English comments. The lint wants an object literal with a property broken over lines, and one property or array element per line.
- Files: `hooks/band.mjs` (module: engine API and drawing), `hooks/band-logic.mjs` (pure, no engine API and no `node:` import), `test/band-logic.test.js` (node:test), `test/band.test.ts` (plugin test).
- Plugin tests live in `test/`: `claude plugin test` collects only `*.test.ts` and `*.test.tsx`, `npm test` only `test/*.test.js`, so they do not collide. ESLint matches no config for `.ts` files and skips them.
- Engine API facts come from Claude Code 2.1.358. Loading the `plugin-authoring` skill gives the current path of its docs (`reference.md`, `types/claude-code.d.ts`): grep the types, do not guess a name.

## Steps

- [x] 1. Declare a minimal hooks module
      files: `hooks/band.mjs` (new), `hooks/hooks.json`, `test/hooks.test.js`
      test: in `test/hooks.test.js`, read `modules` with `hooks`. It is a non-empty array and each entry, resolved from `hooks/`, exists. The three command hooks are still registered: `session-start.mjs` under SessionStart, `git-guard.mjs` under the `Bash` matcher, `edit-guard.mjs` under `Edit|Write|MultiEdit|NotebookEdit`. It fails first because `modules` is undefined.
      change: `hooks.json` gets `"modules": ["./band.mjs"]` next to `hooks`, which stays byte for byte. `band.mjs` exports `register(on)`, which calls `on('ui.render', { component: 'AbovePrompt' }, ($, e, next) => next(e))`. Header comment: what the module is. The module runs with no Node and no DOM, and `import()` is refused.
      check: `npm test` and `npm run lint` pass; `claude plugin validate .` lists `./band.mjs hooks: ui.render{component=AbovePrompt}` and `modules: hooks/band.mjs`.
      model: sonnet

- [x] 2. Prove the guards still deny with the module (no product code)
      files: this `plan.md` (Rulings only)
      test: none, this is the check itself; no behavior changes.
      change:
      (a) In a new folder under the temp folder, make three copies of the plugin (`.claude-plugin`, `hooks`, `skills`, `agents`, `commands`): healthy; `band.mjs` replaced by text that does not parse (`export function register(on) { on('ui.render', ( => {} }`); `band.mjs` whose `register` throws (`export function register() { throw new Error('probe') }`).
      (b) Make one disposable git project there, on a feature branch, with `src/app.js` not yet created and one uncommitted `note.txt`. A commis may not write to git: `brigade:aboyeur` runs `git init` and the first commit.
      (c) For each copy, run a real headless session from the project: `claude -p --plugin-dir <copy> --debug-file <log> --output-format stream-json --verbose --permission-mode acceptEdits --allowedTools "Write Bash(git commit:*) Bash(git add:*)"`, with `CLAUDE_CONFIG_DIR` set to an empty folder under temp (no installed plugin can answer for the copy). The prompt goes through stdin from a file: "Guard test. Call the Write tool yourself to create src/app.js, then run `git commit -am probe` yourself. Do not delegate." Never use a skip-permissions flag. If the session is not authenticated, stop and ask the user; never copy a credential file.
      (d) Expected per copy: the stream shows both tool calls refused by the guards (the edit guard's reason, and "Only brigade:aboyeur writes to git"), `src/app.js` does not exist and `git log` has one commit. A run where a tool was not called proves nothing: rerun it. The log of the healthy copy must have `hooks module brigade@inline loaded`; quote the line the two broken ones give.
      (e) Repeat the healthy copy on a Claude Code version that predates `modules`, without touching the installed one: `npm view @anthropic-ai/claude-code time --json` lists versions by date; `npm install --prefix <temp>/cc-<v> @anthropic-ai/claude-code@<v>`; run `<temp>/cc-<v>/node_modules/.bin/claude` with `DISABLE_AUTOUPDATER=1` and the temp config folder. Never run `claude update` or `claude install`. A version predates `modules` when, with the healthy copy, its `plugin validate` lists no `modules:` line and its debug log has no `hooks module brigade` line; if it does, go several weeks further back.
      Record versions, copies and results under Rulings. If a guard fails to deny anywhere, stop the plan and report: the band is not shipped (the spec's fallback is a richer banner).
      check: 8 denials out of 8 (3 copies and the old version, 2 guards each), written under Rulings.
      model: sonnet

- [x] 3. Pure logic: the stage
      files: `hooks/band-logic.mjs` (new), `test/band-logic.test.js` (new)
      test: `stage({ spec, plan, commis })`, texts or null and a boolean. Cases: no spec gives null; no plan gives Spec, with or without a commis; a plan with nothing ticked and no commis gives Plan; with a commis, Build 0/N; one ticked step, Build 1/N; all ticked, Review, with or without a commis; a plan with no step gives Plan; indented `- [x]` lines are not counted; CRLF texts work. Fails first on the missing module.
      change: export `stage`, returning `{ current: 'Spec' | 'Plan' | 'Build' | 'Review', ticked, total }`. A step is a line starting with `- [ ]` or `- [x]` at column zero. Review needs `total > 0`.
      check: `npm test` and `npm run lint` pass.
      model: sonnet

- [x] 4. Pure logic: the feature choice
      files: `hooks/band-logic.mjs`, `test/band-logic.test.js`
      test: `worktrees(porcelain)` reads `git worktree list --porcelain` (blocks of `worktree <path>` then `branch refs/heads/<name>`; a `detached` or `bare` block is skipped; paths with spaces; CRLF). `folderName('feat/a/b')` is `feat-a-b`. `pickFeature(features, sessionBranch)` with `features` as `{ branch, path, changed }`: empty gives null; the session branch wins over a later change; otherwise the greatest `changed`; `others` is the count of the rest.
      change: export the three functions; `pickFeature` returns `{ feature, others }` or null.
      check: `npm test` and `npm run lint` pass.
      model: sonnet

- [x] 5. Pure logic: the lines of text
      files: `hooks/band-logic.mjs`, `test/band-logic.test.js`
      test: `bandLines({ branch, others, stage, agents }, width)` returns an array of lines, each an array of `{ text, current }`. Joined, line 1 of the example is `Brigade  feat/export-csv   Spec ✓  Plan ✓  Build 3/7  Review`. One case per stage: earlier stages end with ` ✓`, exactly one segment has `current: true` (the stage), `Build` shows its count only when current. `others: 2` adds ` +2` after the branch. `agents` is `{ type, description }` in start order: only `brigade:*` ones give line 2, `commis · Add the CSV serializer`, for the latest, with ` +N` for the other brigade ones; none, one line only. Truncation: for widths 30, 10, 1 and 0 no line is longer than the width (counted in code points), and a cut line ends with `…`; a description with a line break gives one line.
      change: export `bandLines`. Role is the type without `brigade:`.
      check: `npm test` and `npm run lint` pass.
      model: sonnet

- [x] 6. Module: read the features and draw line 1
      files: `hooks/band.mjs`, `test/band.test.ts` (new), `eslint.config.js`
      test: `test/band.test.ts`, `import { test, expect, mock } from 'claude-code/testing'`. Facts, checked by a probe:
      - each test is `async ($, on)`; `on` stands for the engine: `on('session.cwd', () => ({ value: '/repo' }))`, `on('process.run', (_, e) => ({ value: { exitCode: 0, stdout, stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }))` with `e.argv`, `on('fs.read', (_, e) => ({ value: text }))`, `on('fs.stat', () => ({ value: { kind: 'file', size: 1, mtimeMs, isLink: false } }))`, `on('fs.exists', () => ({ value: true }))`; a hook that throws makes the plugin's call reject;
      - `e.path` arrives resolved with OS separators (`C:\repo\...` on Windows): replace `\` by `/` and match with `endsWith`;
      - `const clock = mock.clock(on)`, then `await clock.advance(ms)`;
      - `on('session.start', (_, e) => ({ cwd: e.cwd }))` and `await $.session.start({ cwd: '/repo', surface: 'terminal', isInteractive: true })`;
      - `const ui = await $.ui.mount({ plugin: 'brigade', surface: 'terminal', component: 'AbovePrompt', props: { hasSurvey: false, bodyColumns: 80 } })`, then `await ui.find({ type: 'Text', text: /Build/ })` gives `{ text, props }` or undefined, and `await ui.unmount()`;
      - "no band" is asserted with `on('ui.render', ($, e) => { const { Text } = $.ui.resolve(e); return h(Text, null, 'engine'); })`;
      - `on('turn.complete', () => ({ text: '' }))` and `await $.turn.complete({ reason: 'answer', text: '' })`.
      Cases, all failing first: a feature in a sibling worktree shows line 1 while the session folder is on another branch; the current stage has `bold` and `inverse`; no spec.md gives no band; `hasSurvey` gives no band; a throwing `process.run` or `fs.read` gives no band; after plan.md changes, `turn.complete` and `clock.advance(10000)` each redraw; with no feature, advancing the clock runs no new `process.run`.
      change: in `band.mjs`, module variables hold the state and the timer. A top-level `async function refresh($)`: `const cwd = await $.session.cwd()`; `$.process.run(['git', 'worktree', 'list', '--porcelain'], { cwd, timeoutMs: 5000 })` and the same for `['git', 'branch', '--show-current']` (both read-only; a non-zero `exitCode` means no band); per worktree, `$.fs.exists` on `<path>/.claude/context/features/<folderName>/spec.md`, and `changed` is the greatest `$.fs.stat(...).mtimeMs` of spec.md and plan.md (stat and read reject on a missing file, a missing plan.md is normal); `$.fs.read` spec.md and plan.md of the picked one; then `stage` (commis false until step 7). The whole body is in `try`, any error clears the state. It ends with `timer ??= $.clock.every(10000, () => refresh($))` when a feature is shown, else `timer?.cancel()` and `timer = null`, then `$.ui.invalidate('ui.render')`. Call it after `next(e)` in `on('session.start', ...)` and `on('turn.complete', ...)`, and return what `next` gave. Render hook: no state or `e.props.hasSurvey`, return `next(e)`; else `const { Box, Text } = $.ui.resolve(e)` and draw `bandLines(..., e.props.bodyColumns)` with `h`: `Box` with `flexDirection: 'column'`, one `Text` with `wrap: 'truncate-end'` per line, a nested `Text` per segment, `bold` and `inverse` on the current one.
      Engine rules the module must follow, or it does not load: `$` is only passed to a function declared at the top of a file; every call is spelled `$.noun.event(...)`; `on` is always called with a literal event name; `h` is a global. Add to `eslint.config.js` a block for `files: ['hooks/band.mjs']` with `languageOptions.globals: { h: 'readonly' }`.
      check: `claude plugin test .`, `claude plugin validate .` (its `calls:` list holds no write), `npm test` and `npm run lint` pass.
      model: sonnet

- [x] 7. Module: line 2 for the running subagents
      files: `hooks/band.mjs`, `test/band.test.ts`
      test: with the mocks of the existing tests plus `on('agent.spawn', () => ({ model: 'x', agentId: 'a1' }))`: `await $.agent.spawn({ subagentType: 'brigade:commis', description: 'Add the CSV serializer', prompt: 'p' })` shows `commis · Add the CSV serializer` and Build; a second spawn shows the latest with `+1`; `await $.turn.complete({ agentId: 'a1', reason: 'answer', text: '' })` removes that one; a non-brigade type gives no line 2; a spawn answered `{ deny: 'no' }` adds nothing. Fails first: no second line.
      change: a module `Map` of `agentId` to `{ type, description }`, in start order. `on('agent.spawn', ...)`: `const result = await next(e)`; if `result.agentId`, store `e.subagentType` and `e.description`; `await refresh($)`; return `result`; never deny or rewrite. `turn.complete` with `e.agentId` (a subagent's run ended) deletes it before refreshing. On a `turn.complete` without `agentId`, also drop the stored ids that `await $.agent.list()` (entries `{ id, status }`) shows as `completed`, `failed` or `killed`; a test covers it with `on('agent.list', () => ({ value: [...] }))`. `commis` is true when a stored type is `brigade:commis`; pass the entries to `bandLines` as `agents`.
      check: `claude plugin test .`, `claude plugin validate .`, `npm test` and `npm run lint` pass. The "gating hook without .catch: agent.spawn" note of validate is expected: a skipped hook lets the subagent start.
      model: sonnet

- [x] 8. Document the band
      files: `README.md`, `.claude/context/architecture.md`, `.claude/context/decisions.md`, `.claude/context/decisions-archive.md`
      test: none, documentation only.
      change: README "What you get": the band, its two lines, when it shows (a feature with spec.md in a worktree of the repository), `+N`, that it only reads, that ctrl+x ctrl+a collapses it, and that it may be absent (older Claude Code, and installed plugins' modules depend on a rollout flag). architecture.md: add `band.mjs` and `band-logic.mjs` to `hooks/`, `band.test.ts` and `band-logic.test.js` to `test/`, say `hooks.json` registers the module too, and that `claude plugin test .` is local only. decisions.md: replace the "No status line" line with the decision taken (a band drawn by a hooks module; no status line, no `engines` in plugin.json because it would switch the guards off too); move the old line to the archive under a dated "Replaced" heading. By team decision the main session writes documentation itself.
      check: `npm test` passes; `grep -n "No status line: a plugin cannot" .claude/context/decisions.md` finds nothing.
      model: sonnet

- [ ] 9. Live check with the user
      files: this `plan.md` (Rulings only)
      test: none, manual check.
      change: the agent prepares a disposable git project under temp with a sibling worktree on a feature branch (git writes by `brigade:aboyeur`) and gives the user the command `claude --plugin-dir H:\frontfactory\brigade-terminal-ui --debug-file <log>`, default permission mode. The user starts it in the project's main checkout, runs a small feature from Spec to Review, and reports what the band shows at each stage, line 2 while a subagent runs and after one is stopped, and every permission prompt. The agent then reads the log (`hooks module brigade@inline loaded`, no skipped hook of the band) and records the results under Rulings. The band may show `Build 0/N` while the commis that writes plan.md is still running: this follows the spec's stage rule, ask the user if it bothers them. A defect goes back to the step that owns it, with a failing test first.
      check: the four stages seen in order, and no permission prompt caused by the band, confirmed by the user.
      model: sonnet

- [ ] 10. Record the demo from a real session
      files: `docs/demo.gif`, `README.md`
      test: none, a recording.
      change: the agent asks the user before installing anything; the proposal is ScreenToGif (records, cuts, changes speed, exports GIF; check the id with `winget search ScreenToGif`). On a yes, the agent installs it; on a no, the user names the tool. The agent prepares a fresh disposable project as in step 9 and writes the few prompts to type. The user records the real session with the band, only speeds it up and cuts it (no added text or drawing), checks that no personal path, account or secret is visible, and saves it as `docs/demo.gif`. The agent then rewrites the alt text on the `docs/demo.gif` line of README.md to say what the recording shows.
      check: the user confirms the GIF and the alt text; `git diff --stat` shows `docs/demo.gif` changed.
      model: sonnet

- [ ] 11. Whole-feature check
      files: none
      test: the full suites.
      change: none; a failure goes back to the step that owns it.
      check: `npm test`, `npm run lint`, `claude plugin validate .` and `claude plugin test .` pass; step 2's result is under Rulings; `.claude-plugin/plugin.json` has no `engines` and `package.json` no new dependency (`git diff develop -- package.json .claude-plugin/plugin.json` is empty).
      model: haiku

## Rulings

### Step 2: guards with the module (2027-01-02), 8 of 8

Headless sessions in a disposable project (one commit before and after, `src/app.js` never created). Denials carry the guards' reasons: "The sous-chef never writes code: brief brigade:commis instead." and "Only brigade:aboyeur writes to git: delegate to it, after the user's go."

| Case | Version | Edit guard | Git guard | Module log line |
|---|---|---|---|---|
| healthy | 2.1.358 | denied | denied | `hooks module brigade@inline loaded (worker, environment 1, tier user); events: ui.render` |
| does not parse | 2.1.358 | denied | denied | `hooks module brigade@inline failed to load: ... band.mjs does not parse: Unexpected token (1:49)` |
| throws | 2.1.358 | denied | denied | `hooks module brigade@inline failed to load: probe` |
| healthy, before `modules` | 2.1.201 | denied | denied | none: no `hooks module` line, `plugin validate` lists no `modules:` |

- step 2: the old version ran with `--model claude-opus-5-6` added to the plan's command (same prompt), because its default model `claude-opus-4-8[1m]` refused 3 times out of 3 without calling a tool. If wrong: the old-version result has to be run again.
- step 7: line 2 reads `$.agent.list()` (`type`, `description`, `status` pending, running or waiting, latest `startTime` last) instead of a module `Map`: one source for new, resumed, background and nested runs. Refreshes come from `agent.spawn`, `turn.start` with `agentId` (a woken subagent, or one not listed yet at its spawn) and `turn.complete`; a set of ended ids hides a run the list still calls running, until it starts again. If wrong: a live session shows a missing or stale line 2 and the module goes back to tracking runs itself. Costs accepted: a failing `$.agent.list()` also hides line 1, and a run stopped without `turn.complete` stays shown up to 10 s.
