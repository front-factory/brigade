---
name: writing-plans
description: "Use once a spec is approved: writes plan.md, small test-first steps that a fresh commis can run without any other context."
---

Brief `brigade:commis` to write `plan.md` next to `spec.md`, in `.claude/context/features/<dir>/`. A fresh agent with no context runs each step, so every step must stand on its own.

- **Header**: the goal (one line), a link to `spec.md`, the base branch, the worktree path and the project commands (test, lint, build).
- **Steps**: `- [ ] N. <title>`, then indented lines:
  - `files:` exact paths, with symbols when known;
  - `test:` the test to write first and how it must fail;
  - `change:` what the code must do;
  - `check:` the command and its expected result;
  - `model:` `haiku` for a mechanical step (rename, move, config), otherwise `sonnet`.
- Each step is the smallest change that has its own check and fits one brief (5 files at most).
- If the project has no test runner, the first step sets one up.
- No placeholders: no "TBD", no "handle edge cases", no "add tests as needed". Every step is concrete.
- A plan describes the code; it is not a transcript of it. If the plan grows several times longer than the code it describes, trim it.
- The last step is the whole-feature check: the full test suite, lint and build when they exist.
- End the file with an empty `## Rulings` section. It receives the decisions taken during execution.

Then present the step titles and ask one question: start, with a commit after each reviewed step? Stop. A yes is the go for the whole plan, and it covers the commit of each reviewed step on the feature branch, but never a push. On yes, have `brigade:aboyeur` commit `spec.md` and `plan.md`, then continue with `brigade:executing-plans`.
