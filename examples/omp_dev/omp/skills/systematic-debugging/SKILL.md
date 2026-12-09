---
name: systematic-debugging
description: "Finds a bug's root cause before any fix: reproduce, trace, one hypothesis at a time, then a failing test and one fix. Use for any bug, failing test, build failure or unexpected behavior, above all when a first fix did not work."
---

# Systematic debugging

No fix before you know the root cause. A fix that treats a symptom is a failure, however small the bug looks.
Adapted from superpowers `systematic-debugging` 7.0.2 (MIT, see LICENSE in this folder).

## 1. Investigate

- Read the whole error, stack trace and log; note files, lines and codes.
- Reproduce it reliably, with exact steps or the check command. If you cannot, gather more data; do not guess.
- Look at what changed: `git diff`, recent commits, dependencies, config, environment.
- Across several components (CLI, service, database; job, worktree, check) log what enters and leaves each boundary, run once, and see where it breaks before reading that component.
- Trace bad data backward: where does the value come from, who passed it? Keep going to the source and fix there, not where it crashes.

## 2. Compare

Find similar working code in the project and list every difference from the broken path, however small. Read a reference implementation completely, not by skimming.

## 3. One hypothesis at a time

State it: "X is the root cause because Y". Make the smallest change that tests it, one variable at a time. Wrong: form a new hypothesis; do not stack fixes. If you do not understand something, say so and look it up.

## 4. Fix

1. Write a failing test (or the smallest script) that reproduces the bug; see it fail for the right reason.
2. One fix at the root cause: no "while I'm here" cleanup, no bundled refactoring.
3. Run the test and the project's checks; confirm the original symptom is gone.
4. Two fixes failed: stop. Go back to step 1 with what they showed. Three failures, or each fix exposing a new problem elsewhere, mean the design is wrong: report that to the user with the evidence instead of trying fix four.

If the cause turns out to be environmental or external, say what you ruled out, add the right handling (error message, timeout, retry) and the logging that will help next time. Most "no root cause" findings are unfinished investigations.

## Red flags: stop and go back to step 1

"Quick fix now, investigate later", "just try X", several changes at once, "probably X", skipping the test, proposing a fix before tracing the data, one more attempt after two failures.
