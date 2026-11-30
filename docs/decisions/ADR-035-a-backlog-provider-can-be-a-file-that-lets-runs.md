---
id: adr-035
date: 2026-11-30
status: accepted
title: 'ADR-035: A backlog provider can be a file of commands and output paths that lets runs itself'
description: Architecture decision record (ADR) for adding a backlog provider from outside lets as a YAML file that names a command and an output mapping for each adapter primitive, which lets runs and reads with no agent in between
---

# ADR-035: A backlog provider can be a file of commands and output paths that lets runs itself

> Builds on [ADR-021](ADR-021-where-an-outside-command-runs.md): backlog calls run in lets code through an adapter, lets runs every command itself with no agent between them, and how an adapter could come from outside lets was left open.

## Context

`lets backlog` works through an adapter with 12 primitives: six reads, such as listing the candidates and reading one item, and six writes, such as assigning an item and setting its status. The shared rules for what is ready, how work ranks and how a claim checks for another owner sit outside every adapter. Each adapter is code built into lets, so a team whose backlog is not GitHub cannot use `lets backlog` until someone writes an adapter in lets and lets releases it. Any way to add one from outside must keep lets as the one that runs the backend's commands, so that lets sees each write's own result. It must not need a protocol, packaging or a conformance kit that the project would have to keep in step across releases. The project dropped that design twice, for delegation resolvers and for backlogs.

## Decision

A backlog provider can be a **backlog provider file**: a YAML file, with its own `version`, that gives each of the 12 adapter primitives a command, as a list of arguments with placeholders such as `{key}`, and gives each read a mapping from the fields lets needs to paths in the command's JSON output, such as `fields.priority.name`. The lets config selects it with `backlog.provider: config` and `backlog.file`. lets checks the whole file when it loads it, runs each command itself with no shell, reads the exit code and the paths itself, and builds an ordinary adapter from the results. Exit 0 is success and every other exit is a failure. Any other outcome travels in the command's JSON output, never in an exit code, because a wrapped tool's own exit codes would collide with it: a read that names an item says at a `found` path whether the item exists, and `complete` prints whether it completed the item, found it done already, found no such item, or could not read it and wrote nothing. At the 60-second limit, lets stops the command and every process it started: its whole process group on Linux and macOS, and its process tree on Windows, where a child whose parent has exited cannot be reached. A field lets cannot read by path, because it must be computed, such as whether an item is free, must be printed by the command, which may be a script the team writes.

## Consequences

- Easier: a team adds a backlog provider with no change to lets and no release. One file, and often a short script, is enough.
- Easier: lets still runs every command and sees every result, so a failed or timed-out write is reported as it happened, exactly as for the built-in GitHub adapter. The shared rules apply unchanged.
- Easier: a backlog provider file is a fixed shape that lets checks before running anything, so a mistake names the file and the key at fault, not a stack trace halfway through a claim.
- Easier: the tests can run a backlog provider file against stand-in commands, as they run the GitHub adapter against a stand-in `gh`.
- Harder: version 1 of the file format is a public contract. Teams write it by hand, so a change to the primitive names, the placeholders, the path syntax or the outcomes a command reports needs a new version and a migration.
- Harder: the adapter interface is now visible outside lets. A new primitive or a changed result shape breaks every backlog provider file, not only code inside lets.
- Harder: a repository's lets config, which may set every key the user's lets config may set, can now make every clone run the commands its file names. That is the same trust as running the repository's tests, and nobody reviews it for each person.
- Harder: paths cannot compute. A backend whose output does not hold a field directly needs a script, and the script's logic is the team's to keep working.
- Harder: a command that needs to report more than success or failure must print JSON, so a backend's own command line that prints something else needs a script for that primitive.

## Alternatives Considered

### Alternative 1: A local module that implements the adapter interface
- **Pros**: the full power of code, and no format to design.
- **Cons**: lets would load and run outside code inside its own process, tied to its TypeScript types and its Node version. The bundle has no stable module interface, so every release could break every module.
- **Why not**: it makes lets's internal types a public API with no way to check a module before running it, and a fault would surface as a crash, not as an error that names the file and the key.

### Alternative 2: A separately installed adapter program that speaks a versioned JSON protocol
- **Pros**: authors can write an adapter in any language, as one program, and release it on their own schedule.
- **Cons**: it needs a protocol, process supervision, packaging and a conformance kit, kept in step across releases.
- **Why not**: the project has already rejected this design twice over those costs. A backlog provider file gets most of the reach, any command in any language, with a contract small enough to check when it loads.

### Alternative 3: A provider definition that an agent runs
- **Pros**: the definition can describe any tool in prose, with no output format to match.
- **Cons**: lets cannot know what the agent ran, only what it was told, so routine writes such as a claim must stop and ask the user.
- **Why not**: ADR-021 already rejected an agent between lets and the commands for backlogs, and this decision keeps that rule.

### Alternative 4: jq filters for the output mapping
- **Pros**: one filter can reshape almost any JSON, and compute fields such as `free`.
- **Cons**: every user needs jq installed, and an error inside a filter cannot be named by the field it was meant to produce.
- **Why not**: a script beside the file can compute what paths cannot, with no new dependency for lets. Paths keep the file simple and its errors specific.

### Alternative 5: No mapping: each command prints exactly the JSON shape lets expects
- **Pros**: the smallest format, and nothing for lets to map.
- **Cons**: every primitive needs a wrapper script, even where the backend's own command line already prints the data under other names.
- **Why not**: a mapping lets a file call a backend's command line directly wherever one call is enough, and keeps scripts for the primitives that need them.
