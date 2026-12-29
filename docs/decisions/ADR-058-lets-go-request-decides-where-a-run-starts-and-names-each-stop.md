---
id: adr-058
date: 2026-12-29
status: accepted
title: 'ADR-058: lets go request decides where a run starts, and a stop carries the message the user sees'
description: Architecture decision record (ADR) for moving the reads at the start of a lets-go run into one lets command, which returns each stop as a named reason with its message, so that the skill acts on a result and holds no copy of the stop text
---

# ADR-058: lets go request decides where a run starts, and a stop carries the message the user sees

> Builds on [ADR-057](ADR-057-lets-go-records-holds-the-order-of-the-steps.md): a fixed sequence of `lets-go` moves into a `lets` command, and the skill acts on what the command prints.

## Context

Before a `lets-go` run claims anything, it reads where it stands: the default branch and the current branch; whether the checkout counts as the default branch; whether the request names an issue, an idea or nothing; the issue, its open blockers and its change's branch; and the change's pull request. The skill held these reads as prose, with a branch for each output and a stop message written in each branch. No test could check the prose, and an agent could lose its place in it. The checkout decision must also hold for the whole run, but a later read can disagree with the first one: a shape step edits the discovery map, and `origin/<default>` can move between two fetches. Later commands will take over more of the start of a run, such as the packet check and the claim, so the shape of this command's answer sets the pattern for them.

## Decision

`lets go request` makes every read before the packet check and prints one JSON object. When the run cannot continue, the object holds a `stop` with a named `reason` and the `message` that the user sees, and the command exits 0. `lets-go` shows that message and stops. It writes no stop text of its own, except where an epic run acts on a reason instead of stopping. The first call of a run decides the checkout, and each later call of the same run carries the start commit it printed, so the answer cannot change.

## Consequences

- Easier: each stop and its message are code, and black-box tests check them with a stand-in `gh` and a temporary Git repository.
- Easier: the skill loses its longest run of commands before the claim, and its stop text is in one place.
- Easier: a stop can come before any write. A merged or closed pull request now stops the run before the claim.
- Harder: a change to a stop message changes `lets/src/go/` and its tests, not only the skill.
- Harder: the skill cannot be read alone to learn when a run stops at its start. A reader runs `lets go request --help`, or reads the `go-request` spec.
- Harder: every later call in a run must carry `--start` when the first call printed a start commit. A call that leaves it out decides the checkout again.

## Alternatives Considered

### Alternative 1: A stop as a non-zero exit, with the message on stderr
- **Pros**: a shell sees a stop as a failure with no JSON to read.
- **Cons**: the skill must then tell a stop from a read failure by its exit code, and an epic run that acts on `blocked` must parse stderr to learn the reason.
- **Why not**: a stop is an answer about the run, not a failure of the read. A named reason in the object lets the skill act on the reason, and keeps exit 4 for reads that failed.

### Alternative 2: The command returns only facts, and the skill decides each stop
- **Pros**: the command stays a plain read, and the skill can word each stop to fit its context.
- **Cons**: every stop rule, and its message, stays in prose that no test checks.
- **Why not**: the rules are fixed and need no judgment. Prose for them is the text that this decision removes.

### Alternative 3: Each call decides the checkout again
- **Pros**: no option passes state between two calls.
- **Cons**: after a shape step edits the discovery map, or after `origin/<default>` moves, a later call finds a checkout that is not at the default branch, and a run in a clean worktree of the default branch stops halfway.
- **Why not**: the checkout decision must hold for the whole run, and only the first call can make it with the facts the run started from.
