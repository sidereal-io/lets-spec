---
id: adr-070
date: 2027-01-01
status: accepted
title: "ADR-070: The coordinator decides a dispute that the delegates do not settle, and the pull request shows it"
description: Architecture decision record (ADR) for letting the coordinator of a lets-go run decide a dispute between two delegates in both question modes, within limits that keep requirements, confirmed answers, the scope and gaps in the specs with the user
---

# ADR-070: The coordinator decides a dispute that the delegates do not settle, and the pull request shows it

> Builds on [ADR-067](ADR-067-the-pull-request-records-each-choice-of-a-review.md): the pull request records each choice of the coordinator, so that the user sees it before the merge.

## Context

Two delegates of a `lets-go` run can disagree about any work: a plan, a design, a test, code or a finding of a review. Each gives its evidence, and sometimes neither moves. Before this decision, such a dispute went to the user as soon as nobody had new evidence, in both question modes. Many of these disputes need no knowledge that only the user has: the specs, the records and the evidence are enough. But some do: a requirement, an answer that the user gave, the scope of the story, and what a spec should say where it says nothing.

## Decision

When the delegates do not agree, the coordinator decides, at `auto` and at `ask`, and gives its reason. It never decides against a requirement, a confirmed answer of the user or the scope, and it never fills a gap in the specs: these go to the user. A decided dispute that comes back with no new evidence goes to the user too. The run prints each decision, the assignment record keeps it, and a section of the pull request lists it with its reason. The delegate that owns the work makes the change, whoever decided.

## Consequences

- Easier: a run does not wait for the user for a dispute that the specs and the evidence settle.
- Easier: the user can judge each decision before the merge, in one place.
- Easier: only the owner of the work changes it, so the test writer's tests never hold a change of the builder.
- Harder: the user learns of a decision after the work went on. To undo it costs more than an answer before.
- Harder: the limits are rules in the text of a skill. No code can check that a decision does not touch a requirement.

## Alternatives Considered

### Alternative 1: The user decides each dispute
- **Pros**: no decision is made without the user.
- **Cons**: a run stops for each dispute, also at `auto`, and most of them need no knowledge of the user.
- **Why not**: the user wants the delegates to work toward a resolution together, with the coordinator as the one who decides.

### Alternative 2: The owner of the work always wins
- **Pros**: no judgement, and no extra turn.
- **Cons**: a wrong test or a wrong design stays, and the other delegate must build against it.
- **Why not**: the dispute would then have no effect.

### Alternative 3: A third delegate decides
- **Pros**: a fresh view, with no part in the work.
- **Cons**: one more session for each dispute, which must read the change first.
- **Why not**: the coordinator already has the messages and the records, and has no work of its own in the dispute.
