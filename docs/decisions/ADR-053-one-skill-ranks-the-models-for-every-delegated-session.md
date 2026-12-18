---
id: adr-053
date: 2026-12-16
status: accepted
title: 'ADR-053: One skill ranks the models for every delegated session'
description: Architecture decision record (ADR) for keeping every model-ranking rule in the lets-choose-model skill, which callers use before they start a session through lets delegate
---

<!-- Plain language: Help a future maintainer find the decision, understand its constraints and apply its consequences. Explain necessary technical terms. Keep the required fields and headings. -->

# ADR-053: One skill ranks the models for every delegated session

> Builds on [ADR-008](ADR-008-lets-tries-the-ranked-models.md): the skill ranks the models, and `lets` tries them in order. This record says which skill ranks.

## Context

Several skills start sessions through `lets delegate`: `lets-go` for each
step and each story run, and the three review skills for their
reviewers. Before each start, the skill asks `lets delegate step
instructions` which models can run, then ranks them by the user's
guidance and by which model families wrote the work. The guidance is
prose, so an agent ranks, not code. Each skill carried its own copy of
the ranking rules, in its own words, and each new rule had to be added
to every copy.

## Decision

The `lets-choose-model` skill holds every ranking rule. It takes the
session's `--for` value and who wrote the work, runs `lets delegate step
instructions`, and returns one of four results: `ranked`, `none-listed`,
`none-allowed` or `failed`. It names no calling skill. Each caller uses
it in one instruction, and keeps only what to do with each result.

## Consequences

- Easier: a new rule, such as an order by what each family wrote, is
  written once, and every caller gets it.
- Easier: the callers' texts get shorter, and keep to their own task.
- Easier: a check can tell when a caller grows its own rule again.
- Harder: every delegated session costs one more skill read before it
  starts.
- Harder: a wrong rule in the skill changes every caller's choice at
  once, so the skill's spec holds a scenario for each caller's input.
- Harder: a rule that only one caller needs must be written as an input
  that caller passes, such as the test writer's families, never as a
  rule that names the caller.

## Alternatives Considered

### Alternative 1: Each skill keeps its own rules
- **Pros**: each skill reads in one place, with no second file.
- **Cons**: four copies drift. One said "outside every author family",
  another "outside the known-family set", and `lets-go` had no family
  rule at all.
- **Why not**: each new family rule would be written four times, and a
  missed copy picks a worse reviewer with no error.

### Alternative 2: `lets delegate` ranks in code
- **Pros**: a tested ranking, with no agent judgment.
- **Cons**: the guidance is free prose, such as "prefer gpt for plans
  unless the change is small". Code cannot apply it without a structured
  guidance format in the `lets` config.
- **Why not**: it needs a new config format and a change to what
  `lets delegate` prints, which is a larger change for every user.
  `lets delegate` already orders options by family where no judgment is
  needed (`--for test` and `--for build`).

### Alternative 3: A reference file that each skill links
- **Pros**: one text, with no skill to invoke.
- **Cons**: a reference under one skill's folder belongs to that skill,
  and `lets sync` ships it only with that skill. Callers in both flows
  would depend on another skill's private file.
- **Why not**: a skill of its own ships in every flow that needs it, and
  the flow check proves it does.
