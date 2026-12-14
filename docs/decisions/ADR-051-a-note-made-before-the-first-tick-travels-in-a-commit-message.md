---
id: adr-051
date: 2026-12-13
status: accepted
title: "ADR-051: A Deviations Ledger note made before the first tick travels in a commit message"
description: Architecture decision record (ADR) for keeping each Deviations Ledger note that a build makes before its first tick in the message of the commit it belongs to, and copying it into tasks.md with the first commit that ticks a task
---

<!-- Plain language: Help a future maintainer find the decision, understand its constraints and apply its consequences. Explain necessary technical terms. Keep the required fields and headings. -->

# ADR-051: A Deviations Ledger note made before the first tick travels in a commit message

> Builds on [ADR-045](ADR-045-the-contracts-round-records-itself-in-a-commit-trailer.md): the contracts round's record counts only while no later commit changes the plan, and before any task is ticked an edit to `tasks.md` counts as a plan change.

## Context

A change's `tasks.md` ends with a `## Deviations Ledger` section, where
the build records each small departure from the plan. The build can
depart from the plan before it ticks its first task: the contracts round
can rename a type, and the code round can change a test writer's test
because the user approved it, or record that the user chose to leave a
requirement untested.

Before any task is ticked, `lets go records` reads a commit that edits
`tasks.md` as a change to the plan. That voids the contracts round's
record and, with it, the test step's record, so `lets-go` would run both
again: two more sessions, one of them on another model family. Each step
runs in a fresh session, so a note the session only remembers is lost
when the session stops before its first tick.

## Decision

A Deviations Ledger note made before the first tick goes in the message
of the commit it belongs to: a paragraph whose first line is
`Deviations Ledger:` and whose other lines each start `- `, before the
trailer block. That commit changes no line of `tasks.md`. A decision
with no file to change, such as leaving a requirement untested, gets an
empty commit to carry its note. The build's first commit that ticks a
task copies these lines under `## Deviations Ledger`: from the contracts
commit, and from each later commit whose message starts `test:`. After
the first tick, a commit adds its note to `tasks.md` directly. When
`tasks.md` has no `## Deviations Ledger` heading, the notes stay in the
commit messages.

## Consequences

- Easier: an early departure never voids the contracts or test record,
  so no session reruns for a note.
- Easier: the note lives with the change it describes. A reset that drops
  the commit drops its note too, and a later session finds every note
  with `git log`, with no state of its own.
- Easier: one rule serves every producer of an early note, the contracts
  round and the code round alike.
- Harder: the first ticking commit has more to do: read several commit
  messages and copy their notes in order. A session that skips it leaves
  notes only in the history.
- Harder: until the first tick, a reader of `tasks.md` sees none of the
  early notes, and must read the commit messages.
- Harder: an empty commit appears in the history for a decision with no
  file to change.

## Alternatives Considered

### Alternative 1: Write the note to tasks.md at once
- **Pros**: one place for every note, visible from the start.
- **Cons**: an edit to `tasks.md` before the first tick is a plan change.
- **Why not**: it voids the contracts and test records, and `lets-go`
  runs the contracts round and the test step again for a one-line note.

### Alternative 2: Hold the note in the pull request's body
- **Pros**: visible to reviewers in one place, and no edit to `tasks.md`.
- **Cons**: a second store for notes, which every round must keep in
  step with `tasks.md`, and a body edit that can drop another section by
  mistake.
- **Why not**: the note is then separate from its commit. A reset that
  drops the commit leaves a note about a change that no longer exists,
  and each round needs extra rules to move and remove lines.

### Alternative 3: Keep the note in the session until its first tick
- **Pros**: no extra commit, no copying.
- **Cons**: the note exists only in one session's memory.
- **Why not**: a session that stops before its first tick, for example
  to ask the user a question, loses the note, and the next session
  cannot find it.
