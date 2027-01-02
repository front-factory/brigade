# Terminal UI

## Goal

Show the progress of the current feature in the Claude Code terminal, in a side pane and a band with a recognizable Brigade look, and replace the staged README demo with a recording of the real terminal.

## Context

- docs/demo.gif is a staged replay: its header and stage bar do not exist in the terminal. Today Brigade itself only shows the `Brigade v<version>` banner and the guard messages.
- Claude Code plugins can now draw in the terminal through a hooks module, so the team decision "No status line: a plugin cannot provide one" is outdated.
- The main session usually stays in the main checkout while the feature lives in a sibling worktree, so the band must look through the worktrees.
- Probe results on Claude Code 2.1.358: a `modules` key next to `hooks` in hooks/hooks.json validates and lists both. With a module that does not parse or throws in `register`, the SessionStart command hook still ran; the PreToolUse guards were not triggered in the probe. `claude plugin test` renders the band and catches a throw in `register`, `claude plugin validate` does not.
- Not verified: how a Claude Code version older than `modules` reads the file, and reading a sibling worktree in a live session without a permission prompt. Strings in the CLI suggest that modules of installed plugins depend on a remote rollout flag, so the band may be absent for some users.

## Approach

- Chosen: a band (`AbovePrompt`) drawn by one hooks module declared in hooks/hooks.json. Why: always visible during a feature, no command to learn, little code.
- Added after the band was seen live: a side pane (`Pane`), in the "Sobre" design picked on a mockup. It was first rejected (more code to maintain, needs a wide terminal); it is in because the user wanted a real interface, which two lines above the prompt cannot give. The need for a wide terminal is covered by the band, which stays as it is wherever the pane is not drawn.
- Visual design, approved after the plain band was seen live and judged not enough: the same module also adds a card under the welcome logo, changes the spinner's word and marks Brigade's agent rows. It decorates the engine's drawings and never replaces what they say.
- Colors outside the pane's board are theme color names, never raw values, so light and dark themes stay legible. The board paints its own background and gives every text of its own an exact color, so it reads the same in both (see Pane look). Palette of the rest, in one place: `warning` (amber) for Brigade and the current stage, `success` for done stages, dim for coming ones in the band, `planMode` for commis, `merged` for chef-de-partie, `bashBorder` for aboyeur.
- Rejected: a richer start banner only (does not move during the work). The banner is the fallback: if the guards turn out not to be safe with the module, the band is dropped for it.
- Plain JavaScript, no build step, no new dependency. The logic (feature lookup, stage, text) is pure functions in their own file, tested with node:test; the module only reads through the engine API and draws.
- Progress comes from spec.md and plan.md, the running role from the session's subagents. The state is refreshed when a subagent starts or ends and when a turn ends, plus a slow timer only while a feature is shown. The pane uses the same state: its texts are those the last refresh read, and it adds no timer, file read or git run.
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
- Welcome, spinner, agent rows and the pane exist in the terminal only.
- Example of the pane, content 48 columns wide:

  ```

    Brigade                          feat/order-total
    ────────────────────────────────────────────────

    ✓ Spec      ✓ Plan      ● Build      ○ Review

    ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━  1 of 3


    Steps

    ✓  Sum the order totals
    ●  Compute the average order                 now
    ○  Document both functions


    In the kitchen

    commis          Cooking                      42s
    chef-de-partie  Waiting
    aboyeur         Waiting


    Plan  p      Spec  s      Close
  ```

