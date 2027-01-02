---
id: adr-046
date: 2026-12-10
status: accepted
title: "ADR-046: The test step records itself in a trailer that counts only after the contracts commit"
description: Architecture decision record (ADR) for recording the test step as a Lets-Step trailer on its commit, which lets go records counts only when the commit comes after the contracts round's commit
---

<!-- Plain language: Help a future maintainer find the decision, understand its constraints and apply its consequences. Explain necessary technical terms. Keep the required fields and headings. -->

# ADR-046: The test step records itself in a trailer that counts only after the contracts commit

> Builds on [ADR-045](ADR-045-the-contracts-round-records-itself-in-a-commit-trailer.md): the contracts round records itself with the trailer `Lets-Step: build-contracts`, and that record counts only while the plan has not changed since.

> Partly superseded by [ADR-049](ADR-049-without-a-contracts-commit-the-test-record-counts-since-the-plan-changed.md): when the contracts record is `null`, the test record is no longer always `null`. It is the newest test commit whose tree holds the change's `tasks.md`, since the plan last changed. With a contracts commit, this record's rule still holds.

> Partly superseded by [ADR-071](ADR-071-the-test-record-names-the-test-commit-and-the-done-answer-says-if-it-is-current.md): the test record also names a test commit from before the contracts commit. The rule of this record now says only if the test step is done.

## Context

`lets-go` runs a test step between the build step's two build rounds.
In it, a test writer, in a session of its own, commits failing tests
written from the change's specs and from the contracts that the
contracts round committed. `lets-go` keeps no state of its own, so
`lets go records` must find from Git alone whether the test step ran.

The tests are only worth keeping while they match the contracts they
were written against. The contracts round runs again when the plan
changes, and also when its commit is gone, for example after a reset.
Either way, a new contracts commit replaces the old one, and tests from
before it may test contracts that no longer exist.

A trailer is a `Key: value` line in the last paragraph of a commit
message, which Git parses itself. The contracts round's commit already
carries `Lets-Step: build-contracts`, and the test writer's commit
carries a `Co-Authored-By` trailer.

## Decision

The test writer's commit carries the trailer `Lets-Step: test`.
`lets go records` takes as the test step's record the newest commit
with that trailer that has the contracts record's commit as an
ancestor and is not that commit. When the contracts record is `null`,
the test record is `null` too. The record is also `null` when the test
commit itself changes a path under the change's folder or the decision
records.

## Consequences

- Easier: one rule covers every reason the contracts round reruns. A
  plan change voids the contracts record, and so the test record. A new
  contracts commit, for any reason, leaves the old test commit before
  it, where it does not count. The test step then runs again.
- Easier: the test record needs no plan check and no tree check of its
  own. A commit after the contracts commit belongs to the same change,
  and a plan change after it already voids the contracts record.
- Easier: no session edits the pull request's body for this step, so
  the test writer never needs to read the body, which quotes the plan.
- Harder: the test record depends on the contracts record. A change to
  how the contracts record is chosen changes the test record too.
- Harder: the reader runs `git log --ancestry-path`, so a test commit
  that a merge brought in from another line of history never counts,
  even if it belongs to this change.
- Harder: as with the contracts round, the session must write the
  trailer in the trailer block, and an empty commit is needed when the
  test writer gives no requirement a test.

## Alternatives Considered

### Alternative 1: The contracts round's rule
- **Pros**: the newest trailer commit whose tree holds the change's
  `tasks.md`, voided by a later plan change, is the rule ADR-045 set,
  and one rule is simpler to learn.
- **Cons**: it counts a test commit made before a contracts round that
  reran without a plan change, such as after a reset that dropped the
  old contracts commit.
- **Why not**: tests written against contracts that no longer exist
  would count, and the code round would build against them.

### Alternative 2: A line in the pull request's body
- **Pros**: a reviewer sees the test commit beside the plan review.
- **Cons**: the test writer must not read the body, which quotes the
  plan, yet it would have to edit it without dropping another section;
  and the line stays after a reset drops its commit.
- **Why not**: a session that cannot read the body cannot edit it
  safely, and Git can already hold the record.

### Alternative 3: The change's name or the contracts commit in the trailer
- **Pros**: `Lets-Step: test 5e1f0aa` would name the contracts commit
  the tests were written against.
- **Cons**: the session must copy a hash exactly, and a rebase changes
  every hash, so the trailer would then name a commit that is gone.
- **Why not**: the commit's ancestry already says which contracts
  commit it came after, and survives a rebase.
