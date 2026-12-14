---
id: adr-047
date: 2026-12-10
status: accepted
title: "ADR-047: Step instructions lists another family's models first for the test step and the build step"
description: Architecture decision record (ADR) for keeping the test writer and the builder in different model families through the order of the options lets delegate step instructions prints, not through a setting or a skill rule
---

<!-- Plain language: Help a future maintainer find the decision, understand its constraints and apply its consequences. Explain necessary technical terms. Keep the required fields and headings. -->

# ADR-047: Step instructions lists another family's models first for the test step and the build step

> Builds on [ADR-006](ADR-006-the-caller-chooses-the-model.md): a resolver lists the models it can run, and the caller ranks them and chooses. This record keeps the caller's choice, and has `lets` hand it the options in a family order for two intents.

## Context

On the standard flow, a change's build step runs in two rounds: the
contracts round, which writes the public contracts, and the code round,
which writes the code. Between them, a test writer in a session of its
own writes failing tests from the specs and the contracts. The tests
are worth more when a model family other than the builder's writes
them, because two families rarely share the same blind spots.

`lets-go` starts each session. It asks `lets delegate step instructions
--for <intent>` for the models a resolver can run now, and ranks them:
the user's guidance first, then the order the options came in. Each
step commit names its model in a `Co-Authored-By` trailer, and the two
build-side commits carry `Lets-Step: build-contracts` and
`Lets-Step: test` trailers, which `lets go records` reads.

Three places could hold a rule that keeps the families apart: a
setting the user writes, a rule in the `lets-go` skill, or the order of
the options `lets` prints. The user wanted no longer skills and no run
that stops because only one family can run.

## Decision

`lets delegate step instructions --for test` lists the models outside
the contracts round's family first. `--for build` lists the models
outside the test writer's family first. Each family comes from the
`Co-Authored-By` trailers of the commit that `lets go records` names
for the current branch. The order is a stable partition: no model is
left out, and when a family cannot be read, the resolver's order stays.
There is no setting, and no skill names the rule.

## Consequences

- Easier: the rule is tested code in one place. `lets-go` ranks options
  as it always has, so no skill grows, and the guidance still outranks
  the family order.
- Easier: a run never stops for lack of another family. When only the
  builder's family can run, it writes the tests, and the commits'
  trailers show it.
- Harder: `options` no longer means only "the resolver's order". A
  caller that wants the raw order for `test` or `build` cannot get it.
- Harder: `instructions` now reads Git for two intents, and relies on
  the branch's name being the change's name. On another branch, or with
  a missing trailer, the preference silently does not apply.
- Harder: `--for build` serves the contracts round, the code round and
  the review build step's own session. The command cannot tell them
  apart, so the review build step's own session is also kept off the
  test writer's family.
- Harder: nothing can make another family required. A project that
  wants that guarantee must say so in the guidance, which cannot name
  the builder's family in advance.

## Alternatives Considered

### Alternative 1: A setting with prefer and require values
- **Pros**: a project could make another family required, and the run
  would stop rather than fall back.
- **Cons**: a new config key, a failure path, and text in `lets-go` and
  the README to explain both values.
- **Why not**: the user chose not to grow the skills and not to let a
  run fail for lack of a family; the preference alone covers the need.

### Alternative 2: A ranking rule in the lets-go skill
- **Pros**: `lets` stays a plain lister; the rule sits beside the other
  ranking rules.
- **Cons**: `lets-go` would read two commits' trailers by hand and
  apply a rule written in prose, for two of its steps.
- **Why not**: it makes the skill longer and leaves a mechanical rule
  to an agent's reading, where `lets` can apply and test it.

### Alternative 3: Only when the step has no guidance
- **Pros**: guidance would mean exactly what the user wrote, with no
  order added.
- **Cons**: any guidance at all, even one about effort, would drop the
  family preference.
- **Why not**: since `lets-go` ranks the guidance first, the order only
  decides between models the guidance leaves level, so it never
  overrides what the user wrote.
