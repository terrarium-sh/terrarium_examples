---
name: test-driven-development
description: "Red-green-refactor discipline: write one failing test, watch it fail for the right reason, write the minimum code to pass, then clean up. Use when implementing a feature, a bug fix or a behavior change that has a test runner."
---

# Test-driven development

Adapted from superpowers `test-driven-development` 7.0.2 (MIT, see LICENSE in this folder). If you did not watch the test fail, you do not know it tests the right thing.

Applies to new features, bug fixes and behavior changes. Skip it, and say so, for throwaway prototypes, generated code, pure configuration, or when the brief or the test policy (`read-only`) forbids new tests: then give the check the brief names. Trivial changes (a rename, a typo) need no new test.

## The cycle

1. **Red.** One test for one behavior, named for the behavior, using real code (mock only what you cannot avoid, and never assert on the mock). Before writing it, name the production change whose absence makes it fail.
2. **Verify red.** Run it. It must fail (not error) with the message you expect, because the feature is missing, not because of a typo. It passes at once: you are testing existing behavior; fix the test.
3. **Green.** The simplest code that passes. No options, no extras, no refactor of other code.
4. **Verify green.** The test passes, and so does the rest of the suite: run the project's own test command, not just your file, and report any failure it shows by name, even one you did not cause. Output free of errors and warnings.
5. **Refactor** only while green: remove duplication, improve names. No new behavior. Then the next test.

Code written before its test: delete it and start from the test. "I'll test after" proves nothing, because a test written after the code passes at once and cannot show it would have caught the bug.

## Bug fixes

Reproduce the bug as a failing test first; the same test proves the fix and prevents the regression. Find the root cause first (`systematic-debugging`).

## When stuck

| Problem | Try |
| --- | --- |
| Do not know how to test it | Write the API you wish you had, and the assertion first |
| Test setup is huge | The design is too coupled: simplify the interface |
| Must mock everything | Inject the dependency instead |

Done when: every new function or branch has a test you saw fail; edge cases and errors are covered; the whole suite passes.
