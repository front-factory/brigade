# brigade

[![License](https://flat.badgen.net/github/license/front-factory/brigade)](LICENSE.md)

![Brigade runs a feature: you approve the spec and the plan, subagents write, review and commit, and the git guard blocks a commit from the main session](docs/demo.gif)

Claude Code, organized like a kitchen brigade: Escoffier's system where every cook has one station and one job.

You are the chef de cuisine, and this is your kitchen. You decide the menu and have the last word. The sous-chef (the main session) takes your orders, plans, briefs the cooks and verifies; it never writes code. The `commis` writes the code, test first. The `chef-de-partie` tastes each plate before it goes on, tiny ones excepted. The `aboyeur` handles git at the pass, only on your go.

Why work this way:

- Cost: each role runs on the model it needs.
- Context: the main session stays clean, and each step gets a fresh agent.
- Control: nothing is pushed without your go.

## Install

1. Add the marketplace and install the plugin:

   ```
   /plugin marketplace add front-factory/brigade
   /plugin install brigade@brigade
   ```

Brigade is now active in every git project. At each session start it detects the project options (branches, package manager, commands, commit format, languages).

Optional: run `/brigade:init` to pin the options in `.claude/brigade.json` and enable the plugin for the team in `.claude/settings.json`. Commit both files, then restart the session. Teammates are prompted to install the plugin when they trust the folder.

## Update and remove

Updates and removal go through `/plugin` (the marketplace `brigade`, the plugin `brigade@brigade`). After removing the plugin, a project keeps `.claude/brigade.json`, the plugin entries in `.claude/settings.json` and its context files. Delete them yourself if you want.

## What you get

Roles:

| Role           | Agent                    | Model  | Mission                                                              |
|----------------|--------------------------|--------|----------------------------------------------------------------------|
| Sous-chef      | Main session             | Opus   | Discusses, plans, briefs, verifies. Never writes code or git.        |
| Commis         | `brigade:commis`         | Sonnet | Writes the code of one brief, test first.                            |
| Chef de partie | `brigade:chef-de-partie` | Sonnet | Reviews each step against its brief, then for quality. Read-only.    |
| Aboyeur        | `brigade:aboyeur`        | Haiku  | Handles git and worktrees, once the work is done and you said go.    |

Skills:

- Workflow:
  - `brainstorming`: turns a request into a spec you approve.
  - `writing-plans`: writes `plan.md`, small test-first steps.
  - `using-worktrees`: gives each feature its own worktree.
  - `executing-plans`: runs each step through a fresh commis and a review.
  - `finishing-branch`: final check, then closes the branch and removes the worktree.
- Disciplines:
  - `test-driven-development`: red, green, refactor, always.
  - `verification-before-completion`: evidence first, claim second.
- Kept from 1.x:
  - `debug`: root cause before any fix.
  - `audit`: a committed audit file for any review with two or more findings.
- Bootstrap: `using-brigade`, injected at each session start.

Commands:

- `/brigade:init`: optional. Pins the options and enables the plugin for the team.
- `/brigade:settings`: your personal settings.
- `/brigade:migrate`: migrates a 1.x install.
- `/brigade-board`: shows the side pane of the current feature, in the terminal only.

Hooks:

- Session start: injects the bootstrap, the options, the branch, the feature state, the open audits and the decisions.
- Git guard: allows, asks or denies git commands.
- Edit guard: keeps the main session out of the code; in the project it writes only the documentation and the two settings files of Claude Code.

Band, above the prompt, the progress of the current feature:

```
┃ Brigade  feat/export-csv     ✓ Spec   ✓ Plan   ● Build  ██████░░░░ 2/3   ○ Review
┃ commis   Add the CSV serializer
```

- `✓` marks a done stage, `●` the current one, `○` a coming one. While Build is current, a 10-cell bar and ticked/total show the plan's progress. Colors follow your theme.
- In a narrow terminal the bar goes first, then the branch name is shortened, then the line is cut.

- It shows when a branch checked out in a worktree of the repository has a feature folder with `spec.md`. The session's branch comes first, then the latest change; `+N` counts the other features.
- The second line appears only while a Brigade subagent runs: its role and task, the latest started, with `+N` for the others.
- It only reads: it writes nothing and blocks nothing.
- `ctrl+x ctrl+a` collapses it.

The same module dresses three of the engine's drawings, in the terminal only. The card and the agent mark are added beside Claude Code's own drawing; on the spinner only the word changes:

- A card under the welcome logo: branch (with `+N`), feature (the title of `spec.md`), stage and next step of the plan. Without a feature: one line, `Brigade  <branch>`.
- The spinner's word, while a feature is shown: "Cooking" (commis), "Tasting" (chef de partie), "Calling the pass" (aboyeur) or "Running the kitchen" (no Brigade subagent). Time, tokens and state messages stay as they are.
- A mark in the role's color beside the row of each `brigade:*` agent, which keeps its text and behavior.

A side pane shows the same feature in more detail, in the terminal only:

- The branch (with `+N`), the four stages, and a bar with the ticked steps of the plan (`1 of 3`).
- The steps of `plan.md`: `✓` done, `●` and `now` on the current one during Build, `○` otherwise. When they do not fit, those around the current one, with the number hidden above and below.
- The three roles: a running one with its word and the time since its run started (up to 10 s late), the others `Waiting`.

The pane sits beside the transcript only under Claude Code's fullscreen rendering: run `/tui fullscreen` (`/tui classic` goes back); a maximized window is not enough.

Opening and closing the pane:

- It opens by itself once per session, without taking the keyboard, when a feature is first shown on the fullscreen layout. Claude Code draws it from 144 terminal columns, or from 110 once you have opened it before and not closed it since with Claude Code's close mark or `ctrl+x x` (the pane's `Close` does not count); below that it waits for a wider terminal. It never opens by itself on the main screen (tmux by default, `CLAUDE_CODE_NO_FLICKER=0`).
- `/brigade-board` opens it at any width, beside the transcript on the fullscreen layout from 110 columns, otherwise above the prompt, and gives it the keyboard when the prompt is empty. It also works during a turn.
- `Close`, Claude Code's close mark or `ctrl+x x` close it; it does not open by itself again. Esc gives the keyboard back to the prompt without closing.
- Without a feature, a pane that opened by itself closes; one opened by `/brigade-board` says `no feature in progress`.
- `Plan` and `Spec` show `plan.md` or `spec.md`, scrollable, as last read; `Back` returns. The keys `p`, `s` and `b` work while the pane holds the keyboard, except in an agent's view or while Claude Code asks a question; a click works where the terminal reports clicks.
- While the pane is drawn, the band is one line: `Brigade  Build 1/3  commis`. Closed, waiting or behind another pane, the full band comes back (up to 10 s later).

Your theme, messages, tool results, status line and permission dialogs, and the rows of other agents, stay untouched. Any error or missing data: the engine's own drawing.

```
╭──────────────────────────────────╮
│ Brigade                          │
│ Branch   feat/export-csv         │
│ Feature  Export CSV              │
│ Stage    Build 2/3               │
│ Next     3. Wire the export      │
╰──────────────────────────────────╯
```

The band, the side pane, `/brigade-board`, the card, the spinner word and the mark may be absent: older Claude Code versions do not draw them, and for installed plugins they seem to depend on a gradual rollout on Anthropic's side (an observation, not a confirmed fact). The guards do not depend on them.

Project files:

- `.claude/brigade.json`: project options (branches, package manager, commands, commit format, languages).
- `.claude/settings.json`: the plugin, the marketplace and the permissions.
- `.claude/context/decisions.md`: team decisions.
- `.claude/context/features/<branch>/spec.md` and `plan.md`: the feature in progress.
- `.claude/context/audits/`: audit files.

## How a feature runs

1. `brainstorming`: questions, then approaches. You pick one.
2. `using-worktrees`: the feature gets its own branch and worktree, where the spec is written. You approve it.
3. `writing-plans`: a plan of small steps.
4. `executing-plans`: after your go on the plan, each step goes to a fresh commis, is reviewed by the chef de partie and committed. Your go covers the commit of each reviewed step, never a push. Two failed review rounds escalate to Opus, and a final Opus review covers the branch.
5. `finishing-branch`: final check, then pull request, local merge, keep or discard.

Example, condensed:

```
You             Add a maxLength option to slug(): cut at the last whole word.
Aboyeur         Creates feat/slug-max-length in its own worktree.
Sous-chef       Spec: examples, edge cases, out of scope. Do you approve it?
You             Yes.
Sous-chef       Plan: 1. truncate, 2. reject invalid values, 3. check it all. Shall I start?
You             Go.
Commis          Step 1: failing tests first, then the code.
Chef de partie  Review: slow on very long inputs. Back to the commis, fixed, approved.
Aboyeur         Commits step 1. The next steps run the same way.
Chef de partie  Final review of the whole branch: nothing to report.
Sous-chef       Pull request, local merge, keep or discard?
```

Your part: answer the questions, then decide on the spec, the plan and the end of the branch. Brigade also stops for a risky command or a choice that is yours.

TDD is mandatory. Small work skips the feature flow and ends with a commit on the current branch; tiny work also skips the chef de partie, and the sous-chef writes documentation itself.

## Guards

The guards are safety nets, not security boundaries. The git guard parses the text of the command, so it can miss subshells, `bash -c`, aliases and scripts. The real protections are the permissions in `settings.json` and branch protection on the remote.

- Only `brigade:aboyeur` writes to git.
- `push`, `merge`, `rebase` and recoverable discards (`restore`, `checkout --`, `branch -D`, `stash drop`, `tag -d`) ask for confirmation.
- Irreversible commands (`reset --hard`, force push, `clean -f`, history rewrites) are denied.
- The default branch and the reference branch are protected: a commit on them asks for confirmation. The guard reads the branch of the folder the command targets (`git -C`, `cd`), and asks when it cannot read that folder.
- The edit guard keeps the main session out of the code: a path inside the project is denied, except the documentation (`README.md`, Markdown under `docs/` and `.claude/context/`), `.claude/settings.json` and `.claude/settings.local.json` (the permission prompt of Claude Code still applies), even when the project lives in the temp folder. The exception covers the project folder of the session, not a feature worktree next to it. Outside the project, `~/.claude/` (plans, memory) and the temp folder stay writable.
- Both guards tell a subagent from the main session by `agent_id`.
- `/brigade:settings` sets `BRIGADE_GIT_GUARD=off`, `BRIGADE_EDIT_GUARD=off` and `BRIGADE_UNPROTECT_REFERENCE_BRANCH=1` for you only.
- The hooks run through a launcher that looks for `node`. If it finds none, it fails open: the guards are off for the session. Add `node` to the PATH of non-interactive shells and restart.

## Personal settings

`/brigade:settings` writes your reply language and the guard switches in `.claude/settings.local.json`, and your effort per role in `CLAUDE.local.md`. Both files are git-ignored. Restart the session after a change to the guards.

## Migrating from 1.x

Run `/brigade:migrate`. It asks a scope (project, recommended, or only me), shows a plan and waits for your go.

- Removed: the untouched kit files, their `.proposed` files, `.claude/rules/brigade-options.md`, and the 1.x hooks, status line and `defaultMode: plan` in `.claude/settings.json`.
- Kept and reported: the kit files you edited.
- Never touched: `decisions.md`, `architecture.md`, the audits, `CLAUDE.local.md` and `.claude/settings.local.json`.
- Converted: your answers become the flat `.claude/brigade.json`, and, with the project scope only, the plugin entries are added to `.claude/settings.json`.
- 1.x feature files stay as they are.

Restart the session before the migration is committed: until then, the session has no git guard, because the 1.x hook scripts are gone and the plugin's hooks are not loaded yet.

The npm package `@frontfactory/brigade` is deprecated.

## Troubleshooting

- Banner `(1.x install: run /brigade:migrate)`: run `/brigade:migrate`.
- "node was not found", or guards that do nothing: add `node` to the PATH of non-interactive shells and restart.
- Teammates not prompted for the plugin: the marketplace entries only apply in a trusted folder.

## Develop

- `npm test` and `npm run lint`. Node >= 24.
- This repo dogfoods the plugin through a directory marketplace (`./`) in `.claude/settings.json`: trusting the folder loads it.
- `claude plugin validate .` checks the manifests.
- Try a working copy without installing it with `claude --plugin-dir <path to this repo>`.
- Releases: semantic-release on `main` bumps `package.json` and `.claude-plugin/plugin.json` and creates the GitHub release. Nothing is published to npm.

## License

MIT.
