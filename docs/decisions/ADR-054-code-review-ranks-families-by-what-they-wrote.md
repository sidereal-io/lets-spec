---
id: adr-054
date: 2026-12-16
status: accepted
title: 'ADR-054: Code review ranks model families by what they wrote'
description: Architecture decision record (ADR) for ranking code reviewers in four tiers, from a family with no commit on the branch to the builder's family, read from the trailers the commits already carry
---

<!-- Plain language: Help a future maintainer find the decision, understand its constraints and apply its consequences. Explain necessary technical terms. Keep the required fields and headings. -->

# ADR-054: Code review ranks model families by what they wrote

> Builds on [ADR-053](ADR-053-one-skill-ranks-the-models-for-every-delegated-session.md): one skill ranks the models for every delegated session. This record sets the order that skill uses for a code review.

## Context

On the standard flow, a change's commits come from up to three sessions:
the plan step, the builder, which writes the contracts and the code, and
the test writer, which writes failing tests before the code. Each step
commit names its model in a `Co-Authored-By` trailer. The contracts
commit carries `Lets-Step: build-contracts`, and the test commit carries
`Lets-Step: test`. A code review is worth most from a model family that
wrote none of the work. When none can run, a family that did not write
the code still sees it with fresh eyes. The old rule ranked only
"outside every author family", then the order the options came in, so
with two families it could pick the builder's family over the test
writer's.

## Decision

After the guidance, a code review ranks families in four tiers: a family
with no commit on the branch, then a family that wrote only plan commits,
then the test writer's family, then the builder's family. The builder's
commits are the earliest contracts commit, in topological order, and
every later commit except a test commit and a dispute round's `test:`
commit that names at least one family, and only the test writer's
families. The review reads these roles from the trailers
the commits already carry, and writes no family to any commit. The
review's record names the tier, and calls the review independent only
for the first tier.

## Consequences

- Easier: with two families, the test writer's family reviews the code,
  and the builder never reviews its own code while another family can
  run.
- Easier: the record shows how far from the code the reviewer was, even
  when the review is not independent.
- Harder: the order depends on the trailers. A commit with no
  `Co-Authored-By` trailer needs the reviewing session to know who wrote
  it, or to ask. That includes a commit made by hand and the discovery
  map commit that `lets-go` makes itself, `docs: the discovery map from
  #<parent>`, so a `lets-go` run on a shaped branch stops at review build
  to ask, until a later change gives that commit a trailer.
- Harder: the dispute round's exemption reads the `Co-Authored-By`
  family. The test ownership check of ADR-047 never does; the two rules
  answer different questions, and must not be merged.
- Known limitation: when the test writer's model is refused, a dispute
  round can run on a third family. Its `test:` commit names no test
  writer's family, so that family ranks with the builder, lower than it
  needs. That is the safer mistake. Exempting every `test:` commit that
  names no builder's family would also exempt a review build session's
  own `test:` fix made on another family.

## Alternatives Considered

### Alternative 1: Keep "outside every author family", then option order
- **Pros**: no roles to read; one rule for plan and code review.
- **Cons**: the test writer and the builder rank alike, so the option
  order, not the work, picks between them.
- **Why not**: the builder's family can review its own code while the
  test writer's family could have run.

### Alternative 2: Rank every author family in one tier, by how many commits it wrote
- **Pros**: no role rules.
- **Cons**: commit counts follow how a session splits its work, not what
  it wrote. A plan of six commits would rank below code in one commit.
- **Why not**: it ranks by an accident of history, not by distance from
  the code.

### Alternative 3: Have the steps write a role trailer to every commit
- **Pros**: roles read directly, with no rule about the earliest
  contracts commit.
- **Cons**: every step skill must write a new trailer, and older
  branches have none.
- **Why not**: the commits already carry enough to tell the roles apart,
  and this change writes nothing new to commits.
