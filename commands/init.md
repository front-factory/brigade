---
description: "Optional: pin the project options in .claude/brigade.json and enable Brigade for the whole team in .claude/settings.json."
---

# /brigade:init

Brigade already works without it: it detects the options at each session start. Run it to share fixed options with the team and to have teammates prompted to install the plugin.

You are the sous-chef: you detect and ask, you write `.claude/settings.json` yourself (a settings change needs the user's own approval), and `brigade:commis` writes the other files.

1. **Existing setup**:
   - `.claude/brigade.json` with `answers` or `files` is a 1.x install: stop and propose `/brigade:migrate`.
   - A 2.0 file means a re-run: show its values and ask what to change.
2. **Detect** (read-only, yourself):
   - Start from the "Project options (detected; ...)" in your context; check only what is missing or doubtful.
   - Git: `git rev-parse --is-inside-work-tree`. If this is not a git repository, say so and stop: Brigade will never create a repository, the user runs `git init`.
   - `defaultBranch`: `git symbolic-ref --short refs/remotes/origin/HEAD` without `origin/`; otherwise `main` or `master`, whichever exists.
   - `baseBranch`: `develop` if it exists locally or on `origin`; otherwise `defaultBranch`.
   - `packageManager`, from the files present (check existence only, never read a lockfile):
     - `package-lock.json` npm, `pnpm-lock.yaml` pnpm, `yarn.lock` yarn, `bun.lock` or `bun.lockb` bun, or the `packageManager` field of `package.json`;
     - otherwise the tool of the ecosystem (`Cargo.toml` cargo, `go.mod` go, `pyproject.toml` with `uv.lock` uv or `poetry.lock` poetry, `composer.json` composer).
   - `testCommand`, `lintCommand`, `buildCommand`: the matching `package.json` scripts (`<pm> test`, `<pm> run lint`, `<pm> run build`), or the ecosystem's standard command. Leave out a command that does not exist.
   - `commitFormat`: Conventional Commits when the project has a commitlint config, a `.husky/commit-msg` hook, or when most of `git log -30 --format=%s` match `type(scope): `. Otherwise ask.
   - `codeLanguage` and `docsLanguage`: English, unless the code and the docs are clearly written in another language.
3. **Confirm**: show the options as a short list. Ask one question: install as is (recommended), or change something. Ask what could not be detected, one question per message.
4. **Write**: on the go, write `.claude/settings.json` yourself and brief `brigade:commis` (`effort: low`) to write the other files:
   - `.claude/brigade.json`: flat JSON with 4-space indentation, only the known options above. For Conventional Commits, `commitFormat` is: "Conventional Commits: `type(scope): description` with the types `feat` (new feature), `fix` (bug fix), `build`, `chore`, `ci`, `docs`, `perf`, `refactor`, `revert`, `style`, `test`; the scope is optional, a noun naming a section of the codebase; breaking change (major): `!` before the colon or a footer `BREAKING CHANGE: <description>`; the body starts after one blank line; imperative mood; subject and body lines 72 characters max."
   - `.claude/settings.json` (yours, not the commis'): merged into the existing file. Keep every entry of the user, add arrays without duplicates, and change no other key. Merge in:
     {
         "model": "opus",
         "permissions": {
             "allow": ["Bash(git status:*)", "Bash(git diff:*)", "Bash(git log:*)", "Bash(git show:*)"],
             "ask": ["Bash(git push:*)", "Bash(git merge:*)", "Bash(git rebase:*)", "Bash(git branch -D:*)"],
             "deny": ["Bash(git reset --hard:*)", "Bash(git push --force:*)", "Bash(git push -f:*)", "Bash(git clean -f:*)", "Read(./.env*)", "Read(./**/*.pem)", "Read(./**/*.key)"]
         },
         "extraKnownMarketplaces": {"brigade": {"source": {"source": "github", "repo": "front-factory/brigade"}}},
         "enabledPlugins": {"brigade@brigade": true}
     }
   - `.claude/context/decisions.md`, only when it is missing:
     # Team decisions

     <!-- Shared by everyone. Yours: Brigade never overwrites it. -->
     <!-- One line per decision: what + why. Newest at the bottom. -->
     <!-- Keep it under ~30 lines: move replaced decisions to decisions-archive.md. -->
   - `.gitignore`: add `CLAUDE.local.md` and `.claude/settings.local.json` when missing.
5. **Finish**: list the files written. Tell the user to restart the session, because hooks and settings load at start. Propose the commit of the setup in one sentence; on the go, `brigade:aboyeur` commits it.
