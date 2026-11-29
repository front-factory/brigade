# Spec: Brigade 2.0 as a Claude Code plugin (branch feat/v2)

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

## Decisions

- This feature runs under the 1.x kit, so its state lives in this single file. The 2.0 spec/plan layout applies once the plugin is in place.
- Role names follow the kitchen brigade hierarchy: commis (implementer), chef-de-partie (reviewer), aboyeur (git). The main session is the sous-chef and the user is the chef de cuisine. Each role checks the one below it.
- The go on a plan covers the commit of each reviewed step on the feature branch, never a push.
- Execution: a fresh commis for each step (SendMessage only for fixes within the step). Each step has a model (haiku for mechanical steps, sonnet otherwise). Escalate to opus after 2 failed review rounds. A final whole-branch review on opus. Decisions taken during execution go under ## Rulings in plan.md, each with its cost if wrong. Not adopted: two separate reviewers and parallel commis.
- The status line is dropped: a plugin cannot provide one, and a project setting cannot find the plugin path. The session start banner shows the version.
- Commands are /brigade:init, /brigade:settings and /brigade:migrate (the plugin prefix makes a brigade- prefix redundant).
