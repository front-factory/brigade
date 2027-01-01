---
description: "View and change your personal Brigade settings (local, never committed): reply language, effort per role, guards."
---

# /brigade:settings

Personal settings live in two git-ignored files: `.claude/settings.local.json` and `CLAUDE.local.md`. Read both, show the current values, then ask what to change, one question per message:

- **Reply language**: the `language` key of `.claude/settings.local.json`.
- **Effort per role**: the line `Brigade effort: commis=<low|medium|high>, chef-de-partie=<...>, aboyeur=<...>` in `CLAUDE.local.md`. The sous-chef passes it as `effort` when it delegates.
- **Reference branch**: `BRIGADE_UNPROTECT_REFERENCE_BRANCH=1` in the `env` of `.claude/settings.local.json` lifts the protection of `baseBranch` for you only. Offer it only when `baseBranch` differs from `defaultBranch`.
- **Guards**: `BRIGADE_GIT_GUARD=off` and `BRIGADE_EDIT_GUARD=off` in the same `env`. Before turning one off, warn in a full sentence: the guards are safety nets, and with one off, only the permissions of Claude Code apply.

Then write `.claude/settings.local.json` yourself (a settings change needs the user's own approval): merge the JSON and keep the other keys. Then brief `brigade:commis` (`effort: low`) to write `CLAUDE.local.md` when it changes, and to add both files to `.gitignore` when missing. Changes to `env` take effect after a restart of the session: say so.
