---
id: adr-043
date: 2026-12-08
status: accepted
title: "ADR-043: A review step's own session keeps the author's guidance"
description: Architecture decision record (ADR) for keeping, with no end date, the rule that a review step's own session takes the plan or build step's guidance key, because that session answers the reviewer's findings for the author
---

# ADR-043: A review step's own session keeps the author's guidance

> Supersedes part of [ADR-033](ADR-033-each-guidance-key-names-the-step-it-steers.md): the two *Decision* sentences that start "This rule is temporary" and "Epic #352's stories", and the end dates "until #354 and #355 ship" and "until then" in two of its *Consequences* bullets. Its keys, its `version: 4` and the rule that a review step's own session takes `delegate.plan` or `delegate.build` still hold. [ADR-034](ADR-034-one-delegate-command-starts-every-session.md), not this record, changed its commands and `--for` values.

> The keys moved later: [ADR-063](ADR-063-the-lets-config-describes-the-team-by-role.md) puts the guidance for a role at `team.roles.<role>`, so `delegate.plan` and `delegate.build` in this record are now `team.roles.plan` and `team.roles.build`, with `team.default` for a text that the role does not have. The decision still holds.

## Context

In a `lets-go` run, each review step runs as two nested sessions. `lets-go` starts the review step's own session. That session starts a read-only reviewer from another model family, waits for it, and then checks each finding against the repository, fixes or rebuts it, and records the result. The review plan step works this way, and so does the review build step.

Guidance is prose in the lets config that ranks and filters the models a session may run. The read-only reviewers read `delegate.review-plan` and `delegate.review-build`. A review step's own session has no key of its own: the review plan step's session takes `delegate.plan`, and the review build step's session takes `delegate.build`.

That rule was meant to be temporary. A plan was made to remove the nested session: `lets-go` would start each reviewer itself, and a further round of the plan or build step would answer the findings. The motive was false `failed` reports. A review step's own session ended its turn to wait for its reviewer, and `lets` read that first turn as the end of the step, found no step report in it, and reported the step as failed while the reviewer still ran.

Two things changed:

- The false reports were fixed another way. When the `t3` resolver runs a step, it now treats the session as still running while the session waits on background work it marked as awaited, up to the step's time limit. A review step's own session can wait for its reviewer, and `lets` reads the report written after the review ends.
- The plan to remove the nested session proved costly. It changed the step table, the records that decide which steps are done, the story and epic runs, the run's printed lines and several specs. After two rounds of plan review, its reviewer still found critical gaps in it.

So the motive went away, and the cost stayed high. The plan was dropped.

## Decision

The review plan step's own session keeps taking `delegate.plan`, and the review build step's own session keeps taking `delegate.build`, with no end date. That session answers the reviewer's findings on the author's behalf: it decides which findings hold, fixes them in the author's work, or rebuts them. So the author's key steers it. The read-only reviewers keep `delegate.review-plan` and `delegate.review-build`.

Removing the nested session may come back with the test step of epic #370, which adds a step where another family writes a change's tests. If it does, a new record supersedes this one.

## Consequences

- Easier: the docs state one lasting rule, so a reader no longer waits for a change that will not ship.
- Easier: one value of `delegate.plan`, and one of `delegate.build`, serves both sessions that each steers, so a user writes no extra key.
- Easier: nothing in `lets`, the keys, the `--for` values or the config's `version` changes.
- Harder: a review step's own session cannot be steered apart from the plan or build step. The value for `delegate.plan` must suit both the session that writes the plan and the one that answers its review, and likewise for `delegate.build`.
- Harder: a review step's own session does not take the key named after its step. `lets-go` starts the review plan step's own session with `lets delegate step --for plan`, which reads `delegate.plan`, and the review build step's own session with `--for build`, which reads `delegate.build`. `--for review-plan` and `--for review-build` start the read-only reviewers. The `lets-go` skill, `lets delegate --help`, `docs/resolvers.md` and the README must keep saying so, and a test keeps the README's table in step with the code.
- Harder: `lets-go` still cannot see the reviewer that a review step's own session starts. It depends on `lets` waiting for that session's awaited background work to read the step's report.

## Alternatives Considered

### Alternative 1: Remove the nested session, as planned
- **Pros**: each review step is one session that `lets-go` starts and sees; the rule that one key steers two sessions goes away.
- **Cons**: it changes the step table, the done records, the story and epic runs and several specs, and its plan still had critical gaps after two review rounds.
- **Why not**: the false `failed` reports that justified it are fixed, so its cost buys little.

### Alternative 2: Give a review step's own session a key of its own
- **Pros**: the session that answers a review can be steered apart from the one that writes the plan or the code.
- **Cons**: it adds a key that looks like `delegate.review-plan` or `delegate.review-build`, the kind of look-alike pair ADR-033 removed, and moves the config to a new `version`, which breaks every config file once.
- **Why not**: the session acts for the author, so the author's guidance fits it. A separate key was not worth a second break of every config.

### Alternative 3: Keep calling the rule temporary
- **Pros**: no change to any record or document.
- **Cons**: the README, a spec and ADR-033 would keep naming stories that were closed as not planned.
- **Why not**: readers would wait for a change that will not ship, and could not tell the rule is meant to stay.
