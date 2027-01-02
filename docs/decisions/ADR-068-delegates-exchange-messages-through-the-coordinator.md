---
id: adr-068
date: 2027-01-01
status: accepted
title: "ADR-068: Delegates exchange messages through the coordinator, in their step reports"
description: Architecture decision record (ADR) for how one delegate of a lets-go run tells a different delegate about a problem or a dispute, as a message in its step report that the coordinator reads and passes on, in place of a dispute round for tests only
---

# ADR-068: Delegates exchange messages through the coordinator, in their step reports

> Supersedes [ADR-052](ADR-052-a-dispute-rounds-outcome-reaches-the-builder-as-a-marked-answer.md): there is no dispute round, and no marked answer. A dispute about a test is one kind of message.

## Context

In a `lets-go` run, the coordinator is the session that the user starts, and a delegate is a session that does a part of the work, such as the plan, the tests or the code. A delegate often finds a problem in work that is not its own. For one case there was a mechanism: when the builder thought that a test was wrong, `lets-go` ran a dispute round with the test writer. It had its own key in the report, prompt section, files, printed lines and answer markers. Each new kind of problem, such as a wrong design or a finding that does not hold, would need a mechanism of its own. Harnesses differ in what two sessions can send each other, but each one returns the final message of a session.

## Decision

A delegate sends a message as a part of its step report: the role that it is for, the text and the evidence. The coordinator reads each message and passes it on, answers it, sends it to a different role, decides a dispute, or decides that no work is needed. `lets` gives each message an id and keeps it, with its result, in the assignment record of the run. A dispute, a reply, a fix and the missed work of a build all use this one form.

## Consequences

- Easier: any delegate can dispute any work, and a role that is added later needs no new mechanism.
- Easier: it works in every harness, because the report is the final message, which each harness returns.
- Easier: the user can read the whole exchange in one record after the run.
- Easier: the coordinator sees each message, so it can protect the test writer from the code of the builder, and can stop an exchange that does not converge.
- Harder: a delegate that needs a reply must end its turn. An exchange costs at least one more turn for each side.
- Harder: the coordinator must judge each message. The record shows its judgement with a reason, but no code checks it.
- Harder: no fixed line says how a dispute ended, so the sender must read the text of the reply.

## Alternatives Considered

### Alternative 1: Keep the dispute round, and add messages beside it
- **Pros**: the tests of the dispute round stay, and its fixed lines can be checked.
- **Cons**: two ways lead to the test writer, and the coordinator must choose between them.
- **Why not**: the next kind of dispute would need a third way, and each one costs text in three skills.

### Alternative 2: Delegates write to each other directly
- **Pros**: fewer turns, and the coordinator does not read each message.
- **Cons**: only some harnesses let one session write to a different one, and nobody checks what reaches the test writer.
- **Why not**: a run in a harness without that function would lose the messages, and an exchange could go on with nobody to stop it.

### Alternative 3: Delegates exchange files in the checkout
- **Pros**: no change to the report.
- **Cons**: a session that has ended does not see a new file, and a file from an earlier run can be read as new.
- **Why not**: something must still start or continue the session that gets the message, so the coordinator is needed all the same.
