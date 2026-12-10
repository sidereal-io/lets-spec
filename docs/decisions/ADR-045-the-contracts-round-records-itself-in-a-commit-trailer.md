---
id: adr-045
date: 2026-12-10
status: accepted
title: "ADR-045: The contracts round records itself in a commit trailer"
description: Architecture decision record (ADR) for recording the build step's contracts round as a Lets-Step trailer on its commit, which lets go records reads, instead of a line in the pull request's body
---

<!-- Plain language: Help a future maintainer find the decision, understand its constraints and apply its consequences. Explain necessary technical terms. Keep the required fields and headings. -->

# ADR-045: The contracts round records itself in a commit trailer

> Builds on [ADR-017](ADR-017-lets-go-reads-where-a-run-stands-from-git-and-github.md): `lets-go` keeps no state of its own, and finds where a run stands from the records the workflow leaves in Git and GitHub.

## Context

`lets-go` can run the build step in two build rounds, each in a session
of its own. The contracts round commits a change's shared contracts and
ticks no task. The code round then builds the tasks. A later step, which
writes tests from the contracts alone, will run between the two rounds,
so the contracts must be in a commit of their own.

`lets-go` keeps no state, so `lets go records` must find whether the
contracts round ran from Git and GitHub alone. The record must also stop
counting when the plan changes after the round. Otherwise a code round
would build on contracts written for an older plan. Today's records are
commits that change `tasks.md`, and the **Plan review** and
**Code review** sections of the pull request's body. A contracts commit
changes no file that `lets go records` reads, and an empty contracts
commit changes no file at all.

A trailer is a `Key: value` line in the last paragraph of a commit
message. Git parses trailers itself, and the build step's commits
already carry a `Co-Authored-By` trailer.

## Decision

The contracts round's commit carries the trailer
`Lets-Step: build-contracts`. `lets go records` takes the newest commit
reachable from `HEAD` whose trailers hold that line as the round's
record. The record counts only while neither that commit nor a later one
changes the plan: a path under the change's folder or the decision
records, leaving out ticks in `tasks.md` once a task is ticked. These
are the same commits that make review plan run again.

## Consequences

- Easier: the record lives with the work. A reset or a rebase that drops
  the contracts commit drops the record too, so the round runs again.
- Easier: no session edits the pull request's body for this round, so no
  session can drop another section by mistake.
- Easier: the plan rule is one rule, shared with review plan, so a plan
  change makes both review plan and the contracts round run again.
- Easier: any later step can name itself with the same trailer key and
  its own value.
- Harder: the session must write the trailer in the trailer block. A
  `Lets-Step:` line anywhere else in the message does not count, and a
  missing trailer makes the done check fail after the round.
- Harder: an empty commit is needed when a change has no contract to
  write, so the round still has a record. It appears in the history.
- Harder: the record is not visible in the pull request. A reviewer reads
  it in the commit list instead.

## Alternatives Considered

### Alternative 1: A line in the pull request's body
- **Pros**: a reviewer sees it beside the **Plan review** section, and
  `lets go records` already reads the body.
- **Cons**: the session must edit a body that holds other sections, and
  the line stays after a reset drops its commit, so the command must also
  check that the named commit is still on the branch.
- **Why not**: the body line repeats what Git can hold, and adds a way
  for a session to damage the body.

### Alternative 2: Infer the round from the commit pattern
- **Pros**: nothing new to write.
- **Cons**: a build that ran in one session leaves the same pattern: a
  contracts commit, then a `test:` commit, then one commit per task.
- **Why not**: a rerun could not tell a finished contracts round from a
  one-session build that stopped, so the walk could not decide the row.
