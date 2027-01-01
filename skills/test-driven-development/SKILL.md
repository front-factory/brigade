---
name: test-driven-development
description: "Use for any code change: red, green, refactor. The commis applies it; the sous-chef and the chef de partie check it."
---

No production code without a failing test first. Code written before its test is deleted and written again, test first.

The cycle, for one behavior at a time:
1. **Red**: write one minimal test for the behavior. Run it and see it fail for the expected reason: a missing behavior, not a typo or an import error.
2. **Green**: write the minimum code that makes it pass. Run the tests: all green.
3. **Refactor**: clean up names and duplication, with the tests kept green.

- Test the behavior through the public interface. Prefer real code to mocks, and mock only the boundaries (network, clock, external services).
- A bug fix starts with a test that reproduces the bug.
- No test runner in the project: setting one up is the first step of the plan.
- Changes with no behavior (docs, config, rename) report `red: n/a (<reason>)`. Any other exception (a throwaway prototype, generated code) needs the user's explicit consent.
- The sous-chef checks that the commis' `red:` line exists and fits the step. The chef de partie checks that the test would fail without the change. For tiny work, only the sous-chef checks it.

Red flags: "too simple to test", "I'll test after", "I tested it by hand", "I'll keep the code as a reference while I write the test".
