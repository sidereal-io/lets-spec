---
id: adr-038
date: 2026-12-07
status: accepted
title: 'ADR-038: A discovery read walks every issue, not the backend''s search'
description: Architecture decision record (ADR) for reading the discovery parents, the older unmarked parents and the whole backlog through the repository's own issue list, walked page by page and failing when the walk cannot be shown complete, instead of through GitHub's issue search
---

# ADR-038: A discovery read walks every issue, not the backend's search

## Context

`lets-shape` and `lets-go` decide whether a discovery of an input already exists by listing the open discovery parents: the open issues that carry the discovery-parent mark, as [ADR-039](ADR-039-a-discovery-parent-carries-a-mark-its-provider-stores.md) says. If that list misses a parent, the run starts a second discovery for the same input, with a second parent issue and a second set of stories. The same holds for the read of the whole backlog that `lets-shape` makes before it cuts stories: a missed issue becomes a duplicate story. The skills used to run these reads as GitHub issue searches with a limit of 500, or 30 when no limit was given. GitHub's issue search has three gaps for this use. It returns at most 1,000 results. `gh issue list --search` reports no total, so lets cannot tell a full answer from a cut one. And the search index lags: an issue created a moment before can be missing, so a parent that Ingest just wrote can be missed by the next session.

## Decision

`lets backlog parents`, `lets backlog unmarked` and `lets backlog list` read through GraphQL's `repository.issues` connection, ordered by creation date, never through search. `parents` asks that connection for the open issues with the `lets-shape-discovery` label: the label filter belongs to the issue list itself, so it has neither search's cap nor its lag, and the read holds only the parents. `unmarked` walks every open issue, to find the older parents that ADR-039 lets `lets-setup-backlog` offer to mark. `list` walks every issue, open and closed. Each read fails with `backend-failed` unless every page says whether another follows and the last says that none does. No read has a limit on the number of issues. `list` prints its issues in pages of 100, and each page is cut from a whole read of its own: the next page starts after the last key the caller read, in the order the backlog provider gives its own keys, so an issue deleted between two pages takes only itself out of the read. The plugin contract asks the same of every backlog provider: `listParents` and `listIssues` throw `backend-failed` when they cannot show they read every issue.

## Consequences

- Easier: a parent written a moment before is always listed, so a quick resume never starts a second discovery.
- Easier: a repository with any number of issues gets a whole answer or an error, never a silent cut.
- Easier: `parents`, which every `lets-shape` and `lets-go` run makes, grows with the number of parents, not with the repository.
- Harder: `unmarked` fetches every open issue's body, and `list` every issue's body, so they grow with the repository. Only `lets-setup-backlog` runs `unmarked`, and `lets-shape` runs `list` before it cuts stories. lets gives these reads a longer timeout, and a repository past the output limit gets an error until a later change adds a narrower read.
- Harder: an issue whose state or mark changes while the walk runs is read as it was when its page was read. No read can see a change made after it, however it pages.
- Harder: a reader of `github.ts` may see a cheaper search and want to switch to it. This record says why not.

## Alternatives Considered

### Alternative 1: GitHub issue search with a higher limit

- **Pros**: one short command; GitHub filters on the server, so the answer is small.
- **Cons**: at most 1,000 results; no total to check against; a new issue can be missing for a while.
- **Why not**: lets cannot show the answer is whole, and the index lag misses the very parent a resumed run looks for.

### Alternative 2: GraphQL search with `issueCount`

- **Pros**: pages with a total, so lets could check the count; GitHub filters on the server.
- **Cons**: the same 1,000-result cap and the same index lag.
- **Why not**: the count proves only that the search was read whole, not that the search saw every issue.

### Alternative 3: Walk every open issue for `parents` too

- **Pros**: one walk serves `parents` and the older, unmarked parents, so each run could offer to mark them.
- **Cons**: every `lets-shape` and `lets-go` run reads every open issue's body, for a question that matters once per repository.
- **Why not**: the label filter answers `parents` exactly, and the user kept the marking offer in `lets-setup-backlog` alone.
