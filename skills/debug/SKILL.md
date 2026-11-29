---
name: debug
description: "Use on a bug, a failing test or build, or unexpected behavior, before proposing or briefing any fix."
---

No fix without a root cause: a fix on the symptom is a failure.

1. **Reproduce**: read the whole error, and find the exact steps or command that trigger it. If it is not reproducible, gather data (logs, inputs, environment); do not guess.
2. **Find the cause**: check the recent changes (`git log`, `git diff`), compare with a similar case that works, and trace the bad value back to where it comes from. Across layers (client, API, database), find the first one that fails. State it as `cause: <what>, because <evidence>`. If you are unsure, say so and ask the user.
3. **Fix**: brief a fresh `brigade:commis` with the cause and one fix at the source, nothing else. The test that reproduces the bug comes first and must be seen failing; it is the "done" check. Then have `brigade:chef-de-partie` review the fix.
4. **Verify**: the reproduction no longer fails and the full test suite passes (`brigade:verification-before-completion`).

- One hypothesis and one change at a time. A fix that did not work is undone before the next one, never stacked.
- After 3 failed fixes, stop: report what was tried and discuss the design with the user before a fourth.
- No cause found (environment, timing): say so and handle the error explicitly. Never hide it.
- Flaky test: wait for the condition, never a fixed delay.
- Several bugs found on the way: `brigade:audit`.