- Pane width: the content fills the pane's body, up to 80 columns. The branch, the rule, the bar with its `N of M`, `now` and the elapsed times end at the right edge; past 48 columns the gaps between the stages grow evenly.
- Pane look: the board paints `#1b1b19` over the whole body of the docked pane, and over the height of its content above the prompt, with one blank row on top. Exact colors, from the mockup: amber `#f2b33d` for Brigade, the current stage, the mark of the current step with its `now`, and the filled bar; green `#7fc97a` for done marks and stages; a running role in its color (commis `#56b6c2`, chef-de-partie `#b48ce8`, aboyeur `#ee7fa5`). Main text `#e9e6de` (step titles not done, `N of M`, what a role does, button labels); dim `#85827a` for the secondary one (branch, `Steps`, `In the kitchen`, done titles, coming stages and step marks, hidden-step counts, waiting roles, elapsed times, button keys); `#3a3935` for the rule and the empty part of the bar. Bold: Brigade, the current stage and the title of the current step. The engine draws its own frame. The file views and the line without a feature keep the theme's colors and paint no background.
- Pane opening: by itself once per session, when a feature is first shown on the fullscreen layout. The engine draws it unasked from 144 terminal columns, or from 110 once the person has opened it before (this session or an earlier one) and has not closed it by hand since; below that it waits and appears if the terminal widens. It never opens by itself on the main screen (tmux by default, `CLAUDE_CODE_NO_FLICKER=0`), where it would take the room above the prompt. It does not take the keyboard. Once closed it does not open by itself again in the session.
- `/brigade-board` opens the pane at any width, beside the transcript on the fullscreen layout from 110 columns, otherwise above the prompt, and gives it the keyboard when the prompt is empty. It also works while a turn runs. It is listed in the command suggestions and `/help`. In the classic layout it answers `Brigade pane opened above the prompt. For the side pane and mouse clicks, run /tui fullscreen.`
- Pane without a feature: a pane that opened by itself closes; one opened by `/brigade-board` shows one line, `Brigade  no feature in progress`.
- Pane steps: every step of plan.md (a checkbox at column zero) by its title, the text after the number, cut to the width. `✓` done, `●` and `now` on the first unticked one while the stage is Build, `○` otherwise. Too many for the height: a window around the current one, with the number hidden above and below. No step: no bar and no Steps section.
- Pane roles: commis, chef-de-partie and aboyeur. A running one shows Cooking, Tasting or Calling the pass and the time since its run started, refreshed with the rest (up to 10 s late); the others show Waiting.
- Pane narrower than 48 columns: the gaps between the stages shrink, then lines are cut. The gaps between the buttons go from 6 to 2 spaces when the three no longer fit.
- Pane files: `Plan` and `Spec` show the text of plan.md or spec.md in the pane, scrollable, as the last refresh read it, with `Back` to return. `Plan` is absent while plan.md is missing. `Close` closes the pane.
- Pane keys: `p`, `s` and `b` (back) work only while the pane holds the keyboard (after `/brigade-board`, ctrl+x tab or a click), and not in an agent's view or while Claude Code asks a question; every other key is the engine's; a click presses a button where the terminal reports clicks. Esc gives the keyboard back to the prompt without closing. The engine's close mark and ctrl+x x close it too.
- While the pane is drawn, the band is one compact line, `Brigade  Build 1/3  commis` (stage, and the latest running role if any). When the pane is closed, waiting or hidden behind another pane's tab, the band is as above.
- Interface text is in English.
- Read-only: it never writes a file, runs a git write command, blocks a tool call or calls a model. A redraw reads no file and runs no git: it uses the state already kept.
- Any error or missing data: the engine's own drawing, and the session and the guards go on.

## Out of scope

- The person's theme, messages, code blocks, tool results, status line, other panes and permission dialogs stay untouched: Brigade runs in other people's projects, so it only dresses what concerns its own work.
- Sounds, toasts.
- The pane on the desktop app, VS Code and mobile; editing or ticking steps from the pane; remembering across sessions that it was closed.
- An option to hide the band (Claude Code can already collapse it).
- Changes to the guards' rules.
- The npm audit findings of the existing dependencies.

## Success criteria

- node:test covers each stage, no feature, several features, a feature in a sibling worktree, the progress bar, truncation, the card's lines, the spinner words, the pane's lines (stages, bar, step window, roles, elapsed time) and the compact band; npm test and npm run lint pass.
- `claude plugin validate` and `claude plugin test` pass on the plugin; the plugin tests cover the pane's drawing, its one unasked opening, `/brigade-board`, the closing without a feature, the file views and the compact band.
- In a live session on a wide fullscreen terminal the pane opens by itself and matches the design, stays closed once closed, reopens with `/brigade-board` at a narrow width, shows plan.md and spec.md with scrolling and a way back, and the band is compact only while the pane is drawn.
- In a live session the band follows a feature from Spec to Review with no permission prompt caused by it.
- In a live session the card, the spinner word and the agent mark show as described, the engine's rows keep all their information, and everything is legible in one dark and one light theme.
- In a live session with a deliberately broken module, the git guard and the edit guard still deny what they deny today.
- Before release, hooks/hooks.json with `modules` is checked on a Claude Code version that predates `modules`: the guards still work there. Otherwise the band is not released.
- docs/demo.gif is a recording of a real session with the pane and the band, only sped up and cut; its alt text in README.md matches. The recording tool is installed only with the user's agreement.
- README.md, .claude/context/architecture.md and the outdated line of .claude/context/decisions.md describe the band and the terminal design; README.md and architecture.md also describe the pane and `/brigade-board`.
