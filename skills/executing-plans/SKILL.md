---
name: executing-plans
description: "Use once the user said go on a plan: runs each step through a fresh commis and the chef de partie, commits it, and goes on without check-ins."
---

The plan is the ledger: progress lives in `plan.md`, not in your memory. After a compact, read `plan.md` again (the session start hook gives its next step).

For each step, take the first `- [ ]` of `plan.md`:

1. **Brief** a fresh `brigade:commis`: a new agent for each step, never one reused from an earlier step. Give it:
   - the step text;
   - the worktree path and the branch;
   - the project commands;
   - the step's check as its "done";
   - an instruction to tick the step in `plan.md` once the check passes.
   Pass the step's `model:` as the Agent `model`, and `effort: low` for a small step.
2. **Report**:
   - `ambiguous`: decide yourself if the choice is reversible and cheap, and log it under `## Rulings` as `- step N: <decision>. If wrong: <cost>`. Otherwise ask the user and stop.
   - `too-big`: have the commis split the step in `plan.md`, then go on.
   - `blocked`: use `brigade:debug`.
3. **Review**: brief `brigade:chef-de-partie` with the brief and the commis' report.
   - On `changes`, send the findings back to the same commis with `SendMessage`, then have the same chef de partie review again.
   - After 2 failed rounds, restart the step with a fresh commis on `model: "opus"`, carrying the findings.
   - If that one fails too, stop and report to the user.
4. **Commit**: on `approved`, check that `git diff --stat` matches the step's files and the tick. Then brief `brigade:aboyeur` to commit the step, which the go on the plan already covers. Go to the next step without asking.

Stop only for:
- an ambiguity that belongs to the user;
- an irreversible or security-sensitive action;
- a push;
- a plan too broken to go on.

When every step is ticked:
- run the whole-feature check;
- then brief a fresh `brigade:chef-de-partie` with `model: "opus"` for a final review of the whole branch: `spec.md` against `git diff <baseBranch>...HEAD`;
- send its findings to a fresh commis, one finding per brief;
- then use `brigade:verification-before-completion` and `brigade:finishing-branch`.

Never do the commis' work yourself, not even a one-line fix.
