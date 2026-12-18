---
name: lets-choose-model
description: Use before a skill starts a session through `lets delegate`, to get the models to pass as `--model`, best first. Takes the session's `--for` value and, when the work has authors, the families or models that wrote it. Returns the ranked models, or the question to ask the user when the guidance allows none of the listed models. Starts no session.
---

# Choose a model

Pick and rank the models for one session that a calling skill is about
to start through `lets delegate`. The user's guidance comes first. After
it, a model from a family that did not write the work ranks ahead of one
that did, because a reviewer from the author's family shares the
author's blind spots.

This skill only ranks. It starts no session, writes no file outside
`.workspace/`, and asks the user nothing itself. The caller starts the
session, and acts on the result this skill returns.

Read [Plain language](../lets-shape/references/plain-language.md) before
you write the question that `none-allowed` carries.

## What the caller gives

Only the `--for` value is required. Leave out what the caller did not
give.

| Input | What it is |
|---|---|
| The `--for` value | What the session is for, as `lets delegate step instructions` takes it, such as `plan`, `test` or `review-build`. |
| Author families | The families that wrote the work: `gpt`, `claude` or `gemini`. |
| Author models | The models that wrote the work, written as the caller's evidence writes them, such as a commit trailer or a provenance note: `claude/claude-opus-5-5`, `Claude Opus 5.5` or `Claude Opus 5.5 <noreply@anthropic.com>`. |
| The test writer's families | The families that wrote the test commits. Can be an empty set. |
| The builder's families | The families that wrote the code. |
| The model the user allowed for this run | A listed model the user allowed after an earlier `none-allowed` result. |

The caller names the test writer's families and the builder's families
together, or neither.

## What this skill returns

Return exactly one of these four results:

- `ranked`: the allowed models, best first. It also carries the listed
  models and the guidance.
- `none-listed`: `lets delegate step instructions` listed no model. It
  carries the guidance.
- `none-allowed`: it listed at least one model, and the guidance rules
  out every one. It carries the question for the user, the listed models
  and the guidance.
- `failed`: `lets delegate step instructions` exited non-zero. It
  carries the command's stderr, and no model.

When the caller named the test writer's families and the builder's
families, every result but `failed` also carries the tier of each family
the caller named, and `ranked` carries each model's tier beside the
model. A family the caller did not name is in the tier
`no commit on the branch`.

Give the result in this shape, so the caller can read it at a glance:

```text
ranked
models:
  - gemini/gemini-3-pro (no commit on the branch)
  - gpt/gpt-6-luna (the test writer's family)
  - claude/claude-opus-5-5 (the builder's family)
listed: claude/claude-opus-5-5, gpt/gpt-6-luna, gemini/gemini-3-pro
guidance: null
family tiers: claude: the builder's family; gpt: the test writer's family; any other family: no commit on the branch
```

Leave out the tier in brackets and the `family tiers` line when the
caller did not name the test writer's and the builder's families.
