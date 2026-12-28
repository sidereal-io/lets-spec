---
id: adr-056
date: 2026-12-28
status: accepted
title: 'ADR-056: A step that stops to ask leaves the records in agreement'
description: Architecture decision record (ADR) for what a step on a change branch leaves in Git and GitHub when it ends with a needs-input report, and how the run checks it
---

# ADR-056: A step that stops to ask leaves the records in agreement

> Builds on [ADR-017](ADR-017-lets-go-reads-where-a-run-stands-from-git-and-github.md): `lets-go` reads where a run stands from Git and GitHub, and stops when the records disagree. This record says what a step must leave there when it stops to ask, so that a run started again can read it.

## Context

A step on a change branch can stop to ask the user. It ends with a
`needs-input` report, and the caller runs it again with the answers. A
plain `lets-go` run reruns the step in the same session and reads no
records in between. An epic run does not: it ends the story's child
session, relays the questions, and starts a new child, which runs
`lets go records <name>` before its walk. A step that stopped with an
uncommitted change folder, or with a committed `brainstorm.md` and no
pull request, left records that disagree, so the new child stopped
before the step got its answers. More callers that start a fresh session
per round, and several delegates on one branch, have the same need.

## Decision

When a step on a change branch ends with `needs-input`, the records
agree and the step is not done: `lets go records <name>` prints no
disagreement, and does not show the step as done. The step discards,
and does not commit, work that would finish it. It commits each other file
it wrote outside `.workspace/`, or discards what its own skill says to
discard, and when `brainstorm.md` is committed it pushes the branch and
opens the draft pull request. The step prompt states this rule for
every step but shape, which has no branch yet. After each `needs-input`
report, `lets-go` reads the records again. When they disagree, or show
the step as done, the step has failed, and the reason says which.

## Consequences

- Easier: a round that stops to ask is resumable by any caller, in any
  session or worktree, because its state is in Git and GitHub, as for a
  finished step. The step that asked is still the first step that is not
  done, so the answers reach it.
- Easier: a caller needs no exception for the step's own unfinished
  files, and every caller does the same thing with a broken round: it
  fails the step.
- Easier: several delegates that share a branch see each other's
  rounds in the records.
- Harder: every round that stops to ask makes a commit, and the plan
  step's round that writes `brainstorm.md` opens the draft pull request
  before the user confirms the ledger. The draft state keeps that pull
  request from a merge.
- Harder: a round that cannot meet the rule, such as one whose commit a
  hook refuses, is a failed step, not a round to resume. The user fixes
  the record by hand and runs again.

## Alternatives Considered

### Alternative 1: A resumed run ignores the disagreement for its own change folder
- **Pros**: no step changes. The child that resumes with answers goes on
  past a dirty change folder or a missing pull request.
- **Cons**: the uncommitted files stay in one worktree, and only a
  caller that knows it resumes with answers can apply the exception. Each
  new caller needs its own copy of it.
- **Why not**: it keeps the bad state, and moves the rule into every
  caller instead of the one step that makes the state.

### Alternative 2: `lets go records` accepts the two states while the plan is not done
- **Pros**: one change in code, and no caller needs an exception.
- **Cons**: the plain walk changes too. A committed `brainstorm.md` with
  no pull request would then never get its pull request, because the
  plan goes on with the next artifact and nothing opens it.
- **Why not**: it hides a state that the walk must still repair.

### Alternative 3: State the rule, and check nothing
- **Pros**: no new read after a `needs-input` report.
- **Cons**: a round that breaks the rule shows up only at the next
  start, as records that disagree. Each caller must then decide whether
  the disagreement is the step's own unfinished work, and callers decide
  it differently.
- **Why not**: the check at the moment the rule breaks names the step
  that broke it, and leaves no caller anything to interpret.
