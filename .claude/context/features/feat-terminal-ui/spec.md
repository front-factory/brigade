# Terminal UI

## Goal

Show the progress of the current feature in the Claude Code terminal with a recognizable Brigade look, and replace the staged README demo with a recording of the real terminal.

## Context

- docs/demo.gif is a staged replay: its header and stage bar do not exist in the terminal. Today Brigade itself only shows the `Brigade v<version>` banner and the guard messages.
- Claude Code plugins can now draw in the terminal through a hooks module, so the team decision "No status line: a plugin cannot provide one" is outdated.
- The main session usually stays in the main checkout while the feature lives in a sibling worktree, so the band must look through the worktrees.
- Probe results on Claude Code 2.1.358: a `modules` key next to `hooks` in hooks/hooks.json validates and lists both. With a module that does not parse or throws in `register`, the SessionStart command hook still ran; the PreToolUse guards were not triggered in the probe. `claude plugin test` renders the band and catches a throw in `register`, `claude plugin validate` does not.
- Not verified: how a Claude Code version older than `modules` reads the file, and reading a sibling worktree in a live session without a permission prompt. Strings in the CLI suggest that modules of installed plugins depend on a remote rollout flag, so the band may be absent for some users.

## Approach

- Chosen: a band (`AbovePrompt`) drawn by one hooks module declared in hooks/hooks.json. Why: always visible during a feature, no command to learn, little code.
- Visual design, approved after the plain band was seen live and judged not enough: the same module also adds a card under the welcome logo, changes the spinner's word and marks Brigade's agent rows. It decorates the engine's drawings and never replaces what they say.
- Colors are theme color names, never raw values, so light and dark themes stay legible. One palette in one place: `warning` (amber) for Brigade and the current stage, `success` for done stages, dim for coming ones, `planMode` for commis, `merged` for chef-de-partie, `bashBorder` for aboyeur.
- Rejected: a side pane (more code to maintain, needs a wide terminal); a richer start banner only (does not move during the work). The banner is the fallback: if the guards turn out not to be safe with the module, the band is dropped for it.
- Plain JavaScript, no build step, no new dependency. The logic (feature lookup, stage, text) is pure functions in their own file, tested with node:test; the module only reads through the engine API and draws.
- Progress comes from spec.md and plan.md, the running role from the session's subagents. The state is refreshed when a subagent starts or ends and when a turn ends, plus a slow timer only while a feature is shown.
- No `engines["claude-code"]` in plugin.json: the docs say that a copy outside its range is off whole, which would include the guards.

## Behavior

- Example of the band:

  ```
  ┃ Brigade  feat/export-csv     ✓ Spec   ✓ Plan   ● Build  ██████░░░░ 2/3   ○ Review
  ┃ commis   Add the CSV serializer
  ```

- Example of the card, under the engine's welcome logo:

  ```
  ╭──────────────────────────────────╮
  │ Brigade                          │
  │ Branch   feat/export-csv         │
  │ Feature  Export CSV              │
  │ Stage    Build 2/3               │
  │ Next     3. Wire the export      │
  ╰──────────────────────────────────╯
  ```

- A feature is a branch checked out in the session folder or in a worktree of the same repository, whose folder .claude/context/features/<branch with / replaced by ->/ holds spec.md. No feature: no band.
- Several features: the one of the session's branch first, otherwise the one whose spec.md or plan.md changed last, with `+N` for the others.
- Stages: Spec is current while plan.md is missing. Plan is current while plan.md exists, no step is ticked and no commis runs. Build is current from the first ticked step or the first running commis. Review is current when every step is ticked. Done stages show `✓`, the current one `●`, coming ones `○`, so the meaning holds without color. There is no "Ready" stage: nothing on disk records it.
- Build, when current, shows a 10-cell progress bar (filled cells rounded down) and ticked/total.
- Second line only while a brigade subagent runs: its role, in the role's color, and the description of its task. Several: the latest started, with `+N`.
- Narrow width: the bar goes first, then the branch name is shortened, then the line is cut, so the current stage outlasts the branch name. The band yields to a Claude Code survey.
- Welcome: the engine's logo stays, with the card under it: branch (with `+N`), feature (the first `# ` title of spec.md), stage, and the next step (first `- [ ]` of plan.md). A line with nothing to show is left out. Without a feature: one line, `Brigade  <branch>`. Outside a git project or on a detached HEAD without a feature: nothing added. No version in the card: the start banner has it. No card in a copy of the header (`/resume` preview, export).
- Spinner, only while a feature is shown: the word becomes "Cooking" (commis), "Tasting" (chef-de-partie), "Calling the pass" (aboyeur) or "Running the kitchen" (no brigade agent), by the latest started one. Time, tokens, suffix and any state message stay the engine's.
- Agent rows: a `brigade:*` agent's row gets a mark in its role's color beside the engine's own row, which keeps its text and behavior. The engine's text cannot be recolored. Other agents' rows are untouched.
- Welcome, spinner and agent rows change in the terminal only.
- Interface text is in English.
- Read-only: it never writes a file, runs a git write command, blocks a tool call or calls a model. A redraw reads no file and runs no git: it uses the state already kept.
- Any error or missing data: the engine's own drawing, and the session and the guards go on.

## Out of scope

- The person's theme, messages, code blocks, tool results, status line, side pane and permission dialogs stay untouched: Brigade runs in other people's projects, so it only dresses what concerns its own work.
- Sounds, toasts.
- An option to hide the band (Claude Code can already collapse it).
- Changes to the guards' rules.
- The npm audit findings of the existing dependencies.

## Success criteria

- node:test covers each stage, no feature, several features, a feature in a sibling worktree, the progress bar, truncation, the card's lines and the spinner words; npm test and npm run lint pass.
- `claude plugin validate` and `claude plugin test` pass on the plugin.
- In a live session the band follows a feature from Spec to Review with no permission prompt caused by it.
- In a live session the card, the spinner word and the agent mark show as described, the engine's rows keep all their information, and everything is legible in one dark and one light theme.
- In a live session with a deliberately broken module, the git guard and the edit guard still deny what they deny today.
- Before release, hooks/hooks.json with `modules` is checked on a Claude Code version that predates `modules`: the guards still work there. Otherwise the band is not released.
- docs/demo.gif is a recording of a real session with the band, only sped up and cut; its alt text in README.md matches. The recording tool is installed only with the user's agreement.
- README.md, .claude/context/architecture.md and the outdated line of .claude/context/decisions.md describe the band and the terminal design.
