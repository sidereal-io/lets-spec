# ADR Review Manifest

- Status: completed
- Review date: 2026-12-08

## Review Summary

One decision in design.md qualifies: D-1, that each backlog provider writes the whole work item reference as a required field of the item it reads. A maintainer reading only the code could move the closing word into lets or the schemas to save plugins a field, and that would break every provider whose line differs from GitHub's. The other decisions do not qualify. D-2 and D-3 live in code and are cheap to change. D-4 to D-8 follow ADR-021 and the specs.

## In-Force ADRs Reviewed

The status of every record in `docs/decisions/` was checked. These in-force records bear on this change:

- [ADR-021: An outside command runs in lets code or in the skill](../../../docs/decisions/ADR-021-where-an-outside-command-runs.md): the skills read the reference through `lets backlog`, and the adapter holds only what differs between backends.
- [ADR-025: A backlog item is named by an opaque key](../../../docs/decisions/ADR-025-an-item-key-is-opaque.md): lets never takes a key apart, so it cannot build a provider's reference from the key.
- [ADR-035: A backlog provider plugin is a module lets imports](../../../docs/decisions/ADR-035-a-backlog-provider-plugin-is-a-module-lets-imports.md): the new field is part of the declaration file plugins are written against.
- [ADR-036: Lets checks what a plugin returns](../../../docs/decisions/ADR-036-lets-checks-what-a-plugin-returns.md): the reference is checked in the same layer as every other field.
- [ADR-037: A plugin may leave out what its backend lacks](../../../docs/decisions/ADR-037-a-plugin-may-leave-out-what-its-backend-lacks.md): the reference is not such a feature, so it is required, not optional.
- [ADR-039: A discovery parent carries a mark its provider stores](../../../docs/decisions/ADR-039-a-discovery-parent-carries-a-mark-its-provider-stores.md): the precedent for a required part of `apiVersion` 1 that each provider writes in its own way.

## New Durable ADRs Created

- [ADR-040: The backlog provider writes the line that names a work item in a pull request](../../../docs/decisions/ADR-040-the-backlog-provider-writes-the-work-item-reference.md)
