---
id: adr-064
date: 2026-12-31
status: accepted
title: "ADR-064: lets puts the operator's instructions in the prompt, and the prompt wins"
description: Architecture decision record (ADR) for composing the operator's instructions for a role into every delegate's prompt in lets code, as a quoted section that adds to the prompt and never overrides it
---

# ADR-064: lets puts the operator's instructions in the prompt, and the prompt wins

> Builds on [ADR-029](ADR-029-a-step-skill-owns-its-rules.md): a step's skill owns the rules of the step. This record says how text from the lets config joins the prompt without taking over those rules.

## Context

The lets config can hold instructions for a role, or a default for each role that has none: a text in which the operator, the person who writes the config, tells the delegates of that role how to do their work. A delegate is a session that a `lets-go` run starts through `lets delegate`, for a workflow step, a review or a story of an epic. `lets delegate step` also starts sessions outside a run, such as a reviewer of `lets-review-pr`, and those are not delegates. Several skills start these sessions, each with its own prompt. When no resolver can start a session, a skill runs the prompt in a subagent. The workflow depends on parts of each prompt: the steps, the report that `lets` parses, the limits on permissions and the read-only rule of a reviewer. A repository can commit the config, so the text can come from a person other than the user.

## Decision

`lets` code adds the instructions that apply to the role to the prompt, in one section of its own, whenever `lets delegate step` composes a prompt, for a delegate or for a session outside a run. No skill adds them. The section quotes the text, says that it comes from the operator, and says that the prompt and the skills it names win where the two disagree. For a reviewer that a skill runs in a subagent, `lets` composes and saves the same prompt on request, and the skill runs the saved file.

## Consequences

- Easier: the instructions reach each delegate in the same way, whichever skill or resolver starts it, and a new skill gets this with no text of its own.
- Easier: a test can read the prompt that a session gets.
- Easier: a run stays predictable. The operator adds rules, focus and context, and the report and the records keep their form.
- Easier: the quote marks keep a heading in the text from passing as a section that `lets` wrote, such as the answers of the user.
- Harder: the operator cannot use the instructions to drop a step or to change a report. The skill has to change for that.
- Harder: the order of authority is prose that a model must follow. `lets` still checks the report and, after a session it started for a reviewer, the working tree, but it cannot check that a delegate weighed the text correctly.
- Harder: a repository's config can write to the prompts of agents that work in its checkout. That is the trust that the repository's own agent instructions already have. It holds for a reviewer too: one that runs on a change's own branch gets the instructions that the working tree holds, committed or not, and sees a change to them only when a commit in the range it reviews makes that change.
- Harder: a skill that runs a reviewer in a subagent must run the saved prompt and not its own file.

## Alternatives Considered

### Alternative 1: Each skill reads the instructions and adds them to its prompt
- **Pros**: no change to how `lets` composes a prompt.
- **Cons**: the same rule in every skill that starts a session, in prose that an agent can skip.
- **Why not**: one skill that forgets the rule loses the text of the operator with no error.

### Alternative 2: The instructions win over the prompt
- **Pros**: the operator can change anything, with no new release of the skills.
- **Cons**: a text can remove the report, the read-only rule or a check.
- **Why not**: a run would stop on a report that `lets` cannot read, or accept work that nobody checked.

### Alternative 3: Leave such text to the repository's agent instructions file
- **Pros**: nothing to build; every session reads that file already.
- **Cons**: every session reads all of it, whatever its role, and the user has no place for the text of one role across repositories.
- **Why not**: the instructions for one role are of no use to the others, and can mislead them.
