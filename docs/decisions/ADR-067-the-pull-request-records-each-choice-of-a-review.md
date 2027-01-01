---
id: adr-067
date: 2026-12-31
status: accepted
title: 'ADR-067: The pull request records each choice of a review, and a choice stands until the change touches more'
description: Architecture decision record (ADR) for keeping the coordinator's choice to run or omit a review as a line with a commit in a Check choices section of the pull request description, which lets writes and reads, and for when that choice no longer stands
---

# ADR-067: The pull request records each choice of a review, and a choice stands until the change touches more

> Builds on [ADR-019](ADR-019-reviews-record-in-the-pull-request.md): both reviews record in the pull request description, each in a section of its own. This record adds the choice that comes before a review.

## Context

The coordinator, the `lets-go` session that the user starts, decides for each change if the plan review and the code review run or are omitted. A review that ran leaves a section in the pull request. A review that was omitted leaves nothing, so the user who merges cannot tell an omitted review from a forgotten one. A new run has the same problem: it reads where a change stands from Git and GitHub, and without a record it chooses again, or stops because a review is missing. And a choice can become wrong: a review that was omitted for a version bump is needed when code follows.

## Decision

Each choice is one line in the section **Check choices** of the pull request description. The line names the review, says `run` or `omitted`, and holds the commit that the choice was made for and the reason. `lets go choose-check` writes the line, and `lets go records` reads it. A choice stands until a commit after its own touches a path that the review covers. A fix that a review asked for does not count, and nor does an archive commit with its exact revert. When a choice no longer stands, the coordinator chooses again, and the new line replaces the old one. A line for an omitted review takes the place of that review's section wherever `lets go records` checks that the records agree.

## Consequences

- Easier: the user sees what ran, what was omitted and why, in the place where they decide on the merge.
- Easier: a run on another machine goes on with the same choice, because the record needs no local file.
- Easier: one program writes and reads the line, so its form cannot drift.
- Harder: the form of the line is a contract. A later release must still read the lines of open pull requests.
- Harder: the section holds only the last choice for each review. An earlier one is in the edit history of the description.
- Harder: a rebase changes the commits, so each choice no longer stands and the coordinator chooses again.
- Harder: a person who can edit the description can omit a review by hand, as they can write a verdict by hand today.

## Alternatives Considered

### Alternative 1: Keep the choice in the local assignment record
- **Pros**: `lets` already writes that file, and no call to GitHub is needed.
- **Cons**: the file stays in one checkout, and a finished run closes it.
- **Why not**: the user who merges never sees it, and a run on another machine cannot read it.

### Alternative 2: Put the choice in a commit trailer
- **Pros**: the choice travels with the branch, and Git dates it.
- **Cons**: an omitted review has no commit to carry the trailer, so the choice would need an empty commit.
- **Why not**: a person who reads the pull request does not see a trailer, and a rebase or a squash can drop an empty commit.

### Alternative 3: Write an omitted review into the **Plan review** or the **Code review** section
- **Pros**: no new section, and one place for each review.
- **Cons**: the review skills own those sections and replace them, and `lets go records` reads a commit and a verdict there.
- **Why not**: an omitted second review would overwrite the record of the first one, which did run.
