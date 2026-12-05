---
id: adr-036
date: 2026-12-02
status: accepted
title: 'ADR-036: Lets checks what a backlog provider plugin returns before its rules use it'
description: Architecture decision record (ADR) for checking a backlog provider plugin's results at run time, at the adapter boundary, rather than trusting its types or checking inside the shared rules
---

# ADR-036: Lets checks what a backlog provider plugin returns before its rules use it

> Builds on [ADR-035](ADR-035-a-backlog-provider-plugin-is-a-module-lets-imports.md), which makes a backlog provider plugin a module that lets imports.

## Context

`lets backlog` keeps its shared rules apart from each backend's adapter: one module decides what is ready, how work ranks, and whether a claim may go ahead, and it trusts what the adapter returns. Those rules depend on the adapter's contract. A claim is won by the lowest claim ID, so IDs must be unique numbers that compare exactly. An item is named by an opaque key, so a key with stray white space names a different item, and a key with a comma splits in two when it is passed back in a list of keys. Whether an item counts as ready depends on the meaning of its `free`, `mine` and `blockers` fields together. A shipped adapter is tested with lets. A plugin is not: a plugin written in JavaScript skips the type check, and even a typed plugin can return data that breaks a rule the types cannot state, such as two claims with one ID.

## Decision

Lets wraps each plugin's adapter, and its `parseKey`, in a checking layer. The layer checks each result's shape, keys, states, claim IDs and the meaning of `blockers` before the shared rules see it. It then builds each result anew from the declared fields only, so a field the plugin adds never reaches the shared rules or the output. A result that fails is the error `backend-failed`, with a message that names the plugin, the method and the fault. The layer also turns what a plugin throws into lets's own errors, by the error's `code` property, because a plugin cannot import lets's error classes. Every error from a write is a failed write, as with a shipped adapter, except a coded error from `complete`, which means its read failed. Shipped providers do not pass through the layer, and the shared rules stay unaware of which adapter they have.

## Consequences

- Easier: a plugin fault stops at the boundary, with a message that says which method broke the contract, before a claim or a ranking acts on bad data.
- Easier: the shared rules keep one simple assumption, that the adapter keeps its contract, for every backend.
- Easier: the plugin contract states each rule once, in the checking layer, and its tests drive each rule through a fake plugin.
- Harder: every contract rule the shared rules rely on must also be a check in the layer. A new rule in the shared code needs a new check, or a plugin can break it unseen.
- Harder: every plugin result is checked, on every call. The cost is small next to a backend read, but it is not zero.
- Harder: a plugin signals an error by convention, a `code` property, which the type check cannot enforce.
- Harder: some rules cannot be checked from one answer, such as whether `claims` saw every claim posted before it. The declaration file states them, and a plugin that breaks one can let two sessions both win a claim.

## Alternatives Considered

### Alternative 1: Trust the types
- **Pros**: no run-time cost, and no second statement of the contract.
- **Cons**: a JavaScript plugin has no type check. A typed plugin can still return two claims with one ID, a key with white space, or `blockers` on a free item.
- **Why not**: a bad claim ID can make two sessions both believe they won a claim. Lets would act on the fault before anyone saw it.

### Alternative 2: Check inside the shared rules
- **Pros**: each check sits beside the rule that needs it.
- **Cons**: the shared rules would need to know which adapter they have, or the shipped adapters would pay for checks their own tests already cover. Each rule would mix backend checking with its own logic.
- **Why not**: the boundary is where untrusted data enters. Checking there keeps the shared rules the same for every backend.
