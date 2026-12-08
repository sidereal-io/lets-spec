---
id: adr-040
date: 2026-12-08
status: accepted
title: 'ADR-040: The backlog provider writes the line that names a work item in a pull request'
description: Architecture decision record (ADR) for having each backlog provider write the whole work item reference, the line a pull request's description holds to name its item, as a required field of the item it reads, which lets and the skills copy unchanged
---

# ADR-040: The backlog provider writes the line that names a work item in a pull request

> Builds on [ADR-025](ADR-025-an-item-key-is-opaque.md): an item is named by an opaque key that only its backlog provider reads, and shown to people by a label the backlog provider writes.

## Context

Every pull request that a lets-go run opens holds one line that names its work item, so the backlog can link the two and later close the item. On GitHub that line is `Closes #<n>`, and GitHub closes the issue when the pull request merges into the default branch. Other backlog providers expect other lines: a closing word that differs, such as `Fixes`, the key with no word at all, or a key form like `AB#123`, and some need data from the backend to write it. The skills reach the backlog only through `lets backlog`, and an adapter there holds only what differs between backends. The project calls this line the work item reference. Lets cannot know every provider's form, and the skills must not guess it.

## Decision

Each backlog provider writes the whole work item reference for each item. It is a required field, `reference`, of the item that the adapter's `readItem` returns, under plugin `apiVersion` 1. `lets backlog item` prints it, and the skills copy it into the pull request's description unchanged. The GitHub provider writes `Closes ` and the item's label. Lets checks a plugin's reference only as one clean line: a string that is not empty, has no white space at either end and holds no line break. It writes no reference of its own and supplies no default.

## Consequences

- Easier: a new backlog provider brings its own line, and the schemas and skills need no change.
- Easier: one source holds the line, so a later job that looks for the item's key on the pull request finds the form its provider wrote.
- Easier: the line comes with the item read the skills already make, with no extra backend call.
- Harder: every plugin must return the field. A plugin written before it fails each command that reads an item, such as `lets backlog item` and `lets backlog waves`, with `backend-failed`, until its author adds it.
- Condition: the field joins `apiVersion` 1 without a new version only because no release has shipped plugin `apiVersion` 1 yet, as ADR-039 records; the latest release, v0.10.0, has no plugin support. If a release ships `apiVersion` 1 before this change, the field needs a new `apiVersion`, as ADR-035 says of any change that breaks a plugin.
- Harder: a provider whose line needs data that `readItem` does not otherwise read pays for that read on every item read, including in commands that never print the line.
- Harder: lets cannot check that the line is right for the backend, only that it is one line. A wrong line reaches the pull request, and the backlog does not link it.

## Alternatives Considered

### Alternative 1: Lets writes the line from the label, with a fixed closing word

- **Pros**: plugins need no change, and the line is the same shape for every provider.
- **Cons**: the closing word is GitHub's. Other providers use another word, or none, or a key form that differs from the label.
- **Why not**: lets would guess another provider's format, and a provider that reads the pull request for the key would miss it.

### Alternative 2: The schema writes the closing word, and the backlog gives only the label

- **Pros**: no new field; the label is already printed.
- **Cons**: a GitHub word stays in the schemas, which every provider's runs follow.
- **Why not**: the schemas would need a branch per provider, which is the knowledge the adapter exists to hold.

### Alternative 3: A separate required adapter method, or a pure function on the provider

- **Pros**: the item shape stays as it is.
- **Cons**: a method adds a backend call for data the item read already has. A pure function of the key and label cannot use backend data. A missing method or function fails every command, not only those that read an item.
- **Why not**: the field keeps one read of an item, and suits a provider whose line needs backend data.

### Alternative 4: The field is optional, and the line is left out when it is absent

- **Pros**: plugins written before the field keep working.
- **Cons**: a pull request from such a plugin's run names no item, and nothing says why.
- **Why not**: every provider must keep its item's key on the pull request, so a missing line is a fault that should surface where the plugin's author sees it.
