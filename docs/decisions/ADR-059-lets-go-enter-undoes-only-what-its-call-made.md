---
id: adr-059
date: 2026-12-29
status: accepted
title: 'ADR-059: lets go enter undoes only what its own call made, and reports what it could not undo'
description: Architecture decision record (ADR) for how the lets command that claims an issue and enters its branch recovers from a failure partway through, so that a run never leaves an issue claimed with no branch and never removes work that existed before the call
---

# ADR-059: lets go enter undoes only what its own call made, and reports what it could not undo

> Builds on [ADR-058](ADR-058-lets-go-request-decides-where-a-run-starts-and-names-each-stop.md): a fixed sequence of `lets-go` moves into a `lets` command, and a stop carries the message the user sees.

## Context

`lets go enter` makes up to four writes in one call: it claims the issue on the backlog, creates the change's branch, adds a story's worktree, and runs `lets sync` in that worktree. Any write after the first can fail, and a failure partway leaves state behind: an issue claimed with no branch, or a branch with a worktree that no run uses. Some of the state that the command touches existed before the call: a branch that an earlier run pushed, or a worktree that an earlier epic run kept or that the user made, which can hold the user's work. When the skill held this sequence as prose, each step had its own recovery text, and the recoveries did not agree: a failed branch released the claim, but a failed `lets sync` kept the claim, the branch and the worktree.

## Decision

Each write that `lets go enter` makes pushes its own undo, and a failure runs those undos in reverse order before the command stops: remove the worktree it added, delete the branch it created from the base, release the claim it made. The command never removes a worktree it reused, and never deletes a branch that existed before the call or that exists on `origin`. When an undo fails, the command goes on with the next one, and its output lists each thing that remains with the command that cleans it up.

## Consequences

- Easier: a failed entry leaves the backlog and the repository as they were before the call, so a run can be started again without a manual cleanup.
- Easier: one rule covers every failure, so a new write in the command adds one undo, not a new recovery path.
- Easier: the work of an earlier run, or of the user, is never at risk, because the command only undoes its own writes.
- Harder: a worktree that the call added is removed with its files, so the user cannot look at a failed `lets sync` in place. The stop's message carries the error instead.
- Harder: a crash of the process between a write and its undo leaves the state behind with no report. The next run's lookup finds it as existing state and treats it so.
- Harder: later commands that write, such as one that chooses a stacked story's base, must keep to this rule, or say why they differ.

## Alternatives Considered

### Alternative 1: Keep the state, and report it
- **Pros**: the user can look at what failed in place; the command needs no undo code.
- **Cons**: every failure after the claim leaves an issue claimed by a session that has stopped, and the user must release it by hand before anyone else can take it.
- **Why not**: a claimed issue with no run behind it blocks other sessions, which is the failure the command exists to prevent.

### Alternative 2: Undo everything the run depends on, including state that existed
- **Pros**: the repository always ends in one known state after a failure.
- **Cons**: it deletes a branch that an earlier run pushed, or a worktree that holds the user's changes.
- **Why not**: removing work that the call did not make can lose commits and files that exist nowhere else.

### Alternative 3: Stop at the first failed undo
- **Pros**: the output names the one undo that failed, and the code is shorter.
- **Cons**: a failed worktree removal then keeps the claim too, which an undo that went on would have released.
- **Why not**: the undos do not depend on each other, so one failure is no reason to keep the rest of the state.
