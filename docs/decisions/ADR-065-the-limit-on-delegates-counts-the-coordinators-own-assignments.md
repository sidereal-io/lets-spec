---
id: adr-065
date: 2026-12-31
status: accepted
title: "ADR-065: The limit on delegates counts the coordinator's own assignments"
description: Architecture decision record (ADR) for what team.limit in the lets config counts, and for the one command that applies it, so that the number in an operator's file keeps its meaning
---

# ADR-065: The limit on delegates counts the coordinator's own assignments

> Builds on [ADR-063](ADR-063-the-lets-config-describes-the-team-by-role.md): the lets config has a section, `team`, and a setting for the whole team is a new key there.

## Context

The coordinator is the `lets-go` session that the user starts. It gives out assignments to delegates, which are sessions that `lets delegate` starts. Some delegates start more delegates: in an epic run, the coordinator starts one child session for each story, the child starts a session for each step, and a review step starts a reviewer and waits for it. An epic run started every ready story of a wave at the same time, and the operator, the person who writes the lets config, had no way to make that number smaller. A limit needs one meaning that the operator can predict and that `lets` can apply. The number sits in files that people write by hand, so a later change of its meaning changes how each of those files works, with no message.

## Decision

`team.limit` counts the delegates that the coordinator starts itself. Each one counts once, together with every delegate under it, so a story run counts once however many sessions it has. A story takes its place when the epic run picks it, and gives the place back when the story is settled, also when its child waits for the user in between. The command that offers the next assignment applies the limit: `lets go epic next` offers no more stories than there are free places. `lets delegate` does not know the limit.

## Consequences

- Easier: only the coordinator counts, so the limit needs no lock between processes. The epic run's record already holds which stories are picked and which are settled.
- Easier: every limit of 1 or more lets a run finish, because a delegate never waits for a place that its own caller holds.
- Easier: a run for one story obeys every limit with no code, because its coordinator gives out one step at a time.
- Easier: other work that the coordinator gives out at the same time can take places by the same rule.
- Harder: the number is not the number of sessions. With a limit of 2, two story runs can have six sessions or more, and the operator must read that in the documents.
- Harder: the limit holds for one coordinator, not for the machine or the account. Two runs at the same time can each reach it.
- Harder: a limit that becomes lower stops no delegate, so more than the new number run until enough stories are settled.
- Harder: a story that waits for the user's answer holds its place, so a late answer can hold up the other stories of the wave.
- Harder: each command that offers work to run at the same time must apply the limit itself. No guard in `lets delegate` stops a session that such a command should not have offered.

## Alternatives Considered

### Alternative 1: Count every session
- **Pros**: the number is the number of sessions, which is what a machine or an account feels.
- **Cons**: the coordinator, its children and their steps are separate processes. Each one would have to count the running sessions and start its own as one action. The assignment record, which all of them write, has no lock, so two processes could take the last place together.
- **Why not**: a run could stand still. A review step holds a place while it waits for its reviewer, so with a limit of 1 the reviewer could never start.

### Alternative 2: Refuse the session in `lets delegate` when the limit is reached
- **Pros**: one guard that no skill or command can pass by.
- **Cons**: by then the epic run has picked and claimed the story and made its worktree, and must keep it until a place is free.
- **Why not**: a refused start is a failure that the skill must handle. A story that is not offered needs no handling.

### Alternative 3: A story gives up its place while it waits for the user
- **Pros**: the other stories go on when the user answers late.
- **Cons**: after the answer, the story must wait for a free place, or the run exceeds the limit. The record needs a state for a story that waits.
- **Why not**: the operator sets the limit because more would be too many, so no start may go past it. The operator can raise it while the run works.
