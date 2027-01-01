---
id: adr-061
date: 2026-12-30
status: accepted
title: "ADR-061: lets go epic moves a stacked pull request's base itself"
description: Architecture decision record (ADR) for letting lets go epic edit a stacked pull request's base to the default branch once its blocker merged, instead of handing the edit to the agent
---

# ADR-061: lets go epic moves a stacked pull request's base itself

> Builds on [ADR-060](ADR-060-lets-go-epic-keeps-an-epic-runs-record-and-rebuilds-it-at-each-start.md): `lets go epic` keeps an epic run's record, and a later change can move more of the epic run into it.

## Context

In an epic run, a story with an open blocker can stack: its branch
starts from the blocker's branch, and its pull request targets that
branch. When the blocker's pull request merges into the default branch,
the stacked pull request must target the default branch instead. Only
its base changes; nothing is rebased. Before this decision,
`lets go epic` changed nothing on GitHub. It listed the pull requests
to move, and the agent ran `gh pr edit` and then a settle call for each
one; a second copy of the same edit was in the skill's text for a
resumed story. The command could not go on until the agent reported
each move, so the record had a state, "a base to move", that only the
agent could end. No test checked the agent's edits.

## Decision

`lets go epic` edits a stacked pull request's base itself, with
`gh pr edit <pr> --base <default>`, in the call that finds that the pull
request of its base branch merged into the default branch: `start` for
a story whose pull request is ready, and `stack` for the story the epic
run just picked. This is the only change the command makes on a pull
request, and it makes no change on the backlog. A failed edit gives
the story a `stopped: <gh error>` line in the same call, and the call
exits 0.

## Consequences

- Easier: one function makes every base move, and a test checks the
  edit, its line and the record together.
- Easier: the record has no state that waits for the agent, so `next`
  needs no rule that refuses to run before the agent acts.
- Easier: the skill has no `gh pr edit` and no loop over the moves.
- Harder: the command is no longer read-only on GitHub. A reader who
  adds a write must keep the rule that the base is the only change, and
  that it moves only to the default branch.
- Harder: `lets go epic` needs the right to edit pull requests. When
  the token lacks it, the story stops with gh's error, as it did when
  the agent made the edit.

## Alternatives Considered

### Alternative 1: A separate call, `lets go epic move-bases`, that makes the edits that `start` lists
- **Pros**: `start` stays read-only; the edit is still in `lets` code and a test can check it.
- **Cons**: the skill keeps one more call after `start`, and the record keeps the state "a base to move" between the two calls.
- **Why not**: the extra call does nothing that `start` cannot do in the same read, and the state between the calls is what made `next` refuse to run.

### Alternative 2: Keep the edit in the skill
- **Pros**: the command family stays read-only on GitHub.
- **Cons**: two copies of the edit stay in the skill, no test checks them, and the record waits for the agent.
- **Why not**: moving fixed sequences out of the skill, into code that a test checks, is the reason the command exists.

### Alternative 3: A command outside `lets go epic`
- **Pros**: the epic record command stays read-only.
- **Cons**: the skill keeps its loop and a settle call for each move, and the new command must read the same pull requests again.
- **Why not**: the epic run's record is where the story's line is given, and the move decides that line.
