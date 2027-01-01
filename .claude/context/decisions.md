# Team decisions

<!-- Shared by everyone. Yours: Brigade never overwrites it. -->
<!-- One line per decision: what + why. Newest at the bottom. -->
<!-- To change a decision, edit it in place (git keeps the history). -->
<!-- Keep this file under ~30 lines: move details and replaced decisions to decisions-archive.md. -->

- Node >= 24 (`engines`): `node:test` replaces a test dependency.
- Brigade is a Claude Code plugin; this repo is its own marketplace. It is installed once and active in every project; a team can enable it in its committed `.claude/settings.json` with `/brigade:init`.
- Brigade never creates a git repository and never touches CLAUDE.md: `/brigade:init` stops without a repo, and plugins cannot ship CLAUDE.md anyway.
- `decisions.md` and `architecture.md` belong to the project: `/brigade:init` writes `decisions.md` only when it is missing.
- Roles follow the kitchen brigade: the sous-chef (main session) never writes code, `commis` writes test first, `chef-de-partie` reviews read-only, `aboyeur` alone writes to git.
- The bootstrap (`using-brigade`) is injected by the SessionStart hook on startup, resume, clear and compact: a plugin cannot ship always-loaded rules.
- The guards tell a subagent from the main session by `agent_id`; `agent_type` is also set by `--agent`.
- The guards are safety nets, not security boundaries.
- Options are detected at session start; `.claude/brigade.json` pins them and wins. Briefs carry the options to subagents, which read the file only as a fallback.
- TDD is mandatory everywhere; without a test runner, the first step of a feature sets one up.
- Every feature runs in its own worktree; its spec.md and plan.md are committed with the branch and removed when it ends.
- The go on a plan covers the commit of each reviewed step on the feature branch, never a push.
- Each step gets a fresh commis on the step's model; 2 failed review rounds escalate to Opus; a final Opus review covers the branch.
- A hooks module draws the feature's progress in a band above the prompt: it stays visible with no command to learn. No status line, and no `engines` in `plugin.json`: a copy outside its range is off whole, guards included.
- Releases are automated by semantic-release from Conventional Commits, with no npm publish: the `version` script syncs `.claude-plugin/plugin.json`. Version and CHANGELOG are never edited by hand.
- `node_modules` stays readable: a targeted read of the installed version beats web docs; broad searches skip it through `.gitignore`.
- This repo dogfoods the plugin through a directory marketplace (`./`); `test/settings.test.js` guards the dogfood config.
- The edit guard checks the project before its exceptions: a project under the temp folder stays guarded.
- The main session writes the Claude Code settings files itself: a subagent refuses a settings change on a relayed approval.
- The main session writes the documentation itself, and tiny code work skips the chef de partie: an agent per line of documentation costs more than it protects.
