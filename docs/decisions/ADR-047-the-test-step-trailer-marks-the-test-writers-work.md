---
id: adr-047
date: 2026-12-10
status: accepted
title: "ADR-047: The test step's trailer, not the model family, marks the test writer's work"
description: Architecture decision record (ADR) for recognizing the test writer's commits and files by the Lets-Step test trailer when checking that the builder left the tests alone
---

<!-- Plain language: Help a future maintainer find the decision, understand its constraints and apply its consequences. Explain necessary technical terms. Keep the required fields and headings. -->

# ADR-047: The test step's trailer, not the model family, marks the test writer's work

> Builds on [ADR-046](ADR-046-the-test-step-records-itself-after-the-contracts-commit.md): the test writer's commit carries the trailer `Lets-Step: test`.

## Context

A change's tests are written by a test writer, in a session of its own,
before the builder writes the code. The builder must not edit those
tests. `lets go test-ownership` checks this: it finds the test writer's
commits and the files they added or changed, and lists each later
commit that changes one of those files.

Every step's commit carries a `Co-Authored-By` trailer that names the
model family and model that wrote it, such as `gpt/gpt-6-luna`. The
test writer is usually from a different family than the builder. But
when no other family can run, a fresh session of the builder's own
family writes the tests. Its commits then carry the same family as the
builder's.

## Decision

A commit is the test writer's when its trailer block holds
`Lets-Step: test`, read exactly as `lets go records` reads it. The
check never uses the `Co-Authored-By` family to decide. It shows each
test commit's `Co-Authored-By` values to the user as information only.

## Consequences

- Easier: the check works when the test writer and the builder are the
  same family, which is the fallback whenever no other family can run.
- Easier: `lets go records` and `lets go test-ownership` agree on what
  a test commit is, because they share one trailer key, one value and
  one way of reading trailers.
- Harder: any session that writes `Lets-Step: test` on its own commit
  makes that commit the test writer's, so the check catches a mistake,
  not a deliberate disguise. The family shown beside each test commit
  is how a user notices a second test commit from the builder's
  session.
- Harder: a change to the test step's trailer changes this check too.

## Alternatives Considered

### Alternative 1: The Co-Authored-By family
- **Pros**: every step already writes it, and it needs no new trailer.
- **Cons**: when the test writer falls back to the builder's family,
  every commit on the branch has the same family.
- **Why not**: in that fallback the check could not tell the test
  writer's commits from the builder's, so it would flag nothing or
  everything.

### Alternative 2: The commit's `test:` type
- **Pros**: the test writer's commit message already starts `test:`.
- **Cons**: the builder may also make `test:` commits, for example to
  fix a confirmed review finding with a test.
- **Why not**: a builder's `test:` commit would count as the test
  writer's, and its edits to the test writer's files would go unflagged.
