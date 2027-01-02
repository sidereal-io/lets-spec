---
id: adr-052
date: 2026-12-13
status: superseded by ADR-068
title: "ADR-052: A dispute round's outcome reaches the builder as a marked answer"
description: Architecture decision record (ADR) for passing the outcome of a dispute round, in which the test writer settles a test the builder disputes, back to the builder as an answer in its answers file, with a marker of its own, and for letting the builder tell a first dispute from a later one by those answers
---

<!-- Plain language: Help a future maintainer find the decision, understand its constraints and apply its consequences. Explain necessary technical terms. Keep the required fields and headings. -->

# ADR-052: A dispute round's outcome reaches the builder as a marked answer

> Superseded by [ADR-068](ADR-068-delegates-exchange-messages-through-the-coordinator.md): delegates exchange messages through the coordinator, and there is no dispute round.

> Builds on [ADR-023](ADR-023-a-step-asks-through-its-report.md): a step never asks the user in its session. It stops with a `needs-input` report, and its caller resumes it with every answer so far.

## Context

On `lets-standard`, a test writer writes a change's failing tests before
the code, and the builder must make them pass without editing them. When
the builder thinks one of those tests is wrong, it disputes it. Before
the user is asked, `lets-go` sends the test back to the test writer once,
in a session of its own. This is the dispute round. The test writer
changes the test, keeps it with a reason from the specs, or finds that
the specs leave a gap. A gap, or a later dispute of the same test, goes
to the user.

Two things must cross between sessions. The builder, resumed in a fresh
session, must learn how the round ended. And something must know
whether a test already had its round, so a later dispute goes to the
user instead of looping. `lets-go` keeps no state of its own: its files
under `.workspace/` are scratch, and a run must still reach a sensible
step without them.

A resumed step already gets an `## Answers` section: every question it
asked in this step, with its answer, kept across rounds and runs in the
step's answers file. An answer that `lets-go` accepted for the user ends
with a marker, `(lets-go accepted the step's recommendation; the user did not decide)`.
The builder must refuse such an answer for a disputed test, because only
the user may approve a change to the test writer's test.

## Decision

`lets-go` passes a round's outcome to the builder as the answer to the
builder's own question, in the build step's answers file. For a changed
or kept test, the answer ends with its own marker,
`(the test writer settled this in a dispute round; the user did not decide)`.
For a gap, the user answers a question that adds the line
`The test writer found a gap in the specs:` and the test writer's note.

The builder decides whether a dispute is the first. A test has had its
round when its `## Answers` section holds a pair about that test whose
answer carries the round's marker, or whose question holds the gap
line. Only a first dispute carries the `dispute` field that starts a
round. `lets-go` keeps no list of tests that had their round.

## Consequences

- Easier: the builder gets no new input. It reads a round's outcome the
  way it reads any answer, and acts on it once.
- Easier: the history of a test's disputes lives where the builder
  already looks, and survives a new run, because the answers file does.
- Easier: the marker tells the builder who settled the question, so the
  rule that refuses an accepted answer does not fire, and the builder
  never mistakes the test writer's decision for the user's.
- Harder: two skills must hold the marker and the gap line word for
  word. A contract test reads both from `lets-go` and checks
  `lets-build`.
- Harder: the builder must follow the rule. A builder that marks a test
  it already disputed starts a second round. The settled-question stop
  and the limit of five `needs-input` reports per step bound the loop.
- Harder: when `.workspace/` is wiped, the answers go with it. The next
  run disputes the test again and runs another round. That costs one
  session and decides nothing wrong.

## Alternatives Considered

### Alternative 1: lets-go keeps a list of tests that had their round
- **Pros**: the builder needs no rule to tell a first dispute from a
  later one.
- **Cons**: a second scratch file that must match tests by name and
  file, kept in step with the answers file. The builder still needs the
  outcome, so the answer is written anyway.
- **Why not**: it adds state to `lets-go` and duplicates what the
  answers already hold.

### Alternative 2: The outcome as a Git record, such as a commit trailer
- **Pros**: it survives a wiped `.workspace/`, as the step records do.
- **Cons**: a kept test or a gap changes no file, so each needs an empty
  commit. `lets go records` would need a new record that names a test,
  not a step.
- **Why not**: a lost outcome costs only one more round, which is less
  than a new record kind and empty commits in every change's history.

### Alternative 3: Mark the outcome with the accepted-answer marker
- **Pros**: no new marker.
- **Cons**: the builder refuses that marker for a disputed test, by
  rule, and stops the build.
- **Why not**: the two markers must mean different things. One says no
  one decided; the other says the test writer did, from the specs.
