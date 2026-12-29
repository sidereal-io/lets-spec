---
id: adr-057
date: 2026-12-28
status: accepted
title: 'ADR-057: lets go records holds the order of the steps, and lets-go holds no step table'
description: Architecture decision record (ADR) for moving the order of lets-go's steps, each step's session values and each Skip line into one ordered list that lets go records prints, so that lets-go runs a loop on that list
---

# ADR-057: lets go records holds the order of the steps, and lets-go holds no step table

> Builds on [ADR-031](ADR-031-lets-code-applies-a-step-skills-done-rule.md): `lets go records` already decides whether each step is done. This record moves the rest of the step table into the same command.

## Context

`lets-go` runs the steps of a change in a fixed order: plan, review plan, build contracts, test, build and review build. Its text held that order as a table, with each step's skill, its `--for` value, its session label and the line it prints when the step was done before the run. The agent filled each of those lines by hand from the records that `lets go records` printed. No test checked the table, and an agent that lost its place in a long skill could skip a row or fill a line wrongly. The skill is also to become a coordinator that gives out work to delegates, and later changes will let the work differ from goal to goal. A loop that asks a command which work is due can take those changes in the command. A table in prose takes them only as more prose.

## Decision

`lets go records <name>` prints a `steps` key: one ordered list with an entry for each step, in the order in which the steps can start. Each entry holds the step's key, whether it is done, its skill, its `--for` value, its session label, and its filled `Skipped` line when it is done. `lets-go` holds no table of the steps and no list of their order. It goes through the entries in their order, prints the line of each done entry, and gives the first entry that is not done to a delegate. Shape stays outside the list, because it runs before the change's branch exists.

## Consequences

- Easier: the order, the session values and every Skip line are code, and the tests of `lets go records` check them against fixture repositories.
- Easier: a change to the work that a goal needs, such as a step that only some changes get, changes the list that the command prints, not the skill's text.
- Easier: the skill loses its longest fixed sequence, and the agent fills no line by hand.
- Harder: a new step, a renamed session label or a changed Skip line must change `lets/src/go/` and its help, in the same change as the skill that reads it.
- Harder: the skill cannot be read alone to learn the order of the steps. A reader runs `lets go records --help`, or the command.
- Harder: the list is one order. Work that can run at the same time needs a new field or a new key, not a second order beside this one.

## Alternatives Considered

### Alternative 1: A list of only the due steps, with the Skip lines in a second key
- **Pros**: the due work is the whole list, so the agent needs no check of `done`.
- **Cons**: on a `lets-minimal` change, review plan is done before plan is. The lines must print between the due steps, and two lists have no order between them.
- **Why not**: the agent would need the order of the steps again to place the lines, which is the table this decision removes.

### Alternative 2: Keep the table in the skill, and only print the filled Skip lines from the command
- **Pros**: the smallest change to the skill and the command.
- **Cons**: the order and the session values stay as prose that no test checks, beside a command that already decides whether each step is done.
- **Why not**: two places would then hold the steps: the command for what is done, the skill for what comes next. A change to the steps must change both, and nothing fails when only one changes.

### Alternative 3: A new command that prints only the due work
- **Pros**: `lets go records` keeps the output it had.
- **Cons**: the loop reads the records before the first assignment and after each report. A second command means a second read, or a second command whose answer can differ from the first's.
- **Why not**: the done answers, the disagreements and the due work come from the same reads, and the checks after a report already use the same output.
