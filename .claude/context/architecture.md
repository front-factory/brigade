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
  - `hooks.json`: registers the three hooks and the module of the band, which also draws the welcome card, the spinner word and the agent mark.
  - `run-node.sh`: launcher that finds `node` and fails open when it is missing.
  - `options.mjs`: shared option detection, used by `session-start.mjs` and `git-guard.mjs`.
  - `payload.mjs`: reads the hook payload and writes the decision, shared by both guards.
  - `session-start.mjs`: injects the bootstrap and the project context.
  - `git-guard.mjs`: PreToolUse on Bash, allows, asks or denies git commands.
  - `edit-guard.mjs`: PreToolUse on Edit, Write, MultiEdit and NotebookEdit, keeps the main session out of the code.
  - `band.mjs`: hooks module, reads through the engine API and draws the band, the side pane, the welcome card, the spinner word and the agent mark.
  - `band-logic.mjs`: pure logic of the module (stage, feature choice, lines of the band and of the card, layout of the side pane, spinner word, palette).
- `test/`: `node:test` suites, and one plugin test:
  - `agents.test.js`: agent frontmatter and key phrases.
  - `band-logic.test.js`: the band's logic.
  - `band.test.ts`: the band's module, run by `claude plugin test .`. Local only: CI has no claude CLI.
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

Band flow:
1. `band.mjs` lists the worktrees and the session's branch with git, looks for `spec.md` in each feature folder, reads `spec.md` and `plan.md` of the picked one and lists the running subagents.
2. It refreshes at session start, when a subagent is spawned or starts a turn, when any turn ends, and every 10 s while a feature is shown.
3. At session start it registers `/brigade-board`, which opens the side pane. The first band of a feature on the fullscreen layout also opens it, once; a read that finds no feature closes it, unless the command was used. The band is one line while the pane is drawn.
4. It draws the band above the prompt and, in the terminal only, the card under the welcome logo, the spinner word and a mark beside `brigade:*` agent rows. A redraw reads nothing: it uses the state already kept. Any error: no band, card or spinner word; the agent mark reads no state, so it stays when git fails.

Guard decision: each guard reads the tool call from stdin. A call with an `agent_id` comes from a subagent; without it, from the main session. The git guard lets only `brigade:aboyeur` write to git and asks or denies the risky commands. It judges a write on the branch of the folder the command targets (`git -C`, `cd`), and asks when it cannot read that folder. The edit guard denies the main session any path inside the project but `README.md`, Markdown under `docs/` and `.claude/context/`, `.claude/settings.json` and `.claude/settings.local.json`, then allows `~/.claude/` and the temp folder outside it.

## Conventions

- ES modules, 4-space indent, single quotes, short English comments.
- Skills, agents and commands are prompts: tests check their frontmatter, key phrases and cross-references.
- A subagent does not get the session context: briefs carry the options and what it needs; `.claude/brigade.json` is the fallback.
