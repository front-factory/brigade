# Audit: code quality of the 2.0 hooks

Date: 2026-12-07
Baseline commit: 470a1c6
Scope: hooks/*.mjs (options, session-start, edit-guard, git-guard), behavior-preserving cleanup
Status: closed

## Findings

| ID | Severity | File | Problem | Status | Notes (commit / reason) |
|----|----------|------|---------|--------|-------------------------|
| Q1 | medium | hooks/git-guard.mjs:607 | The git guard identifies the agent by `agent_type` only, while decisions.md says the guards tell a subagent from the main session by `agent_id` (`agent_type` is also set by `--agent`). A session started with `claude --agent brigade:aboyeur` has `agent_type` and no `agent_id`, so the main session gets aboyeur's git rights. Behavior change: needs a decision (require `agent_id` too, or accept it as a deliberate opt-in). | fixed | git-guard grants role rights only when agent_id is set (agent_type alone counts as the main session); test "agent_type without agent_id (claude --agent) is the main session" |
| Q2 | low | hooks/git-guard.mjs:2-3 | Header comment says `agent_type` is "absent for the main session"; stale since `--agent` also sets it (see Q1). | fixed | header now says `agent_type` is also set by `--agent` |
| Q3 | low | hooks/options.mjs:38, hooks/session-start.mjs:44, hooks/git-guard.mjs:513, 534 | Four copies of the same `execFileSync('git', ...)` wrapper. `currentBranch` and `aliasValue` in git-guard have no `timeout`, unlike the others (2000 ms): a hung git call blocks the hook. Export one `git(root, args)` helper from options.mjs and reuse it. | fixed | one exported `git` helper in options.mjs; the two git-guard calls now have the 2000 ms timeout |
| Q4 | low | hooks/edit-guard.mjs:47-74, hooks/git-guard.mjs:590-626 | The stdin payload parsing (JSON, object check) and the PreToolUse output block are duplicated between the two guards. | fixed | new hooks/payload.mjs (`readPayload`, `writeDecision`) used by both guards |
| Q5 | low | hooks/options.mjs:233 | `projectOptions` runs every detection (up to ~7 git calls) even when `.claude/brigade.json` pins all keys; the git guard pays it on every git command. Detect only the missing keys. | fixed | detection skipped per key already pinned in brigade.json |
| Q6 | low | hooks/options.mjs:157-163, hooks/git-guard.mjs:562-581 | Dead `try/catch`: `existsSync` never throws, and `projectOptions` never throws by contract. | fixed | dead try/catch removed |
| Q7 | low | hooks/session-start.mjs:66-69, 3-5 | `readdirSync(base)` is used only as an existence check (`existsSync` says it); the header comment has one line far past the others' width. | fixed | `existsSync` as the existence check; header comment rewrapped |
