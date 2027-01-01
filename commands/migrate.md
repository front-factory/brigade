---
description: "Migrate a Brigade 1.x install (the npm kit copied into .claude/) to the 2.0 plugin."
---

# /brigade:migrate

1. **Check**: read `.claude/brigade.json`. If it has neither `answers` nor `files`, this is not a 1.x install: say so and stop (`/brigade:init` sets up 2.0).
2. **Inventory**, without changing anything: brief `brigade:commis` (`effort: low`) to classify each path in `files` as `missing`, `untouched` (its sha256 equals the manifest value, computed with `node -e` and `crypto`) or `edited`. It also lists the `*.proposed` files under `.claude/`. It reports a table.
3. **Plan**: show the user what will happen.
   - Removed:
     - the untouched kit files and their `.proposed` files;
     - `.claude/rules/brigade-options.md`;
     - the 1.x entries of `.claude/settings.json`: the `hooks` and the `statusLine` whose command runs a script under `.claude/hooks/`, and `defaultMode: plan`.
   - Kept and reported (the user decides): the edited kit files.
   - Never touched: `decisions.md`, `architecture.md`, the audits, `CLAUDE.local.md`, `.claude/settings.local.json`.
   - Converted:
     - `answers` become the flat 2.0 `.claude/brigade.json`, keeping `defaultBranch`, `baseBranch`, `packageManager`, `codeLanguage` and `docsLanguage`;
     - `commitConvention: "conventional"` becomes the `commitFormat` text of `/brigade:init`;
     - `testCommand`, `lintCommand` and `buildCommand` are detected as `/brigade:init` does;
     - `replyLanguage` is not kept: tell the user to set `language` with `/brigade:settings`.
   - Scope, which the user picks in the migrate question:
     - project (recommended): the plugin entries of `/brigade:init` go into `.claude/settings.json`, so the whole team is prompted to install the plugin, as the 1.x kit was shared;
     - only me: no plugin entries in the project; the user keeps the plugin at user scope, and teammates have no Brigade until they install it.
     The converted `.claude/brigade.json` is committed in both cases.
   - 1.x feature files (`.claude/context/features/<name>.md`) stay as they are. The 2.0 layout is a folder with `spec.md` and `plan.md`: finish a feature in progress as it is, or move it by hand.
   Ask one question with the choices: migrate with project scope (recommended), migrate for me only, or cancel. Then stop.
4. **Apply**: on the go, first edit `.claude/settings.json` yourself, as the plan and the chosen scope say: the user's approval is direct here, not in a subagent. If that edit is denied, stop before anything else is changed. Then brief `brigade:commis` to apply the rest of the plan (the deletions, `.claude/hooks/` scripts included, and `.claude/brigade.json`), and say that `.claude/settings.json` is already done. List what was done and what is left for the user. Then stop git here: this session has no git guard. The 1.x hooks are out of the settings file, but this session keeps them loaded until a restart, and their scripts are gone, so they let every command through, and the plugin's guards load only at the next start. Never run a git write command yourself, even if the user asks for the commit now: explain why and ask them to restart the session before the commit. After the restart, the user asks for the commit, and `brigade:aboyeur` makes it on the go.
