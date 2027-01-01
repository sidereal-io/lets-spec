---
id: adr-066
date: 2026-12-31
status: accepted
title: "ADR-066: The coordinator chooses the reviews from check patterns, and lets reports only facts"
description: Architecture decision record (ADR) for letting the lets-go session decide if a change gets a plan review and a code review, from a short list of patterns in its skill and from facts that lets go records prints, and not from the schema or from a rule in code
---

# ADR-066: The coordinator chooses the reviews from check patterns, and lets reports only facts

> Builds on [ADR-057](ADR-057-lets-go-records-holds-the-order-of-the-steps.md): `lets go records` holds the order of the steps, and `lets-go` gives out each step that is not done. This record adds a choice for the two review steps.

## Context

A change on the standard flow can get two independent reviews: another model family reads the plan before the build, and the code after it. Each one costs a session. The schema of the change decided the plan review, and the schema of the project decided the code review. So a dependency bump got the same code review as a new feature, and a small change that altered a requirement got no plan review. The coordinator, the `lets-go` session that the user starts, is meant to fit its work to the goal. What a change needs is a judgement: an edit of a design file can correct a path or change a decision, and no list of file names can tell the two apart.

## Decision

The coordinator chooses each of the two reviews. It weighs a short list of check patterns, each of which connects a check to what a change touched. The list is in one section of the `lets-go` skill, *Choose the checks*. The coordinator can ignore a pattern in either direction, and then it names the pattern and gives the reason. The review runs when no pattern fits, or when the coordinator is in doubt. `lets go records` reports the facts for the choice: the commit that each review last covered, the paths touched after it, and if a choice is missing. It names no pattern and recommends nothing. This holds on the standard flow only. The minimal flow has no reviews.

## Consequences

- Easier: the cost of the reviews follows the change. A dependency bump needs none, and a small change to a requirement gets a plan review.
- Easier: a plan that the build edited can get a second review in the same run, because the same facts show the edit.
- Easier: a new pattern is one row of a table, with no change in code.
- Harder: two runs can choose differently for the same change. No test can prove a choice, only the facts behind it and the form of its record.
- Harder: a run can omit a review that the change needed. The user sees the choice and its reason before the merge, and owns the merge.
- Harder: the schema of a change no longer tells a reader which reviews it got. The pull request does.

## Alternatives Considered

### Alternative 1: A rule in `lets` code that maps paths to reviews
- **Pros**: the same change always gets the same reviews, and a test can prove each rule.
- **Cons**: code sees paths and lines, not their meaning. It cannot tell a corrected path in a design from a new decision, or a new script in a package file from a new version.
- **Why not**: each wrong answer needs an exception in code, and the result is a fixed list of checks, which takes the judgement away from the coordinator.

### Alternative 2: Keep the schema as the rule, and add more schemas
- **Pros**: nothing new to learn, and the reviews are known before the work starts.
- **Cons**: the schema is chosen from the kind and the size of the issue, before anyone knows what the change will touch.
- **Why not**: an edit during the build can need a review that no schema chosen at the start can foresee.

### Alternative 3: Let the coordinator add a review, but never omit one that a pattern asks for
- **Pros**: no pattern can be passed over, so the risk of a missed review is lower.
- **Cons**: the patterns are then fixed rules, and a correction of one word in a design costs a full review.
- **Why not**: the patterns are short and cannot hold each exception, so the coordinator must be able to ignore one with a reason.
