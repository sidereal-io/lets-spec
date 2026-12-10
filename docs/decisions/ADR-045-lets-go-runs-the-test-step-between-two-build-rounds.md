---
id: adr-045
date: 2026-12-09
status: accepted
title: 'ADR-045: lets-go runs the test step between two build rounds'
description: Architecture decision record (ADR) for running the test writer as a row of lets-go's step table, between a contracts round and a code round of the build step, rather than from inside the build step's session
---

<!-- Plain language: Help a future maintainer find the decision, understand its constraints and apply its consequences. Explain necessary technical terms. Keep the required fields and headings. -->

# ADR-045: lets-go runs the test step between two build rounds

> Builds on [ADR-020](ADR-020-lets-go-is-the-only-runner.md): `lets-go` is the only runner, and each step has one skill of its own name.

## Context

On the `lets-standard` schema, a test writer, in a session of its own,
writes a change's failing tests after the build has written the
change's public contracts, and before it writes the code. So something
has to stop the build after its contracts, start the test writer in a
fresh session, and start the build again for the code.

Two places could do that. `lets-go` could run the test writer as one
more row of its step table. Or the build step's own session could start
the test writer, the way the review build step's session starts its
code reviewer. In that second design, the builder writes the test
writer's prompt, and sessions nest: the build session waits while the
test writer runs inside it.

The test writer exists to be independent of the builder. A prompt the
builder writes can steer what the tests check, on purpose or not.

## Decision

`lets-go` runs the test step itself, as a row of its step table. On
`lets-standard`, the build step runs in two rounds, each a row of its
own: `build-contracts`, which writes only the contracts, and `build`,
which writes the code. The `test` row sits between them. `lets go
step-prompt` writes every row's prompt, so the builder never sees or
writes the test writer's prompt. On `lets-minimal`, neither new row runs.

## Consequences

- Easier: the test writer's prompt comes from `lets`, not from the
  model whose work the tests check.
- Easier: each round is a row with its own record, step line and done
  answer, so a rerun of `lets-go` finds where it stopped as it does for
  every other step.
- Easier: no session waits inside another. A test step that times out
  or fails stops the walk like any step.
- Harder: a change on `lets-standard` runs two more fresh sessions, and
  the build step's skill must know which round a prompt asks for.
- Harder: `lets go records` needs a record for each new row, so the
  rounds must write one.
- Harder: the code review's own sessions still nest inside review
  build. The two patterns now live side by side until that step moves
  to `lets-go` too.
- Harder: the test writer credits its model with a `Co-Authored-By`
  trailer, so `lets-review-build` counts its family as an author family.
  That is right, because the code review covers the tests too. But when
  the test writer's family differs from the builder's and only two
  model families are set up, the code review cannot be independent, and
  the review's report says so.

## Alternatives Considered

### Alternative 1: The build step starts the test writer
- **Pros**: a smaller change to `lets-go`, which keeps four rows; the
  build session already knows when its contracts are done.
- **Cons**: the builder writes the test writer's prompt; sessions nest,
  so one time limit covers both; a rerun cannot tell from the step
  table whether the tests were written.
- **Why not**: the builder choosing what the test writer is told
  undermines the independence the test step exists for.

### Alternative 2: One build row that `lets-go` runs twice
- **Pros**: no new row key for the contracts round.
- **Cons**: one row would have two done answers and two printed lines,
  and `lets go records` could not say which round is done.
- **Why not**: every other row has one done answer, one record and one
  printed line, and the walk depends on that.
