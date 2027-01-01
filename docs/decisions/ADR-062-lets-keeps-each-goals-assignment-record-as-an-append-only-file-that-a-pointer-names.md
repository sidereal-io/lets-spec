---
id: adr-062
date: 2026-12-30
status: accepted
title: "ADR-062: lets keeps each goal's assignment record as an append-only file that a pointer names"
description: Architecture decision record (ADR) for keeping the assignment record of a lets-go run as an append-only JSON Lines file in the coordinator's checkout, which every lets delegate call finds through a pointer file in the checkout it runs in
---

# ADR-062: lets keeps each goal's assignment record as an append-only file that a pointer names

> Builds on [ADR-060](ADR-060-lets-go-epic-keeps-an-epic-runs-record-and-rebuilds-it-at-each-start.md): a run's state lives in a scratch file under `.workspace/lets-go/` of the run's own checkout, and only `lets` writes it.

## Context

A `lets-go` run is a coordinator that gives assignments to delegates: step sessions, reviewers that a step starts, and, in an epic run, a child session for each story, which works in a git worktree of its own and starts sessions of its own. To refuse work that a running delegate has, and to let a new run go on from a run that stopped, `lets` must keep every assignment of the run in one record. Many processes write to that record at the same time: the coordinator, each child of a wave, and the sessions of each child. The sessions run in resolvers such as T3 threads, which do not get the environment of `lets`, and the skills that start a reviewer pass no run identity to `lets delegate`. The record is working state for one machine, not a message for the team.

## Decision

`lets` keeps the assignment record of a goal in `.workspace/lets-go/assignments-<goal>.jsonl` of the checkout where the coordinator starts the run. Each line is one event, and each writer only appends one line in one write, so the record needs no lock; a reader folds the lines in order. The start of a run writes a pointer, `.workspace/lets-go/goal.json`, that names the goal and the record. Every `lets` command that writes to the record finds it through the pointer of the repository root it runs in, and a background start in another checkout copies the pointer there.

## Consequences

- Easier: every `lets delegate` call inside a run writes to the record with no new option, at any depth: a reviewer in the same checkout, and a story run's child and its sessions in their worktree.
- Easier: parallel writers lose no event, and a killed writer leaves no lock behind.
- Easier: a test can run commands in a temporary repository and read the record that the next command folds.
- Harder: the record grows by one line for each event, and a reader folds the whole file. A run's record holds tens to hundreds of lines, so this costs little.
- Harder: the atomic append holds only on a local file system, and only for a line under 4 KiB. A torn line costs one event, because the reader skips it.
- Harder: a pointer that a stopped run leaves behind makes a session started by hand in that checkout part of the run until the next start or end of the run on that goal.
- Harder: a checkout has one pointer, so it supports one `lets-go` run at a time, as ADR-060 does for an epic run. A start on another goal rewrites the pointer, and a later session of the earlier run in that checkout goes into the new goal's record. `lets` does not refuse that start: it cannot check whether the earlier coordinator session is still alive, so a refusal would block each run after a stopped one.
- Harder: a process id does not identify a process for the days that a record can stay open. So the record keeps the start time of each process with its id, and a reader counts an assignment as running only when the live process has that start time. Where the start time cannot be read, such as on Windows, the id alone decides, and a reused id can keep an assignment running.
- Harder: the record is on one machine. A run on another machine cannot go on from it.

## Alternatives Considered

### Alternative 1: One JSON file, rewritten through a file that moves into place
- **Pros**: the same form as the epic run's record; a reader parses one object.
- **Cons**: two processes that read, change and rename the file at the same time lose one of the two changes.
- **Why not**: the children of a wave and their sessions write at the same time, so a write would be lost.

### Alternative 2: The run's identity passed to each `lets delegate` call, as an option or an environment variable
- **Pros**: no file in the checkout says which run is active, so a stale pointer cannot capture a session.
- **Cons**: an environment variable does not reach a session in a T3 thread, and an option needs every skill that starts a reviewer or a step to pass it, and every nested session to know it.
- **Why not**: a nested session that the skill does not pass the option to would be missing from the record, and the team would be incomplete.

### Alternative 3: The record in the backlog, as issue comments or fields
- **Pros**: a run on another machine could go on from it.
- **Cons**: each event costs API calls and notifications, and every backlog provider plugin must support it.
- **Why not**: the record is working state, not a message for the team, and the cost of an API call for each event is too high.
