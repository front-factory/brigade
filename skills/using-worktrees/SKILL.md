---
name: using-worktrees
description: "Use when a feature starts: the aboyeur creates its branch in a git worktree, then the commis checks the baseline."
---

Every feature lives in its own worktree, so the main checkout stays clean and several features can coexist.

1. **Create**: on the user's go for the feature, brief `brigade:aboyeur` to run `git fetch`, then `git worktree add -b <type>/<name> ../<repo>-<name> <baseBranch>`, then unset the upstream of the new branch. It reports the path.
2. **Baseline**: brief `brigade:commis` (`effort: low`) in the worktree to install the dependencies with `packageManager` and to run `testCommand`. A failing baseline is reported to the user before any work: it is not ours to fix silently.
3. **Work**: from then on, every brief names the worktree path. Your own reads use `git -C <path>` or absolute paths.
4. **Local files**: `.claude/settings.local.json`, `CLAUDE.local.md` and `.env*` files are not copied into the worktree. Tell the user if the work depends on them. Never copy secrets yourself.

The worktree is removed by `brigade:finishing-branch`.
