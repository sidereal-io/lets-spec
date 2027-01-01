---
id: adr-060
date: 2026-12-29
status: accepted
title: "ADR-060: lets go epic keeps an epic run's record, and rebuilds it at each start"
description: Architecture decision record (ADR) for keeping an epic run's waves, story lines and started stories in a scratch file that only lets writes, and that the first call of each epic run writes afresh from Git and GitHub
---

# ADR-060: lets go epic keeps an epic run's record, and rebuilds it at each start

> Builds on [ADR-017](ADR-017-lets-go-reads-where-a-run-stands-from-git-and-github.md): `lets-go` keeps no log of its own, and its files under `.workspace/` are scratch. This record says where an epic run's state lives during one run.

## Context

An epic run builds the stories of one epic. It sorts the stories into waves once, picks the stories of one wave, starts a child session for each, waits, and gives each story one line. Between two picks it must know the waves, the line of each story settled so far and the order the lines settled in, the stories whose run started, the candidates it skipped and why, and each story's last state, pull request and reason. Git and GitHub do not hold all of this: a skipped candidate, a stop's reason and a lost claim leave no record there. Before this decision, the agent kept the lines in a text file that it wrote by hand, and `lets backlog waves` wrote the waves to a second file. No test checked what the agent wrote, and the agent could forget a line or write it in the wrong words. The state lives only for one epic run, in the epic run's own checkout, and only one session acts on it.

## Decision

The `lets go epic start` command and the other calls of its command family keep the record of an epic run in `.workspace/lets-go/epic-<parent>.json` under the epic run's checkout, and only `lets` writes it. The first call of an epic run, `lets go epic start`, writes the record afresh from Git and GitHub, and reads nothing from an earlier record. Each later call reads the record, applies one event that the skill gives it, writes the record again through a file that moves into place, and prints the lines to show. A call such as `lets go epic lines` prints what the record holds, and reads nothing from GitHub. The record is scratch: a new epic run on the same epic reaches the same stories without it.

## Consequences

- Easier: the agent writes no file by hand. A test runs a sequence of calls and checks each line and the record that the next call reads.
- Easier: the waves stay fixed for the run, and the lines keep the order they settled in, because one program holds both.
- Easier: a later story can move more of the epic run, such as the stack, into the same command and the same record.
- Harder: the skill must give the command every event that only the skill sees, such as a skipped candidate or a stop. An event it forgets is not in the record.
- Harder: a record does not survive a new start. A stop's reason and a skipped candidate are known again only when the new run reaches them again.
- Harder: the record is one file in one checkout. Two epic runs on the same epic in the same checkout at the same time are not supported.

## Alternatives Considered

### Alternative 1: No record; the skill passes the state on each call
- **Pros**: the command is a pure function of its options and the reads; there is no file to go stale.
- **Cons**: every call needs every line, started story and skipped candidate as options, so the agent keeps the whole list in its context and copies it into each command.
- **Why not**: the agent then keeps the state by hand, as it did with the lines file, and that is what this decision removes.

### Alternative 2: A record that lasts across epic runs
- **Pros**: a second run could print the lines of the first, and could skip the reads for stories already settled.
- **Cons**: the record would be a second account of what Git and GitHub hold, on one machine, and could disagree with them after a merge, a close or a new shape.
- **Why not**: ADR-017 keeps the run's truth in Git and GitHub. A record rebuilt at each start cannot drift from them for longer than one run.

### Alternative 3: Keep the agent's lines file, and add a command that checks it
- **Pros**: the smallest change to the skill.
- **Cons**: the agent still writes each line, and the check runs after the line is written and shown.
- **Why not**: the check would find a wrong line only after the user saw it. Giving the line from code prevents it.
