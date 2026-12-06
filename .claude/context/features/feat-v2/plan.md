# Plan: Brigade 2.0 as a Claude Code plugin

Date: 2026-11-29
Last commit: 1781b64
Base branch: develop
Worktree: H:/frontfactory/brigade-v2
Spec: spec.md

## Steps

- [x] 1. Verify plugin capabilities (statusLine from a plugin, `agent_type` in the PreToolUse payload for Edit/Write, agent and skill namespacing, local `./` marketplace source, SessionStart matcher `startup|clear|compact`) and record the answers in Notes. Files: this file. Check: each question has an answer with its source.
- [x] 2. Plugin skeleton: add `.claude-plugin/plugin.json` and `marketplace.json`. Remove `bin/`, `src/`, `templates/` and the CLI tests (cli, install, prompt, ui, uninstall, pack, detect, dogfood). Remove `@clack/prompts` in a separate `build(deps)` commit. Check: `npm test` passes on the remaining tests.
- [x] 3. Hooks: move git-guard, run-node and session-start to `hooks/` with `hooks.json` and `${CLAUDE_PLUGIN_ROOT}`. Add `edit-guard.mjs`. Allow `git worktree add/remove` for aboyeur. Write the tests first and see them fail. Check: `npm test`.
- [x] 4. Agents: commis (TDD, `verified:` line), chef-de-partie (new reviewer), aboyeur (git, worktrees), renamed from the 1.x implementer and git-operator. Check: agent text tests in `npm test`.
- [x] 5. Bootstrap: the `using-brigade` skill, adapted from `rules/brigade.md`, injected by `session-start.mjs` with the options and the context. Test the injected text first. Check: `npm test`.
- [x] 6a. Workflow skills: brainstorming, writing-plans, executing-plans. Files: skills/<name>/SKILL.md, test/skills.test.js. Check: npm test.
- [x] 6b. Workflow skills: test-driven-development, verification-before-completion, using-worktrees, finishing-branch. Files: skills/<name>/SKILL.md. Check: npm test.
- [x] 7. Kept skills: debug and audit, adapted to the new paths and the chef-de-partie. Check: `npm test`.
- [x] 8a. Drop the status line, rename the commands to /brigade:init, /brigade:settings and /brigade:migrate in the hook, personal effort rule in using-brigade. Check: npm test.
- [x] 8b. Commands: commands/init.md, settings.md, migrate.md and test/commands.test.js. Check: npm test, then a manual run in a scratch project.
- [x] 9. Dogfood: remove the 1.x kit from this repo's `.claude/`, enable the local plugin, adapt `test/rules.test.js` and `test/settings.test.js`. Check: `npm test` and a session in this repo shows the injected context.
- [x] 10a. Release: no npm publish, plugin.json version synced by the version script, CI release job, manifest author and description. Check: npm test.
- [x] 10b. Docs: README, architecture.md, decisions.md (archive obsolete decisions), close the open audits. Check: npm test and the end-to-end check below.
- [x] 11a. Shared option detection: hooks/options.mjs. Check: npm test.
- [x] 11b. session-start and git-guard use projectOptions: active everywhere, detected options injected, protected branches detected. Check: npm test.
- [x] 11c. Briefs carry the options: using-brigade, commis, aboyeur. Check: npm test.
- [x] 11d. /brigade:init optional (freezes options, enables for the team), /brigade:migrate asks the scope. Check: npm test.
- [x] 11e. Docs and decisions: installed once, active everywhere. Check: npm test.

End-to-end check: in a scratch project, add the local marketplace, install the plugin, run `/brigade:init`, restart. Then confirm five things: the context is injected at start and after `/compact`; a main-session Edit is denied and a commis Edit passes; a main-session `git commit` is denied; a mini feature goes through spec, plan, worktree, reviewed TDD steps, the commit go and finishing; `/brigade:migrate` works on a copy of a 1.13 project.

## Notes

- Step 1 findings (code.claude.com docs, read 2026-11-29):
  - statusLine: a plugin cannot set it (no settings in plugin.json). `/brigade-init` writes it into the project `.claude/settings.json`.
  - Permissions: a plugin cannot set them. `/brigade-init` writes allow/ask/deny into the project `.claude/settings.json`. Plugin hooks enforce the guards with `permissionDecision`.
  - Subagent detection: the hook input has `agent_id` (set only inside a subagent) and `agent_type` (also set when a session runs with `--agent`). The guards must use `agent_id` to tell the main session from a subagent. `git-guard.mjs` currently uses `agent_type`: fix this in step 3. Per-tool presence (Edit, Write, NotebookEdit) is not documented: cover it with a manual test.
  - Naming: components are namespaced `brigade:<name>` (agents `brigade:commis`, skills `/brigade:<dir>`, commands `/brigade:<file>`). Plugin agents support `model` and `effort`, but not `hooks`, `mcpServers` or `permissionMode`. The `subagent_type` with the scoped name still needs a manual test.
  - Marketplace: `.claude-plugin/marketplace.json` `{"name": "brigade", "owner": {...}, "plugins": [{"name": "brigade", "source": "./"}]}`. In the project settings, use `extraKnownMarketplaces: {"<name>": {"source": {"source": "directory", "path": "./"}}}` and `enabledPlugins: {"brigade@<name>": true}`. Entries apply only in a trusted folder. The relative `./` path still needs a manual test, with an absolute path as the fallback. Validate with `claude plugin validate`.
  - Always-loaded rules: a plugin cannot ship CLAUDE.md or rules (a CLAUDE.md at the plugin root is not loaded). The SessionStart hook injects the bootstrap through plain stdout or `hookSpecificOutput.additionalContext`, with the matchers `startup|resume|clear|compact` (`fork` also exists).
  - Hook env: `CLAUDE_PLUGIN_ROOT`, `CLAUDE_PLUGIN_DATA` (persistent across updates) and `CLAUDE_PROJECT_DIR`. They are not available in Bash tool commands.
- 2.0 project config: flat .claude/brigade.json with defaultBranch, baseBranch, packageManager, testCommand, buildCommand, lintCommand, commitFormat (full text), codeLanguage, docsLanguage. Subagents read it themselves: they do not get the SessionStart context.
- End-to-end check (2026-11-29, headless `claude -p --plugin-dir`, scratch projects under the temp folder):
  - the bootstrap and options are injected, and the agents are named `brigade:commis`, `brigade:chef-de-partie` and `brigade:aboyeur`;
  - the main-session Write and `git commit` are denied;
  - a `brigade:commis` Write passes, which proves `agent_id` is present and that `subagent_type` takes the scoped name;
  - `brigade:aboyeur` commits on a feature branch with no trailer;
  - `/brigade:init` detects the options and stops at its confirmation;
  - `/brigade:migrate` inventories the 1.x files by sha256 and stops at its plan.
  - Two bugs were found and fixed: the edit guard allowed project files under the temp folder, and the migrate commit was proposed before the restart.
  - Not covered headless: re-injection after `/compact`, the full feature flow, and an applied migration. These are left for a manual session.
- End-to-end check after step 11 (2026-12-06, headless `claude -p --plugin-dir`, scratch git repo with main and develop, npm, no `.claude/brigade.json` and no `/brigade:init`):
  - the detected options are injected: defaultBranch main, baseBranch develop, packageManager npm, testCommand `npm test`, and commitFormat falls back to the recent commits;
  - the main-session Write and `git commit` are denied by the plugin guards;
  - a `brigade:commis` Write passes.

## Rulings
