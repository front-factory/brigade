# Feature: Brigade 2.0 as a Claude Code plugin (branch feat/v2)

Date: 2026-11-29
Last commit: 1781b64
Base branch: develop
Worktree: H:/frontfactory/brigade-v2

## Goal

Rebuild Brigade from scratch as a Claude Code plugin. Keep what makes Brigade distinct: roles on tiered models, the git guard, audits, decisions.md, and human control over git.

## Design

Chosen approach:
- Distribution: a plugin, with this repo as its own marketplace. A project enables it through `enabledPlugins` and `extraKnownMarketplaces` in a committed `.claude/settings.json`. The npm CLI and its copy machinery (manifest hashes, `.proposed`, uninstall, dogfood rendering, stacks, placeholders) are removed.
- Autonomy: after the go on the plan, steps run one after another, each reviewed by the `chef-de-partie` subagent. Execution stops only on a blocking ambiguity, an irreversible or security-sensitive action, or before a commit or push, which always need the user's go.
- Main session never writes code. `defaultMode: plan` is dropped. A PreToolUse hook on Edit, Write and NotebookEdit blocks the main session (no `agent_type` in the payload, the same mechanism as `git-guard.mjs`). Plan files under `~/.claude/plans/` stay allowed.
- TDD is mandatory everywhere. Without tests, the first step of a feature sets them up.
- Feature tracking in 2.0: `.claude/context/features/<branch>/spec.md` and `plan.md` (ticked steps), committed with the branch and removed at the end.
- Worktrees always: `aboyeur` creates each feature branch in a worktree, with a clean install and test baseline, and removes it when the branch is finished.
- Scope: generic (no stacks), Claude Code only. `/brigade-init` detects or sets the package manager and the test and build commands.
- Migration from 1.x: a `/brigade-migrate` command. The npm package gets deprecated by the user after the release.

Target layout at the repo root:
- `.claude-plugin/plugin.json`, `.claude-plugin/marketplace.json`
- `agents/`: commis (sonnet, writes the code), chef-de-partie (sonnet, reviews each step: spec compliance, then quality), aboyeur (haiku, git and worktrees). The main session is the sous-chef: it plans, briefs and verifies, and never writes code. The user is the chef de cuisine.
- `skills/`: using-brigade (bootstrap), brainstorming, writing-plans, executing-plans, test-driven-development, verification-before-completion, using-worktrees, finishing-branch, debug, audit
- `commands/`: brigade-init, brigade-settings, brigade-migrate
- `hooks/`: hooks.json, run-node.sh, git-guard.mjs, session-start.mjs, edit-guard.mjs

Project files written by `/brigade-init`: `.claude/brigade.json` (options only), `.claude/settings.json` (plugin enabled, marketplace, permissions), `.claude/context/decisions.md`.

Out of scope: harnesses other than Claude Code, stacks, editing the kit inside each project.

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
- [ ] 8b. Commands: commands/init.md, settings.md, migrate.md and test/commands.test.js. Check: npm test, then a manual run in a scratch project.
- [ ] 9. Dogfood: remove the 1.x kit from this repo's `.claude/`, enable the local plugin, adapt `test/rules.test.js` and `test/settings.test.js`. Check: `npm test` and a session in this repo shows the injected context.
- [ ] 10. Release and docs: `release.config.js` (no npm publish, plugin.json version sync), `package.json` (`private`, no `bin`), README, `architecture.md`, `decisions.md` (archive the obsolete decisions, add the new ones), close or archive the open audits. The last commit carries `BREAKING CHANGE`. Check: `npm test` and the end-to-end check below.

End-to-end check: in a scratch project, add the local marketplace, install the plugin, run `/brigade-init`, restart. Then confirm five things: the context is injected at start and after `/compact`; a main-session Edit is denied and a commis Edit passes; a main-session `git commit` is denied; a mini feature goes through spec, plan, worktree, reviewed TDD steps, the commit go and finishing; `/brigade-migrate` works on a copy of a 1.13 project.

## Decisions and open questions

- This feature runs under the 1.x kit, so its state lives in this single file. The 2.0 spec/plan layout applies once the plugin is in place.
- Role names follow the kitchen brigade hierarchy: commis (implementer), chef-de-partie (reviewer), aboyeur (git). The main session is the sous-chef and the user is the chef de cuisine. Each role checks the one below it.
- The go on a plan covers the commit of each reviewed step on the feature branch, never a push.
- Execution: a fresh commis for each step (SendMessage only for fixes within the step). Each step has a model (haiku for mechanical steps, sonnet otherwise). Escalate to opus after 2 failed review rounds. A final whole-branch review on opus. Decisions taken during execution go under ## Rulings in plan.md, each with its cost if wrong. Not adopted: two separate reviewers and parallel commis.
- The status line is dropped: a plugin cannot provide one, and a project setting cannot find the plugin path. The session start banner shows the version.
- Commands are /brigade:init, /brigade:settings and /brigade:migrate (the plugin prefix makes a brigade- prefix redundant).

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
