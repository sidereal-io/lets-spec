---
id: adr-049
date: 2026-12-10
status: accepted
title: "ADR-049: Without a contracts commit, the test record counts since the plan last changed"
description: Architecture decision record (ADR) for how lets go records finds the test step's commit on a change with no contracts commit, such as a bug whose fix changes no spec, by the contracts round's own rule
---

<!-- Plain language: Help a future maintainer find the decision, understand its constraints and apply its consequences. Explain necessary technical terms. Keep the required fields and headings. -->

# ADR-049: Without a contracts commit, the test record counts since the plan last changed

> Supersedes part of [ADR-046](ADR-046-the-test-step-records-itself-after-the-contracts-commit.md): its sentence "When the contracts record is `null`, the test record is `null` too." With a contracts commit, its rule still holds: the test record is the newest `Lets-Step: test` commit after the contracts commit.

> Partly superseded by [ADR-071](ADR-071-the-test-record-names-the-test-commit-and-the-done-answer-says-if-it-is-current.md): a change to the plan no longer makes the test record `null`. The rule of this record now says only if the test step is done.

## Context

`lets go records` prints a record for each step of a change, read from
Git. The test step's commit carries the trailer `Lets-Step: test`. Up to
now the test record counted only a commit after the contracts round's
commit, so a change with no contracts commit could have no test record.

A change gets a contracts round only when its delta specs add, change
or remove a requirement. A bug whose code breaks a spec that is already
right changes no spec, so it has no contracts round. It still gets a
test step, which writes a failing test that reproduces the bug. Without
a record, `lets-go` would run that step again on every resume.

The contracts round's record uses another rule: the newest commit with
its trailer whose own tree holds the change's `tasks.md`, voided when a
later commit changes the plan. A plan change is a change to a path in
the change's folder or in `docs/decisions/`, but not a tick in
`tasks.md`.

## Decision

When the contracts record is `null`, the test record is the newest
commit with the trailer `Lets-Step: test` whose own tree holds the
change's `tasks.md`, voided when a later commit changes the plan, as
for the contracts record. It is also `null` when the test commit itself
changes the plan. When the contracts record is not `null`, the test
record is the newest test commit after the contracts commit, as before.

## Consequences

- Easier: a bug with no spec change gets a test record, so `lets-go`
  runs its test step once and the code round finds the reproduction.
- Easier: the rule needs no read of the issue's Kind or of the delta
  specs, so it works in every change state and after archive.
- Easier: a plan change still voids the tests, so tests written against
  an old plan never count.
- Harder: the test record now has two rules, picked by whether a
  contracts commit counts. A reader of `records.ts` must know both.
- Harder: on a change that needs a contracts round, a test commit made
  before any contracts commit counts until a contracts round runs. The
  test writer refuses to run in that state, so it arises only from a
  commit made by hand. Once a contracts round runs, the old commit sits
  before the contracts commit and no longer counts.

## Alternatives Considered

### Alternative 1: Count from the commit that added `tasks.md`
- **Pros**: one fixed starting point, with no plan check.
- **Cons**: a plan change after the test commit would not void it.
- **Why not**: tests written against an old plan would count, and the
  code round would build against them.

### Alternative 2: Use the second rule only for a change recorded as a bug
- **Pros**: no other change sees a new rule.
- **Cons**: the record would need the change's Kind and its delta
  specs, which `lets go records` reads only while the plan is ready, so
  the record would change after the build or after archive.
- **Why not**: a record must not depend on the change state, or skip
  lines and checks would read different records at different times.

### Alternative 3: Make bugs run an empty contracts round
- **Pros**: ADR-046's rule would hold unchanged.
- **Cons**: every bug would cost one more session that commits nothing
  of use, only to anchor the test record.
- **Why not**: a session per bug is a high price for a record that the
  contracts round's own rule can already give.
