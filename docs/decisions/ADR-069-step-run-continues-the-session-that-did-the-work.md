---
id: adr-069
date: 2027-01-01
status: accepted
title: "ADR-069: lets delegate step run continues the session that did the work, and starts a new one when it cannot"
description: Architecture decision record (ADR) for giving a message to the session that did the work through the command that starts every session, which tries to continue the earlier session and falls back to a new one with the message and the earlier report
---

# ADR-069: lets delegate step run continues the session that did the work, and starts a new one when it cannot

> Builds on [ADR-034](ADR-034-one-delegate-command-starts-every-session.md): one delegate command starts every session, and its `--for` value decides the kind.

## Context

A fix used to go to a new session, which read the whole change again. The session that did the work knows it already. Some harnesses can continue a session: T3 Code can send a message to a thread, a command-line tool can resume by an id, and some harnesses can continue a subagent. Others cannot, and a session can also be gone: the user deleted it, its checkout was removed, or the harness refuses. The caller is a skill, which follows a command well and guesses badly which of these cases it has.

## Decision

`lets delegate step run` takes the messages with `--message`, next to the prompt file, the role and the models that it takes for any session. It reads the last session of that name from the assignment record, and continues it when the resolver that made it can. In every other case, it starts a new session with the whole prompt, the last report of the earlier session and the messages. The record line says which of the two happened. A session stays open for messages until the run on its goal ends, with no time limit. The answers of the user do not continue a session by themselves: they start a new one, as before.

## Consequences

- Easier: the caller runs one command in every case. A test can check the choice, because the choice is in `lets` code.
- Easier: a resolver that learns to continue a session needs one more method, and no skill changes.
- Easier: a refused or deleted session never stops a run.
- Harder: the caller must always write the prompt file and rank the models, also when the session goes on and uses neither.
- Harder: `lets` must keep the last report of each session, because the caller's own copy is overwritten.
- Harder: the T3 resolver depends on two more commands of a private protocol. When T3 Code refuses a changed command, each message costs a new session until the resolver is fixed. When it accepts the message but `lets` cannot find the run that the message started, the run of `lets-go` stops, and the next one starts a new session.
- Harder: a session that goes on keeps its model, also when the operator changed the selection in the meantime. The caller can ask for a new session.

## Alternatives Considered

### Alternative 1: A separate command that sends a message to a session
- **Pros**: each command does one thing, and its options are few.
- **Cons**: the caller must know if the session can go on, and run the other command when it cannot.
- **Why not**: the choice would be in the text of a skill, where no test checks it, and the two commands would share most of their options.

### Alternative 2: Always a new session, with the message and the earlier report
- **Pros**: one path, the same in every harness.
- **Cons**: each fix reads the whole change again, and the reasons that are not in the report are lost.
- **Why not**: this is the cost that messages must remove.

### Alternative 3: Keep each session running until the run ends
- **Pros**: no session must be taken out of an archive.
- **Cons**: a session that waits holds a process, and a stopped run leaves all of them open.
- **Why not**: most sessions never get a message, and nobody would close the ones of a stopped run.
