---
id: adr-032
date: 2026-11-28
status: accepted
title: "ADR-032: lets names a plan step's model, and the plan's commits carry it as a trailer"
description: Architecture decision record (ADR) for taking a plan's author from the model lets asked for, recorded in a Co-Authored-By trailer on each plan commit
---

<!-- Plain language: Help a future maintainer find the decision, understand its constraints and apply its consequences. Explain necessary technical terms. Keep the required fields and headings. -->

# ADR-032: lets names a plan step's model, and the plan's commits carry it as a trailer

> Builds on [ADR-008](ADR-008-lets-tries-the-ranked-models.md): the skill ranks the models, and `lets` tries them in order, so `lets` knows which model it asked for.

> Amended by [ADR-044](ADR-044-the-build-step-records-its-author-too.md): `lets delegate step run --for build` adds the same `## Author` section, so the build step's commits, and those of the review build step's own session, carry a `Co-Authored-By` trailer too.

## Context

A plan review must be run by a model family other than the one that
wrote the plan. Otherwise it is a self-review. `lets-go` runs the plan
step in a fresh session through `lets delegate step run`, and later runs
review plan in another fresh session. Review plan reads the author from
the `Co-Authored-By` trailers on the plan's commits. A trailer is a
`Key: value` line at the end of a commit message, which
`git log --format='%(trailers:...)'` reads. Some harnesses add a trailer
for their model, and others add none. When none is found, review plan
takes its own family as the author's and says it guessed. A session's
own statement of its model is not evidence either: it can be wrong, and
nothing checks it.

## Decision

`lets delegate step run --for plan` adds an `## Author` section to the
prompt it sends. The section names the `--model` value `lets` asked the
resolver for, and gives the line `Co-Authored-By: <model>`, which the
session adds to every commit it makes. Review plan reads the family
from that trailer, the text before the first `/`.

## Consequences

- Easier: review plan picks a reviewer on evidence that comes from the
  tool that started the session, not from the session itself. A plan
  resumed on another family records that family too, because each round
  gets its own section.
- Easier: no new store. The record sits on the commits it describes,
  and survives a step that stops before the pull request exists.
- Harder: the session must copy the line. A session that skips it
  leaves a commit with no trailer, and nothing checks after the step.
  Review plan then falls back to guessing, as before.
- Harder: the trailer's value, `<family>` or `<family>/<model>`, is now
  a format that `lets` writes and review plan reads. Changing it means
  changing both, and older plan commits keep the old form.
- On the subagent path, no resolver starts a session, so the section
  names the model the caller passed. When `lets-go` has no options, that
  is its own family, which its subagent runs on.

## Alternatives Considered

### Alternative 1: The session writes its own model identity
- **Pros**: no change to `lets`; every harness can do it.
- **Cons**: the record is the session's own claim, the same kind of
  evidence as review plan's guess.
- **Why not**: the fault being fixed is that review plan guesses the
  author. `lets` already knows which model it asked for, and its record
  line names it, so the session's claim adds nothing reliable.

### Alternative 2: `lets-go` writes the author into the pull request body
- **Pros**: no instruction to the session; `lets-go` copies the family
  from the step's record line.
- **Cons**: `lets-go` starts writing the pull request body, and the
  record sits apart from the commits.
- **Why not**: a plan round that stops before the draft pull request
  exists has nowhere to put the record, and review plan already reads
  commit trailers.
