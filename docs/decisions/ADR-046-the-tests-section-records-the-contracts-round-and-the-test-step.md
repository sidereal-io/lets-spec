---
id: adr-046
date: 2026-12-09
status: accepted
title: 'ADR-046: The Tests section records the contracts round and the test step'
description: Architecture decision record (ADR) for recording the build's contracts round and the test step in a Tests section of the pull request description, which lets go records reads
---

<!-- Plain language: Help a future maintainer find the decision, understand its constraints and apply its consequences. Explain necessary technical terms. Keep the required fields and headings. -->

# ADR-046: The Tests section records the contracts round and the test step

> Builds on [ADR-019](ADR-019-reviews-record-in-the-pull-request.md): the plan review and the code review record in the pull request description, each under its own heading.

## Context

On the `lets-standard` schema, `lets-go` runs the build in two rounds,
a contracts round and a code round, with a test step between them. A
rerun of `lets-go` decides which rows are done from what Git and the
pull request already hold, through `lets go records`. So each new row
must leave a record that a program can read.

Git alone cannot tell the rounds apart. A build that runs in one
session makes the same commits: contracts, then a `test:` commit, then
the code. The test step also has to record which model wrote the tests,
and whether it was a fallback from the builder's own family, because no
other model family could run. That fact belongs in the pull request,
where a reviewer sees it.

## Decision

Both rows record in one section of the pull request description,
headed `## Tests`. The contracts round writes `Contracts: <sha>`, the
commit that holds the contracts. The test step writes `Tests: <sha>`,
the commit that holds the tests, then the test writer's model, the
builder's family and whether the test writer is a fallback. Each round
ends with exactly one commit, empty when it has nothing to write, so
each line always names a commit. Each session pushes its commit before
it names it. `lets go records` reads the section, and a row is done
when its line names a commit that is an ancestor of `HEAD`, or when
every task is ticked. The contracts round ticks no task, so every task
is ticked only after the code round. The test
row also needs the contracts commit to be an ancestor of the tests
commit. A contracts round that replaces its line removes the test
step's lines, because those tests were written against older
contracts, and any deviation note an older round held there.

## Consequences

- Easier: one section tells a reviewer which commit holds the tests,
  who wrote them, and whether another family did. A later check that
  stops the builder from changing those tests can read the tests
  commit from the same line.
- Easier: the section has the shape of **Plan review**, a heading and
  `Key: value` lines, so `lets go records` reads it with the same
  section reader.
- Harder: anyone with write access can edit the record, and a project
  that moves off GitHub loses it. The lines name commits, so the work
  itself stays in Git.
- Harder: a session that forgets its line leaves its row not done, and
  `lets-go` fails the step even though the commit exists.
- Harder: an empty commit appears in the history when a change has no
  contract, or no behavior, to write.
- Harder: git still finds a commit that a rebase or a reset dropped,
  so `lets go records` must check that each named commit is an ancestor
  of `HEAD`, as **Plan review**'s rule 3 does. A rebase that rewrites
  the named commits makes both rows run again only before every task
  is ticked. After that, both rows stay done, because the code is
  built, and their Skip lines say that no round is on record for the
  branch.

## Alternatives Considered

### Alternative 1: A commit trailer on each round's commit
- **Pros**: the record stays in Git, survives a move off GitHub, and
  needs no edit of the pull request.
- **Cons**: the fallback must still be written in the pull request, so
  the test step would keep two records; each session must add one more
  trailer by hand, and nothing in Git shows it to a reviewer.
- **Why not**: two records for one row can disagree, and the pull
  request record is needed anyway.

### Alternative 2: Infer the rounds from the commit pattern
- **Pros**: no new record at all.
- **Cons**: a build that ran in one session makes the same pattern, so
  a rerun could skip a test step that never ran.
- **Why not**: the walk must never mark a row done on a guess.
