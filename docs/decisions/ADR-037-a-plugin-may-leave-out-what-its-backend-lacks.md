---
id: adr-037
date: 2026-12-05
status: accepted
title: 'ADR-037: A backlog provider plugin may leave out what its backend lacks, and lets answers unsupported'
description: Architecture decision record (ADR) for optional adapter methods in the backlog provider plugin contract, the error unsupported that lets returns when a plugin lacks one, and how the skills carry on without it
---

# ADR-037: A backlog provider plugin may leave out what its backend lacks, and lets answers unsupported

> Builds on [ADR-035](ADR-035-a-backlog-provider-plugin-is-a-module-lets-imports.md), which makes a backlog provider plugin a module that lets imports, against a versioned interface.

## Context

A backlog provider plugin implements an adapter: the methods lets calls to read and change a backend. Until now every method was required, and lets refused a plugin whose adapter lacked one. Some features of a backlog belong to some backends only. Issue comments are one: GitHub has them, but a backlog kept in files in the repository has no real comments. The skills use comments for one safeguard: `lets-go` stops on an issue with a comment that `lets-shape` has not read, and `lets-shape` posts a reply that marks the thread as read. A required method would force such a plugin to fake a feature, or keep it from being written at all. The interface is public, so a method that a later version makes required breaks every plugin written before it.

## Decision

An adapter method for a feature that some backends lack is optional, within the same `apiVersion`. The first are the comment methods: `readThread` reads an issue's comment thread, and `postComment` posts a comment. A plugin gives both or neither, because a thread a plugin can read but never mark as read would stop `lets-go` on that issue on every run. When a plugin lacks the method a command needs, `lets backlog` returns the error `unsupported`, whose message names the plugin and the method, and writes nothing. A plugin cannot throw `unsupported` itself: lets decides it from the missing method alone. The skills read `unsupported` from the thread read as an issue with no comments and carry on.

## Consequences

- Easier: a team can write a plugin for a backend without comments, and run every other command through it, with no fake comment store.
- Easier: adding an optional method keeps `apiVersion` 1, so a plugin written before the method existed still loads.
- Easier: an agent tells "this backend has no such feature" apart from "the backend failed" by the error value, and each skill decides what that means for its own rule.
- Harder: each optional feature needs a rule in every skill that uses it, saying how to carry on without it. Without comments, a story's thread cannot stop `lets-go`, so comments on such a backend are never read.
- Harder: lets must check each optional method twice: that it is a function when present, and, for a pair such as the comment methods, that both are there or neither.
- Harder: making an optional method required later breaks the plugins that left it out, so it needs a new `apiVersion`.

## Alternatives Considered

### Alternative 1: Required methods
- **Pros**: one rule for every method, and the shared code never meets an adapter without one.
- **Cons**: a plugin for a backend without comments must return an empty thread and drop every post, which hides the missing feature from the user and the agent.
- **Why not**: a dropped post would look like a reply that landed, and a backend that has comments but answers empty would look the same as one that has none.

### Alternative 2: A new apiVersion that adds the methods
- **Pros**: the version names exactly what a plugin implements.
- **Cons**: every plugin must move to the new version to keep working with a new lets, even one that will never have comments. Each later feature that some backends lack would need yet another version.
- **Why not**: the version would split plugins by features their backends may not have, rather than by a contract change that breaks them.

### Alternative 3: The existing error backend-failed
- **Pros**: no new error value for the skills and for plugin authors to learn.
- **Cons**: `backend-failed` means the backend could not answer this time, and the skills stop on it.
- **Why not**: a skill could not tell a missing feature from an outage, so a backend without comments could never get a story past `lets-go`'s thread check.
