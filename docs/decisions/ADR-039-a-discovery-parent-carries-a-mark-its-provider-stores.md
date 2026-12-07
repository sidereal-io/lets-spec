---
id: adr-039
date: 2026-12-07
status: accepted
title: 'ADR-039: A discovery parent carries a mark that its backlog provider stores'
description: Architecture decision record (ADR) for recognising a discovery parent by a structured mark that each backlog provider stores in its native way, such as a GitHub label, instead of by a line in the issue's body, and for moving the older, unmarked parents over only with the user's yes
---

# ADR-039: A discovery parent carries a mark that its backlog provider stores

> Builds on [ADR-030](ADR-030-an-empty-epic-is-its-own-discovery-parent.md), which lets an empty epic be its own discovery parent, and on [ADR-038](ADR-038-a-discovery-read-walks-every-issue-not-search.md), which reads the parents by walking every open issue.

## Context

A discovery parent is the open issue where a `lets-shape` discovery run keeps its status line, its `Input:` line and its `Map:` line. Two skills act on the list of parents. `lets-go` and `lets-shape` resume the parent whose `Input:` line names their input, so a missed parent starts a second discovery. And when the user adds a second product, `lets-shape` writes a `Map:` line into every parent that points at the root map, so a wrong entry in the list rewrites an issue that is not a parent.

Until now, a parent was recognised by its body: an issue whose body has a line that starts with `Input:`. An ordinary issue can hold such a line, such as a bug report whose reproduction says `Input: empty file`. Narrower text rules were weighed, such as skipping fenced code blocks or reading only the quote block at the top of the body. Each stays a guess about free text that people and other tools write, and an empty epic keeps its old description word for word under the parent template, where any such line can sit.

## Decision

A discovery parent is an item that carries the discovery-parent mark. Nothing in its body makes it one.

- `lets backlog create --discovery-parent` and `lets backlog edit <i> --discovery-parent` set the mark. Setting it on an item that has it writes nothing. No command removes it. A `create` that finds an existing issue with the same title does not mark it: that issue may be an older parent the user declined to mark, or no parent at all. `lets-shape` marks a found issue with `edit` only when its `Input:` line names the run's input.
- `lets-shape` sets the mark on every parent it writes: the parent it creates at Ingest, and an empty epic that becomes its own parent. The mark stays when Phase 5 turns a parent into one story.
- `lets backlog parents` returns only the open items that carry the mark. The skills still match the `Input:` line to their input, and read the status and `Map:` lines, but only among the marked items.
- Each backlog provider stores the mark in its backend's own way. The GitHub provider uses a `shape-discovery` label, namespaced so it is unlikely to clash with a repository's own labels. It creates the label itself when the repository lacks it, so no setup step has to run again, and never changes a label that exists. A plugin for Linear, Jira Cloud or Beads would use a label, and a plugin for a backlog kept in files a front-matter tag. The mark is a required part of plugin `apiVersion` 1, which no release has shipped yet.

Parents written before the mark existed carry none. The GitHub provider alone also returns them, read-only, as `unmarked`: the open issues without the label whose opening quote block has a `> Input:` line, the shape the old parent template wrote. They are never treated as parents. When `unmarked` is not empty, `lets-shape`, `lets-go` before a shape step, and `lets-setup-backlog`'s check list them and ask the user once whether to mark them. On a yes, each gets `lets backlog edit <i> --discovery-parent`; on a no, they are left alone and not used. A plugin never returns `unmarked`, because no parent of a plugin's backlog predates the mark.

## Consequences

- Easier: an ordinary issue is never resumed or rewritten as a parent, whatever its body says, so a bug report keeps its text.
- Easier: a plugin returns its marked items and needs no rule about issue bodies; lets no longer filters bodies.
- Easier: a person can see and change which issues are parents in the backend's own interface, such as the label on a GitHub issue.
- Harder: a parent that loses its mark, such as a label removed by hand, is no longer found, and a later run on the same input starts a second discovery. The user then adds the mark back with `lets backlog edit <i> --discovery-parent`.
- Harder: on GitHub, a repository that already uses a `shape-discovery` label for something else has those issues listed as parents. The namespaced name makes that unlikely.
- Harder: each repository with older parents needs a one-time yes from the user before those parents are found again. Until then, a run on an older parent's input does not find it.
- Harder: the GitHub provider keeps a text rule, the opening quote block, for `unmarked`. It only proposes issues to the user, and never acts on one without a yes.

## Alternatives Considered

### Alternative 1: An `Input:` line anywhere in the body

- **Pros**: no new write; the parent template already writes the line.
- **Cons**: any issue that holds a line starting with `Input:` is a parent, such as a bug report's reproduction.
- **Why not**: *Add a second product* would write a `Map:` line into such an issue.

### Alternative 2: The `Input:` line outside fenced code, or only in the opening quote block

- **Pros**: no new write, and fewer false matches than Alternative 1.
- **Cons**: still a guess about free text, which people and tools write in shapes the rule does not foresee; an empty epic keeps its old description under the template.
- **Why not**: the user rejected text rules for recognising a parent as brittle. The opening-quote-block rule survives only to propose old parents to the user.

### Alternative 3: Only parents that also have a status line or a `Map:` line

- **Pros**: no new write; an ordinary issue rarely has both lines.
- **Cons**: an older finished parent has neither, so it is never found again; the lines are still free text.
- **Why not**: it trades one guess for another, and drops older parents silently instead of asking.
