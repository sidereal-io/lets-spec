<!-- Plain language: Help the next implementer find the approach, understand the choices and act on the plan. Explain necessary technical terms. Put each risk beside its mitigation and each open question beside the decision it affects. -->

## Context

- `lets delegate step instructions` (`lets/src/delegate/instructions.ts`) prints `options` exactly as the resolver lists them. It knows the intent, but not the change: it takes no change name.
- `lets go records <name>` (`lets/src/go/records.ts`) already finds the change's two step commits. Its `build-contracts` record is the newest `Lets-Step: build-contracts` commit whose tree holds `openspec/changes/<name>/tasks.md`, with no later plan change. Its `test` record is the newest `Lets-Step: test` commit after that one. The helpers that find them, `contractsRecord` and `testRecord`, are private to the module, and `run` also calls `gh` and `openspec`, which `instructions` must not.
- Each step commit carries `Co-Authored-By: <family>` or `Co-Authored-By: <family>/<model>`, which `lets delegate step run` asks for (ADR-032, ADR-044). `parseModel` in `lets/src/resolvers/kit/families.ts` reads that format. A harness can add a trailer of its own in another format.
- `lets-go` ranks options by the guidance first, then the order they came in (*Run a step*, step 3). So an order set in `options` reaches the run without a skill change.
- On a lets-go branch, the branch's name is the change's name.

## Goals / Non-Goals

**Goals:**

- Put the models outside the builder families first for `--for test` and `--for build`, with a stable partition, from one read of Git.
- Find the two commits with the same rules as `lets go records`, so the two commands never disagree about which commit is the contracts round or the test step.
- Never fail the command because of the family order.

**Non-Goals:**

- No new flag, config key or output field.
- No change to `lets go records`' output or exit codes.
- No change to the reviews' rules for picking a family.

## Test Seams

- **Primary test seam:** `lets delegate step instructions`, run as a program by `tests/delegate/instructions.test.ts`, in a temporary Git repository on a named branch. The test makes real commits with `Lets-Step` and `Co-Authored-By` trailers and a change folder holding `tasks.md`, and reads the JSON line.
- **Existing seams reused:** the `cli` resolver with stand-in `codex`, `claude` and `agy` from `tests/support/lets.ts`, which `instructions.test.ts` already uses to make a resolver list models. `tests/go/records.test.ts` stays as it is and guards the extracted record helpers.

## Scrutiny Tier & Blast Radius

- **Tier:** low
- **Blast radius:** the order of `options` that `lets delegate step instructions --for test` and `--for build` print, and so the model order of the test step, both build rounds and the review build step's own session. One package, `lets`. No new contract or schema; the set of models never changes.

## Decisions

### D1. Find the commits through the records' own helpers

Export from `lets/src/go/records.ts` one function, `stepCommits(io, root, name)`, that returns the full hashes of the change's contracts commit and test commit, each or `null`. It wraps `tasksTicked`, `contractsRecord` and `testRecord`, which `run` keeps using. `instructions` calls it with the branch's name.

- *Alternative:* search the history for the newest commit with the trailer. Simpler, but on a stacked branch it finds the parent change's commits: the contracts round of a stacked change would be reordered by the parent's test writer.
- *Alternative:* shell out to `lets go records`. It also calls `gh` and `openspec`, which is slow and can fail offline.

### D2. The change's name is the current branch

`git branch --show-current`. An empty result (detached `HEAD`), or a name that is not lower-case kebab-case, as `records` checks with `KEBAB`, gives no builder families. No new flag, so `lets-go` needs no change (brainstorm D2).

### D3. Builder families from every parsing trailer

Read `git log -1 --format=%(trailers:key=Co-Authored-By,valueonly,unfold,separator=%x1F) <oid>`. Keep each value that `parseModel` accepts, and take its `family`. The builder families are the set of those. A harness's own trailer, such as `Name <email>`, parses as nothing and is skipped.

### D4. A stable partition, never a filter

`options` becomes the models whose `parseModel(option)?.family` is not a builder family, then the rest, each in the resolver's order. An option that does not parse counts as outside the builder families. Nothing is removed (brainstorm D1).

### D5. Any failure keeps the resolver's order

The whole lookup sits in a `try`. Any error from Git, such as no repository, a timeout or an unreadable tree, gives no builder families. It writes nothing to stderr and does not change the exit code. The lookup runs after the resolver answered, so a declined or bad config still fails as today, and a failed lookup cannot hide that.

### D6. Only `test` and `build` read a commit

A table in `instructions.ts` maps `test` to the contracts commit and `build` to the test commit. Every other intent skips the lookup, so `--for plan`, the reviewers and `story` cost no Git read.

### D7. The skill sentence and the README

In `skills/lets-go/SKILL.md`, *The change's name*, replace "Rank its models as for any other step: no rule here ties them to the build model's family." with a sentence no longer than it, such as "Rank its models as for any other step; `options` already lists models outside the builder's family first." In `README.md`, *Set up delegation*, add a short paragraph after the guidance table on the order, and change the `delegate.test` row's sensible value: guidance is no longer needed to get another family.

## Risks / Trade-offs

- [The contracts round's commit sits on the parent branch of a stacked change] → `stepCommits` ties a commit to the change through `openspec/changes/<name>/tasks.md` in its tree, as `lets go records` does; a test covers the stacked case.
- [A session skipped the `Co-Authored-By` line, so its family is unknown] → The resolver's order stays; the same gap already affects review build, and ADR-032 accepts it.
- [The review build step's own session is pushed off the test writer's family too] → Accepted in brainstorm D7. Guidance still wins, because `lets-go` ranks it first.
- [An extra Git read slows `instructions` for `test` and `build`] → A few local `git` calls, run only for those two intents.
- [`delegate.build.guidance` names one family only, such as "Use claude.", while the test writer was claude] → The guidance wins in `lets-go`'s ranking, so the code round still runs on claude. That is the user's choice.

## Migration & Rollback

N/A. No data or config changes shape. Rollback is reverting the commits; `options` then returns to the resolver's order.
