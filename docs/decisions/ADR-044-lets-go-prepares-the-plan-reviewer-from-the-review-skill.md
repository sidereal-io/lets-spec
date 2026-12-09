---
id: adr-044
date: 2026-12-08
status: accepted
title: 'ADR-044: lets-go prepares the plan reviewer by following the review skill, not a prompt that lets prints'
description: Architecture decision record (ADR) for having the lets-go session prepare the plan reviewer's prompt by following lets-review-plan, instead of lets go step-prompt printing it
---

# ADR-044: lets-go prepares the plan reviewer by following the review skill, not a prompt that lets prints

> Builds on [ADR-029](ADR-029-a-step-skill-owns-its-rules.md): a step skill owns its rules, for every caller, and no caller keeps a second copy of them.

## Context

`lets-go` now starts the plan reviewer itself, instead of a review step's session starting it. Every other step's prompt comes from `lets go step-prompt`, so that no prompt text is copied by hand. The reviewer's prompt is different. It needs the plan's author families, from the commits' trailers; an effort taken from the design's scrutiny tier; and the glossary paths for the plan's capabilities, which a project can name in free-text config context. The `lets-review-plan` skill already says how to work these out and what the prompt holds, and a person who runs that skill alone needs the same rules.

## Decision

The `lets-go` session prepares the reviewer by following `lets-review-plan`'s own parts, from finding the author through checking what the review read, and writes the prompt as the skill's prompt part says. `lets go step-prompt --for review-plan` prints no prompt, and its error names `lets-review-plan`. The skill states each of these parts for every caller.

## Consequences

- Easier: the reviewer's method, checks and finding format live in one place, and a run of the skill alone and a `lets-go` run give the reviewer the same prompt.
- Easier: the judgment steps, such as reading the glossary declaration in config context, stay with an agent that can make them.
- Harder: the `lets-go` session reads part of another skill and spends its own context on preparing the review.
- Harder: the reviewer's prompt is no longer produced by a program, so a slip in the session's reading of the skill is caught by the reviewer's `Read:` line check and the plan review, not by a test of the prompt's text.
- Harder: the session that prepares the reviewer is usually the plan author's family. The reviewer is still picked from another family when one can run, and the review record says whether it was independent.

## Alternatives Considered

### Alternative 1: `lets go step-prompt --for review-plan` prints the reviewer's prompt
- **Pros**: every prompt in a `lets-go` run comes from `lets`, and a test can check its text.
- **Cons**: code cannot read a glossary declaration written as free text, so it would guess the paths or skip them. The method and checks would be copied out of the skill into code, a second copy that drifts.
- **Why not**: ADR-029 rules out a second copy of a skill's rules, and the vocabulary step needs judgment.

### Alternative 2: The reviewer works out its own inputs
- **Pros**: the prompt stays short and fixed, and `lets` could print it.
- **Cons**: the reviewer would read the project's config and decide which glossaries count, inside a session meant to judge the plan, not to set up its own review. The project's domain-language rule says a review prompt carries the concrete glossary paths, because a reviewer does not inherit config.
- **Why not**: it moves preparation into the session whose independence the review depends on, and breaks an existing rule.
