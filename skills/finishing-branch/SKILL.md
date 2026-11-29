---
name: finishing-branch
description: "Use when every step of a feature is done: final check, then close the branch (pull request, local merge, keep or discard) and remove the worktree."
---

1. **Check**: have a fresh `brigade:commis` run `testCommand`, `lintCommand` and `buildCommand` (those that exist) in the worktree. A failure stops here: use `brigade:debug`.
2. **Clean up the feature files**: have the commis remove `.claude/context/features/<dir>/`. Move any team-wide rule found in its rulings to `.claude/context/decisions.md` first. Then have `brigade:aboyeur` commit it (the go on the plan covers it).
3. **Ask** the user one question with these choices:
   - a pull request to `baseBranch` (push, then open it);
   - a local merge into `baseBranch` (a protected branch: the user confirms);
   - keep the branch as it is;
   - discard it. That is irreversible: ask again, with the branch name, before doing it.
4. **Run** the choice through `brigade:aboyeur`. Push, merge and discard go through the permission prompt.
5. **Remove the worktree** once the branch is merged or discarded: the aboyeur runs `git worktree remove <path>`, then deletes the local branch (only when merged, or after the discard confirmation). A kept branch or an open pull request keeps its worktree.
6. If commits are still not pushed, propose the push in one sentence.
