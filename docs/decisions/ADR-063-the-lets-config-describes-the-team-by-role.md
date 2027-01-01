---
id: adr-063
date: 2026-12-31
status: accepted
title: "ADR-063: The lets config describes the team by role, in a section of its own"
description: Architecture decision record (ADR) for one team section in the lets config that holds, for each role of a known set and as a default, a selection text for the session that starts a delegate and an instructions text for the delegate itself
---

# ADR-063: The lets config describes the team by role, in a section of its own

> Supersedes part of [ADR-033](ADR-033-each-guidance-key-names-the-step-it-steers.md): guidance no longer sits at `delegate.<key>.guidance`, and the config is `version: 5`. Its rule that each key names the step it steers no longer holds either: each key names a role. A review step's own session still gets the guidance of `plan` or `build`, because that is its role.

## Context

The operator is the person who writes the lets config: the user's file, the repository's file, or both. A role is a kind of work that `lets` knows, such as `plan`, `test` or `review-build`. Each assignment, the work that one delegate gets, has one role. The role decides which guidance the delegate gets, and if its session can change files. A role is not a member of the team. The config held one prose text for each role, `delegate.<role>.guidance`, which an agent reads to rank and filter the models for a session. Nothing reached the session itself, so the operator could choose who does the work, but not say how to do it. A text that was true for every role had to be written once for each. The texts sat under `delegate` beside `resolvers`, which says how a session starts. More settings for each role are expected, such as an effort or model ranks that code can read. The keys are a contract with every user's file and with every repository that commits one, so each change to them breaks all of those files once.

## Decision

The lets config has a top-level section, `team`. `team.roles.<role>` holds the guidance for one role. `lets` holds the known set of roles and refuses any other key there. The set is a list to choose from, not a fixed team. In this decision, it is the seven `--for` values of `lets delegate step`. A step has no guidance of its own: its session gets the guidance of its role. The guidance has two kinds. `selection` steers which delegate is started, and the session that starts it reads the text before the start. `instructions` tells the delegate how to do its work, and goes into its prompt. `team.default` can hold both kinds, for each role that has none of its own.

For each kind, one text applies: the text of the role, else the text of `team.default`, else none. `lets` never joins two texts. It merges the user's file and the repository's file first, and then finds the text. Where `lets` prints a text, it also prints its source: the role, the default or none. A selection from `team.default` has the same force as a selection of the role, so it ranks before the rule that prefers a model from another family.

`delegate` keeps only `resolvers`. The config becomes `version: 5`. `lets` refuses every other version with one plain message, and has no code that knows an older format.

## Consequences

- Easier: the operator reads one section to see the whole team, and each role has one entry.
- Easier: the operator writes a text once for all roles, and an agent reads one text, with no order to weigh between two.
- Easier: a new setting for a role, or for the whole team, is a new key with no new version. An older `lets` ignores a key that it does not know.
- Easier: the name of a role is the `--for` value, so `lets` holds no table from one to the other.
- Easier: the reader of the config stays small, because it knows one format.
- Harder: a rule in `team.default`, such as `Never use gemini.`, does not reach a role with its own text. The operator must write it there too.
- Harder: a preference in `team.default.selection` also reaches the reviewers and the test writer. A model from the author's family can then review the work, unless the operator writes a selection for those roles.
- Harder: every config file must change once, by hand. The message names the version and not the keys to move.
- Harder: all repositories of one user read the same user's file. When it changes to version 5, a repository that pins an older `lets` stops until its pin is updated.
- Harder: a text that stays under an old key in a version 5 file is ignored with no message, as any unknown key is. `lets go team` prints the source of each text, so the operator can see that it was not read.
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

### Alternative 3: A text for the whole team that applies beside the text of the role
- **Pros**: a rule for the whole team reaches every role, with no copy.
- **Cons**: two texts apply at the same time, so an agent needs an order between them, and must decide where they disagree.
- **Why not**: with one text, the operator can read exactly what a role gets. A copied line in a few roles costs less than a rule on how to weigh two texts.

### Alternative 4: A roster of named members
- **Pros**: the config can describe a team of any shape, with two members in one role.
- **Cons**: it fixes the team before the goal is known.
- **Why not**: the coordinator forms the team to fit each goal. The operator guides that choice and does not make it.

### Alternative 5: Read version 4 too, or name each key to move
- **Pros**: files keep working, or the message says exactly what to change, as it did for the version before.
- **Cons**: code and tests for a format that nobody should write any more, for as long as nobody dares to delete them.
- **Why not**: few files exist, and the change to each is a few lines that the README shows.
