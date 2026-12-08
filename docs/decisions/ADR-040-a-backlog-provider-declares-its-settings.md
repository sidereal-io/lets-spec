---
id: adr-040
date: 2026-12-08
status: accepted
title: 'ADR-040: A backlog provider declares its settings, and the lets config sets them under its name'
description: Architecture decision record (ADR) for how a backlog provider, shipped or plugin, gets its settings, with lets declaring, layering, checking and passing them to create
---

# ADR-040: A backlog provider declares its settings, and the lets config sets them under its name

> Builds on [ADR-035](ADR-035-a-backlog-provider-plugin-is-a-module-lets-imports.md): a backlog provider that lets does not ship is a JavaScript module whose default export lets imports and checks, against a versioned interface.

## Context

A backlog provider needs settings to reach its backend: a server address, a project key, a page size, a token. A backlog provider plugin gets only a way to run commands and the folder lets runs in, so without help every plugin would read its own config file, with its own format and its own checks. The lets config already has two layers, the user's file and the repository's `.lets/config.yaml`, which merge leaf by leaf with the repository's value winning. A plugin is named in the lets config by a path or an npm package name, such as `./jira.mjs` or `@acme/lets-jira`, and neither makes a good YAML key. Whatever shape the settings take becomes part of the public plugin interface and of every repository's committed config, so it is costly to change.

## Decision

A backlog provider declares its settings in code: for each key, a type (`string`, `boolean`, `integer` or `secret`) and an optional default. A setting with no default is required. A plugin declares them in an optional `settings` field of its `apiVersion` 1 export, beside a short `name` such as `jira`. A plugin must give the `name` when it declares any setting, and lets refuses `provider` and any shipped provider's name. lets reads `name` only when the export has a `settings` field, so a plugin written before this decision keeps working whatever its `name` holds. The lets config overrides a setting at `backlog.<name>.<key>`, in either file, layered as every other key is. lets checks the values against the declared types, and passes the settings in effect to the provider's `create` only. It checks them, and can print them, without calling the backend.

## Consequences

- Easier: a plugin author writes no config code. lets reads, layers, checks and reports the settings, and names the file behind each bad value.
- Easier: a team commits the shared settings in `.lets/config.yaml`, and a person's own file supplies the keys the repository leaves unset, as it already does for other settings.
- Easier: `lets backlog settings` shows each setting in effect and where it came from, for every provider alike, so a maintainer can debug a setup without the backend.
- Easier: almost every existing plugin keeps working, because both fields are optional, `name` is read only beside `settings`, and `create`'s new third parameter is optional in the declaration file, though lets always passes it.
- Harder: four kinds of plugin break. Two must rename a field: one whose export already holds a field of its own named `settings`, which lets now checks as a declaration, and one typed against the declaration file whose `name` is not a string. The third must move a parameter: one whose `create` takes an optional third parameter of its own, such as `create(io, cwd, board = 'OPS')`, which now gets the settings, `{}` when it declares none, in place of its default, and no longer type-checks. The fourth must drop a check: one whose `create` checks that it got exactly two arguments, such as `arguments.length === 2`, which fails now that lets always passes three. Passing the settings only to a plugin that declares `settings` would keep the third and fourth kinds running, but the third would still not type-check, and GitHub and plugins would get two different calls.
- Harder: this decision departs from ADR-035's rule that a change that breaks a plugin needs a new `apiVersion`. `apiVersion` stays `1`, because each break is a small edit, a rename, a move or a dropped check, in a rare plugin, while version 2 would make every plugin change its version, and lets support two versions, for fields every other plugin can ignore. A later change that breaks a plugin in a way an author cannot fix with such an edit still needs a new `apiVersion`.
- Harder: the plugin's `name` becomes a key in committed config files. A plugin that renames itself breaks every config that sets its settings.
- Harder: lets owns the type system for settings. A provider that needs a list, an enum or a range must take a `string` and check it in `create`, until lets adds a type.
- Harder: a later lets setting directly under `backlog` must avoid every name a plugin could take. Only `provider` is reserved today.
- Harder: `parseKey` and `compareKeys` get no settings, so a key's form cannot depend on a setting, such as a project prefix.

## Alternatives Considered

### Alternative 1: Each plugin reads its own config
- **Pros**: lets adds nothing to the interface, and a plugin can use any format it likes.
- **Cons**: every plugin reinvents the layering of the user's file and the repository's file, its error messages, and the way to show the settings in effect. A team with two plugins learns two formats.
- **Why not**: the layering already exists in lets, and the settings belong beside `backlog.provider`, in the files a maintainer already edits.

### Alternative 2: One `backlog.settings` section, whichever provider is in effect
- **Pros**: no `name` to declare or reserve, and no key derived from a path.
- **Cons**: settings written for one provider stay in force when the provider changes, and a person who uses two providers in two repositories cannot keep both sets in their own file.
- **Why not**: settings that belong to one backend must not silently reach another.

### Alternative 3: The value of `backlog.provider` as the key
- **Pros**: nothing new for a plugin to declare.
- **Cons**: keys such as `./jira.mjs` or `@acme/lets-jira` need quoting in YAML, change when the plugin moves, and cannot be shown as a dotted key such as `backlog.jira.url`.
- **Why not**: a path or a package name is how lets finds the module, not a name a person should type in every setting.

### Alternative 4: A new `apiVersion` 2 that requires the fields
- **Pros**: one shape for every plugin, with no optional fields.
- **Cons**: every existing plugin breaks, or lets must support two versions for an addition that changes nothing for them.
- **Why not**: the fields are additions that almost every plugin can ignore. The four kinds of plugin that break fix it with a rename, a move or a dropped check, which costs less than a version change for every plugin.
