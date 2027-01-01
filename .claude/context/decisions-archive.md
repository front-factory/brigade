# Decisions archive

<!-- Replaced or obsolete decisions, moved from decisions.md. -->

## Replaced in 2.0 (2026-11-29)

- The CLI never creates a git repository: the user decides when to `git init`.
- `.claude/brigade.json` stores the version, the answers and the sha256 of written files: untouched files are updated, edited ones get a `.proposed`.
- This repo's `.claude/` is the rendered copy of `templates/web/` (dogfooding): `test/dogfood.test.js` guards against drift.
- `.claude/brigade.json` is committed and shared like in any install (the whole team shares the install, any developer can install or update from any machine): `test/dogfood.test.js` checks it matches `.claude/`.
- `rules/brigade.md` is pure kit (no placeholders); project options live in the generated `rules/brigade-options.md`, so kit updates never conflict.
- Manifest `answers` hold only the user's choices; kit-owned text is resolved at render time (like `commitFormatOf`): an update always brings the latest kit, whatever the options.
- `defaultMode: plan` stays: the main session must never edit files, even if plain questions go through the plan workflow.
- The release syncs the version of `.claude/brigade.json` through the npm `version` script (run by `@semantic-release/npm`) and commits it with `@semantic-release/git`, so the dogfood manifest never lags behind `package.json`.

## Replaced (2027-01-02)

- No status line: a plugin cannot provide one, and the session start banner shows the version.
