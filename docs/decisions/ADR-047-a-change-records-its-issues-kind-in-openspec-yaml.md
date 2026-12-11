---
id: adr-047
date: 2026-12-10
status: accepted
title: "ADR-047: A change records its issue's Kind in its .openspec.yaml"
description: Architecture decision record (ADR) for writing the backlog issue's Kind into the change's .openspec.yaml as issue_kind at the plan step, so that lets go records and the test writer read it from the branch, never from the backlog
---

<!-- Plain language: Help a future maintainer find the decision, understand its constraints and apply its consequences. Explain necessary technical terms. Keep the required fields and headings. -->

# ADR-047: A change records its issue's Kind in its .openspec.yaml

## Context

Each backlog issue has a Kind, such as Story, Bug or Chore, which
`lets backlog item` prints in its `kind` field. A change whose issue is
a Bug gets a test step that reproduces the bug before the fix, so two
readers must know the Kind: `lets go records`, which decides whether
the test step is due, and the test writer, who writes the reproduction.

`lets go records` reads only Git and the pull request, so every run of
it gives the same answer for the same branch. The test writer may read
only the specs, the contracts, the tests, and the change's
`.openspec.yaml`, never the change's other planning files. OpenSpec
creates `.openspec.yaml` for each change and ignores keys it does not
know.

## Decision

The plan step writes the issue's Kind into the change's
`.openspec.yaml` as one line, `issue_kind: <Kind>`, with the Kind as
`lets backlog item` prints it, such as `issue_kind: Bug`. It commits
the line with `brainstorm.md`. Every reader takes the Kind from that
line in the tree of `HEAD`, read line by line, not as YAML, and never
from the backlog. Only `issue_kind: Bug` changes a rule.

## Consequences

- Easier: `lets go records` stays a read of Git and the pull request.
  It needs no backlog call, works offline, and gives the same answer
  on every run.
- Easier: the test writer reads a file it may already read, so its
  read limits do not grow.
- Easier: the Kind a change was planned with stays with its branch,
  even if someone changes the issue's Kind later.
- Harder: a change planned before this rule has no `issue_kind` line,
  so it gets no reproduction unless someone adds the line by hand.
- Harder: an edit to the line is a plan change, as for any file in the
  change's folder. It voids the contracts round's record and the test
  step's record, so those steps run again.
- Harder: OpenSpec owns the file's format. If it ever rejects unknown
  keys, or adds its own `issue_kind`, the rule must move. A
  compatibility test runs OpenSpec on a change with the line, so an
  upgrade that breaks it fails a test.

## Alternatives Considered

### Alternative 1: Read the Kind from the backlog when needed
- **Pros**: no new key in OpenSpec's file, and changes planned before
  this rule get a reproduction too.
- **Cons**: `lets go records` would need the network and a backlog
  provider, and its answer would change when someone edits the issue.
- **Why not**: the records must come from the branch, so that a run
  can resume from any checkout with the same result.

### Alternative 2: A line in `proposal.md` or `brainstorm.md`
- **Pros**: people read those files, so the Kind would be visible.
- **Cons**: `lets-minimal` has no `proposal.md`, and the test writer
  must never read either file, because they say how the plan means to
  build the change.
- **Why not**: the test writer could not see the line it needs.

### Alternative 3: The key `kind`
- **Pros**: shorter, and matches the backlog field's name.
- **Cons**: a plain `kind` is a likely name for a key that OpenSpec
  could add to its own file later, with another meaning.
- **Why not**: `issue_kind` says whose Kind it is, and is less likely
  to collide.
