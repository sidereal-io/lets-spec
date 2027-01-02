---
id: adr-072
date: 2027-01-01
status: accepted
title: "ADR-072: A review step makes its narrow fixes itself, and sends a message for any other fix"
description: Architecture decision record (ADR) for which fixes the two review steps of a lets-go run make in their own session, and which ones go as a message to the session that did the work
---

# ADR-072: A review step makes its narrow fixes itself, and sends a message for any other fix

> Builds on [ADR-068](ADR-068-delegates-exchange-messages-through-the-coordinator.md): a delegate sends a message when a different delegate must act.

## Context

Two steps of a `lets-go` run review work: one reviews the plan, and one reviews the code. Each step starts a reviewer from a different model family, checks each finding, and fixes the ones that it confirms. Most of these fixes are narrow: they change only what the finding names, such as one wrong exit code. With messages, each confirmed finding could go to the session that wrote the plan or the code instead. That session knows the work best.

## Decision

A review step keeps its narrow fixes and makes them in its own session. It sends a message only for a fix that is not its own to make: a task that a plan review adds after the build, a code fix that needs more than its finding names, and each change to a test of the test writer.

## Consequences

- Easier: a review with only narrow findings starts no more sessions than before.
- Easier: a narrow fix is in the pull request at once, next to the finding that asked for it.
- Harder: the session that wrote the work does not see a narrow fix, so it can make the same mistake again in the same run.
- Harder: the step that reads the findings judges them and also fixes them. No second session checks a narrow fix.
- Harder: the step must judge if a fix is narrow. The pull request lists each fix with its commit, so the user can check.

## Alternatives Considered

### Alternative 1: Each confirmed finding goes as a message to the session that did the work
- **Pros**: the session that knows the work makes each fix, and the one who judges a finding is not the one who fixes it.
- **Cons**: each review with a finding needs at least one more turn of that session and one more turn of the review step. The records of the fixes in the pull request change too.
- **Why not**: most findings are small, and the extra turns cost more than the fixes.

### Alternative 2: The review step makes every fix
- **Pros**: no messages from a review.
- **Cons**: a large fix is made by a session that did not write the work, and the tests of the test writer would change without the test writer.
- **Why not**: a large fix is new work, which needs the knowledge of the session that did the work, and a new review.
