---
name: verification-before-completion
description: "Use before saying that anything is done, fixed or passing: evidence first, claim second."
---

No claim without fresh evidence.

- Before saying that something is done, fixed or passing, run the command that proves it, after the last change. Read its whole output, then state the claim with its evidence: the command and its result line.
- A subagent's report is not evidence. Check it with `git diff` and run the check again, or have `brigade:chef-de-partie` run it. Exception, tiny code work (`brigade:using-brigade`): the `verified:` line of the commis, run after its last edit, plus your own `git diff` are the evidence.
- "It should work", "looks right" and "probably" are not verification. Say plainly what was not verified.
- When only part of it was checked, say which checks ran and which did not.
- For a fix: the original reproduction no longer fails, and the full test suite passes.
