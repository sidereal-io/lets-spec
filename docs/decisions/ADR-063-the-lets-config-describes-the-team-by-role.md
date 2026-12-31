---
id: adr-063
date: 2026-12-31
status: accepted
title: "ADR-063: The lets config describes the team by role, in a section of its own"
description: Architecture decision record (ADR) for one team section in the lets config that holds, for each role, a selection text for the session that starts a delegate and an instructions text for the delegate itself
---

# ADR-063: The lets config describes the team by role, in a section of its own

> Supersedes part of [ADR-033](ADR-033-each-guidance-key-names-the-step-it-steers.md): guidance no longer sits at `delegate.<key>.guidance`, and the config is `version: 5`. Its rule that each key names the step it steers still holds, and so does the rule that a review step's own session takes the entry of the plan or build step.

## Context

The operator is the person who writes the lets config: the user's file, the repository's file, or both. A role is what a session is for, the `--for` value of `lets delegate step`, such as `build` or `review-plan`. The config held one prose text for each role, `delegate.<role>.guidance`, which an agent reads to rank and filter the models for a session. Nothing reached the session itself, so the operator could choose who does the work, but not say how to do it. Nothing guided the team as a whole. The texts sat under `delegate` beside `resolvers`, which says how a session starts. More settings for each role are expected, such as an effort or model ranks that code can read. The keys are a contract with every user's file and with every repository that commits one, so each change to them breaks all of those files once.

## Decision

The lets config has a top-level section, `team`. `team.roles.<role>` holds what is true for one role, and `team` itself holds what is true for the whole team. The guidance has two kinds. `selection` steers which delegate is started, and the session that starts it reads the text before the start. `instructions` tells the delegate how to do its work, and goes into its prompt. The whole team can have a selection, but no instructions. `delegate` keeps only `resolvers`. The config becomes `version: 5`. `lets` refuses every other version with one plain message, and has no code that knows an older format.

## Consequences

- Easier: the operator reads one section to see the whole team, and each role has one entry.
- Easier: a new setting for a role, or for the whole team, is a new key with no new version. An older `lets` ignores a key that it does not know.
- Easier: the name of a role is the `--for` value, so `lets` holds no table from one to the other.
- Easier: the reader of the config stays small, because it knows one format.
- Harder: every config file must change once, by hand. The message names the version and not the keys to move.
- Harder: all repositories of one user read the same user's file. When it changes to version 5, a repository that pins an older `lets` stops until its pin is updated.
- Harder: a text that stays under an old key in a version 5 file is ignored with no message, as any unknown key is. `lets go team` prints what `lets` read.
- Harder: `lets` knows a fixed set of roles and refuses any other key under `team.roles`. A role that the operator defines needs a change to `lets`. When a later `lets` adds a role, a user's file that names it stops each repository that pins an older `lets`, as a new version does.

## Alternatives Considered

### Alternative 1: Keep the entries under `delegate`, with two keys in place of `guidance`
- **Pros**: fewer keys move.
- **Cons**: the team stays mixed with the resolvers, and an entry for the whole team looks like one more role.
- **Why not**: each file must change once in both cases, so the saving is small, and the config would still not read as a description of a team.

### Alternative 2: One text for the whole team
- **Pros**: the shortest config, and the operator writes in free prose.
- **Cons**: an agent must find the part for its role, and a setting that code reads, such as an effort for one role, has no place.
- **Why not**: the settings that are expected next are for one role each, so they would need a second change of the format.

### Alternative 3: A roster of named members
- **Pros**: the config can describe a team of any shape, with two members in one role.
- **Cons**: it fixes the team before the goal is known.
- **Why not**: the coordinator forms the team to fit each goal. The operator guides that choice and does not make it.

### Alternative 4: Read version 4 too, or name each key to move
- **Pros**: files keep working, or the message says exactly what to change, as it did for the version before.
- **Cons**: code and tests for a format that nobody should write any more, for as long as nobody dares to delete them.
- **Why not**: few files exist, and the change to each is a few lines that the README shows.
