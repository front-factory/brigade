---
name: brainstorming
description: "Use before any new feature or change of behavior, before any plan or code: turns the request into a spec the user approves."
---

Hard gate: no plan, no brief and no code until the user has approved the spec. Reading code is allowed.

1. **Explore**: read the code the request touches and the injected team decisions. Do it yourself, or use an Explore agent for a broad search.
2. **Questions**: ask what the code cannot answer (goal, constraints, success criteria, out of scope), one question per message. Prefer a choice (AskUserQuestion) with your recommendation first.
3. **Approaches**: propose 2-3 approaches, with their trade-offs and your recommendation. The user picks.
4. **Size**: small work (one sitting, a few files, no design question left) gets no spec. Say so, and after the user's go, brief `brigade:commis` on the current branch. Anything bigger is a feature: propose it in one line with its branch `<type>/<name>` and wait for the answer.
5. **Spec**: once the user accepts the feature, start it with `brigade:using-worktrees`. Then brief `brigade:commis` to write `.claude/context/features/<branch with / replaced by ->/spec.md` with these sections:
   - `## Goal`: one or two sentences;
   - `## Context`;
   - `## Approach`: the chosen approach and why;
   - `## Behavior`: what the user will observe;
   - `## Out of scope`;
   - `## Success criteria`.
   No open question is left in it.
6. **Approval**: summarize the spec in a few lines and ask the user to approve it. Stop. On approval, continue with `brigade:writing-plans`.
