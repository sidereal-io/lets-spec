---
id: adr-044
date: 2026-12-09
status: accepted
title: "ADR-044: The build step records its author too"
description: Architecture decision record (ADR) for extending the plan step's author section to the build step, so the build step's commits carry a Co-Authored-By trailer naming the model lets asked for
---

<!-- Plain language: Help a future maintainer find the decision, understand its constraints and apply its consequences. Explain necessary technical terms. Keep the required fields and headings. -->

# ADR-044: The build step records its author too

> Builds on [ADR-032](ADR-032-lets-names-the-plan-steps-author.md): `lets` names a plan step's model in an `## Author` section, and the plan's commits carry it as a `Co-Authored-By` trailer. This record amends ADR-032, and extends that rule from the plan step to the build step.

## Context

A code review must be run by a model family other than the one that
wrote the code. Otherwise it is a self-review. The review build step
reads the code's author from the `Co-Authored-By` trailers on the
branch's commits. A trailer is a `Key: value` line in the last paragraph
of a commit message.

ADR-032 made `lets delegate step run --for plan` add an `## Author`
section to the prompt, so the plan's commits carry a trailer that names
the model `lets` asked for. Nothing did the same for `--for build`. So
the build step's commits held only what a harness added, and some
harnesses add nothing. For those commits, the review build step must
ask the user who wrote them, which stops an unattended `lets-go` run with
`needs-input`.

Two sessions run with `--for build` in a `lets-go` run:

- The build step's session, which writes the code.
- The review build step's own session, which starts the read-only
  reviewer, then fixes or rebuts its findings and writes the archive
  commit. [ADR-043](ADR-043-a-review-step-keeps-the-authors-guidance.md)
  records why that session takes the build step's `--for` value and
  guidance.

## Decision

`lets delegate step run --for build` adds the same `## Author` section
as `--for plan`. The section names the `--model` value `lets` asked the
resolver for, and gives the line `Co-Authored-By: <model>`. The session
puts that line in the trailer block of every commit it makes in the
step. When a resolver refuses a model, the prompt sent for the next
model names only the next model.

The review build step's own session gets the section too, because it
also runs with `--for build`. The line is accurate there: that session
writes the fix commits and the archive commit, on the model `lets` asked
for. No new flag or `--for` value tells the two sessions apart.

`--for shape`, `--for story`, `--for review-plan` and
`--for review-build` still add no section.

## Consequences

- Easier: the review build step reads the code's family from a trailer
  that `lets` names, not from a harness or the user. The test step, which
  must also avoid the code's family, can read the same evidence.
- Easier: one section and one trailer format serve both steps. The
  `lets-build` skill gains the same rule the `lets-plan` skill has.
- Harder: the session must copy the line. A build session that skips it
  leaves commits with no trailer, and nothing checks after the step.
  The review build step then asks the user, as before, and a `lets-go`
  run stops with `needs-input` until someone answers.
- Harder: a branch's commits may name several families: the plan
  step's, the build step's, and the review build step's own session's
  when it ran on another model. The review build step treats each
  family named on the branch as an author family, and picks a reviewer
  from a family that wrote none of the commits, so fewer families are
  left to choose from.
- On the subagent path, no resolver starts a session, so the section
  names the model the caller passed, as for a plan step.

## Alternatives Considered

### Alternative 1: Add the section only for the build step's session
- **Pros**: every `Co-Authored-By` line that `lets` asks for names the
  model that wrote the code.
- **Cons**: `lets` cannot tell the two `--for build` sessions apart
  without a new flag or `--for` value.
- **Why not**: the review build step's session does write commits on
  the model `lets` asked for, so its line is true. A new option would
  add a contract for no gain in accuracy.

### Alternative 2: Leave the build step to its harness's trailers
- **Pros**: no change to `lets` or the skill.
- **Cons**: some harnesses add no trailer, so the review build step
  keeps asking the user for those.
- **Why not**: it is the fault ADR-032 fixed for the plan step, and the
  same fix applies here at almost no cost.
