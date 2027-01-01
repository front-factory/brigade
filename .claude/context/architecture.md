# Architecture

<!-- Optional. Not loaded by default: read on demand. Keep it short. -->

## Overview

Brigade is a Claude Code plugin. This repo is the plugin and its own marketplace.

Layout:
- `.claude-plugin/`: `plugin.json` (name, version), `marketplace.json` (this repo as a marketplace) and `icon.png`.
- `agents/`: the three subagents: `commis` (code, test first), `chef-de-partie` (read-only review), `aboyeur` (git and worktrees).
- `skills/`: the workflow skills, the disciplines and the kept ones (`audit`, `debug`), one folder each with a `SKILL.md`.
- `commands/`: `/brigade:init`, `/brigade:settings` and `/brigade:migrate`, as prompts.
- `hooks/`:
  - `hooks.json`: registers the three hooks.
  - `run-node.sh`: launcher that finds `node` and fails open when it is missing.
  - `options.mjs`: shared option detection, used by `session-start.mjs` and `git-guard.mjs`.
  - `payload.mjs`: reads the hook payload and writes the decision, shared by both guards.
  - `session-start.mjs`: injects the bootstrap and the project context.
  - `git-guard.mjs`: PreToolUse on Bash, allows, asks or denies git commands.
  - `edit-guard.mjs`: PreToolUse on Edit, Write, MultiEdit and NotebookEdit, keeps the main session out of the code.
- `test/`: `node:test` suites:
  - `agents.test.js`: agent frontmatter and key phrases.
  - `commands.test.js`: command frontmatter and cross-references.
  - `edit-guard.test.js`: the edit guard.
  - `guard.test.js`: the git guard.
  - `hooks.test.js`: `hooks.json`.
  - `options.test.js`: the option detection.
  - `plugin.test.js`: plugin and marketplace manifests.
  - `run-node.test.js`: the launcher.
  - `session-start.test.js`: the session start hook.
  - `settings.test.js`: the dogfood `.claude/settings.json`.
  - `skills.test.js`: skill frontmatter, key phrases and cross-references.
- `.claude/`: this repo's own project config (`brigade.json`, `settings.json`) and context (decisions, architecture, features, audits).

Session start flow:
1. Claude Code starts, resumes, clears or compacts the session and runs `session-start.mjs` through `run-node.sh`.
2. The hook reads `skills/using-brigade/SKILL.md` as the bootstrap.
3. It adds the project options (`.claude/brigade.json` over detection), the current branch, the feature folder of the branch (goal, next step), the open audits and `decisions.md`.
4. It returns them as `additionalContext`, and the banner with the plugin version as `systemMessage`.
5. Each part is dropped alone on error: the hook never fails the session.

Guard decision: each guard reads the tool call from stdin. A call with an `agent_id` comes from a subagent; without it, from the main session. The git guard lets only `brigade:aboyeur` write to git and asks or denies the risky commands. It judges a write on the branch of the folder the command targets (`git -C`, `cd`), and asks when it cannot read that folder. The edit guard denies the main session any path inside the project but `README.md`, Markdown under `docs/` and `.claude/context/`, `.claude/settings.json` and `.claude/settings.local.json`, then allows `~/.claude/` and the temp folder outside it.

## Conventions

- ES modules, 4-space indent, single quotes, short English comments.
- Skills, agents and commands are prompts: tests check their frontmatter, key phrases and cross-references.
- A subagent does not get the session context: briefs carry the options and what it needs; `.claude/brigade.json` is the fallback.
