---
id: adr-071
date: 2027-01-01
status: accepted
title: "ADR-071: The test record names the test commit for as long as the branch holds it, and the done answer says if it is current"
description: Architecture decision record (ADR) for splitting two questions that the test record of lets go records answered at once, which commit holds the test writer's tests, and whether the test step must run again
---

# ADR-071: The test record names the test commit for as long as the branch holds it, and the done answer says if it is current

> Supersedes part of [ADR-049](ADR-049-without-a-contracts-commit-the-test-record-counts-since-the-plan-changed.md), and the same part of the record before it: a change to the plan, or a new contracts commit, no longer makes the test record `null`. Their rule now decides only if the test step is done.

## Context

`lets go records` prints a record for each step of a change, read from Git. The `test` record had two readers. `lets-go` read it to know if the test step must run again: tests from before a change to the plan do not count for that. The builder read the same record to know which tests it must not change. Any delegate can now dispute the plan while the code is built, so the plan can change after the test step. `lets-go` does not run the test step again in the same run. So the record became `null`, and the builder took the tests of the test writer for tests that it may change.

## Decision

The `test` record names the newest commit with the trailer `Lets-Step: test` whose own tree holds the `tasks.md` of the change, whatever happens to the plan or the contracts later. The old rule is a separate question: the record is current when it comes after the contracts commit, or, with no contracts commit, when the plan has not changed since. Only the `done` answer of the test step uses it.

## Consequences

- Easier: the tests of the test writer stay protected for as long as the branch holds its commit.
- Easier: the test step can still run again when the plan changed before any task was ticked. This happens only in a run whose assignment record does not hold the step as settled, such as the first run after the goal was finished. While the goal is unfinished, the test writer changes its tests through a message.
- Easier: the record has one rule, with or without a contracts commit.
- Harder: a record that is not `null` no longer says that its step is done. A reader must use the `done` answer for that.
- Harder: after a change to the plan, a test of the record can contradict the new specs. The builder then sends the test writer a message, and does not change the test.

## Alternatives Considered

### Alternative 1: Run the test step again after each change to the plan
- **Pros**: the tests always match the plan, and the record keeps its old rule.
- **Cons**: each dispute about the plan costs a contracts round and a test step, and the branch then holds two test commits.
- **Why not**: with two test commits, the record names only the newer one, and the tests of the older one lose their protection.

### Alternative 2: Keep the record only after the first ticked task
- **Pros**: a smaller change, because the test step cannot run again after that point.
- **Cons**: the builder can dispute the plan before it ticks a task.
- **Why not**: the tests would lose their protection in the phase in which the builder first reads them.

### Alternative 3: A second key for the protected tests
- **Pros**: the `test` record keeps its meaning for each reader.
- **Cons**: two keys name the same commit in almost every case.
- **Why not**: the key and the `done` answer already are two values, and each can answer one question.
