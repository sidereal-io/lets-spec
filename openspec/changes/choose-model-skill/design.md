<!-- Plain language: Help the next implementer find the approach, understand the choices and act on the plan. Explain necessary technical terms. Put each risk beside its mitigation and each open question beside the decision it affects. -->

## Context

Every change here is to prose that agents follow, plus one contract test.
No TypeScript under `lets/` changes, and `lets delegate` prints what it
prints today (D4).

Four places rank models today, each in its own words:

| Caller | Where | Rule today |
|---|---|---|
| `lets-go` | `skills/lets-go/SKILL.md`, *Run a step*, actions 2 and 3 | guidance, then option order; empty `options` → own family |
| `lets-go` epic run | `skills/lets-go/references/epic-run.md`, *Start the story run*, action 3 | "as *Run a step* ranks a step's" |
| `lets-review-plan` | *Run the review*, steps 2 and 3 | guidance, then outside every author family, then option order; excluded-all stop |
| `lets-review-build` | *Run the review*, steps 2 and 3 | the same as `lets-review-plan` |
| `lets-review-pr` | *Select models from attributed provenance*, and discovery in *Delegate fresh read-only roles* | guidance, then outside the exact-model set, then outside the family set, then option order |

Other texts point at these: *Run a dispute round* runs "from its
action 2", resumed rounds "ask for the options again, and rank them
again" (`SKILL.md`, `references/story-run.md`, `references/epic-run.md`),
and the placeholder table names *Run a step* for `<first>` and
`<second>`.

The Node check `tests/contracts/skills.test.ts` already fails when a
flow leaves out a skill that a file of `skills/lets-go/` names. So once
`lets-go` names `lets-choose-model`, both flows must ship it.

Commits already carry what code review needs: each step commit names its
model in a `Co-Authored-By` trailer (ADR-044), the contracts commit
carries `Lets-Step: build-contracts` (ADR-045), and the test commit
carries `Lets-Step: test` (ADR-047). Nothing new is written to commits
(D13).

## Goals / Non-Goals

**Goals:**

- One text holds the ranking rules; each caller has one instruction that
  uses it, and a short list of what to do with each result.
- Each caller gets today's models for today's input, except code review's
  new tiers (D3).
- Code review ranks by what each family wrote, and records the tier.

**Non-Goals:**

- Ranking in code. The guidance is prose, so an agent ranks (ADR-008).
- A family rule for the test step or the build step: `lets delegate step
  instructions` already orders those options (D6, ADR-050).
- Changing how any caller runs the session, handles exit codes or falls
  back to a subagent.

## Test Seams

- **Primary test seam:** `tests/contracts/skills.test.ts`, the Node
  contract check over the skill texts. It already reads every skill and
  `flows.json`. New checks there: `lets-choose-model` holds no code span
  that names another `lets-*` skill; each of the four callers names the
  `lets-choose-model` skill; and no caller holds the ranking phrase
  `then the order the options came in` or `then outside the known-family
  set`.
- **Existing seams reused:** the existing required-skills check (both
  flows ship the new skill), `tests/contracts/links.test.ts` (every link
  to the new skill resolves), `tests/contracts/fields.test.ts` and
  `tests/contracts/commands.test.ts` (any `lets` command the new text
  names exists). `mise run check` validates the delta specs.

The ranking itself is prose that an agent follows, so no test runs it.
The spec scenarios hold concrete inputs and outputs, so a reviewer, or a
fresh agent given the skill, can check each one by hand.

## Scrutiny Tier & Blast Radius

- **Tier:** medium
- **Blast radius:** five skill texts (`lets-go` with two of its
  references, and the three review skills), one new skill, `flows.json`,
  the README, and one test file. Every delegated session in both flows
  picks its model through the new text, so a wrong rule there changes
  every model choice. No code, config key or command output changes.

## Decisions

### 1. The skill asks `lets delegate` itself, and returns one of four results

`lets-choose-model` runs `lets delegate step instructions --for <for>`,
ranks, and returns `ranked`, `none-listed`, `none-allowed` or `failed`.
Each caller keeps a four-line list of what to do with each result,
because those actions differ: a review skill falls back to a subagent on
`none-listed`, and `lets-go` passes its own family.

- *Alternative:* the caller runs the command and hands its output to the
  skill. Every caller would keep the paragraph that explains `options`
  and `guidance`, which is most of the text the change means to remove.
- *Alternative:* the skill also runs `lets delegate step run`. Each
  caller's run differs (`--source-family`, `step start` for a story run,
  exit-code handling), so the skill would need to know its callers,
  against D3.

The results are written as bare code spans, such as `none-allowed`, never
as `result: <value>`, because `tests/contracts/fields.test.ts` checks a
`result: ...` span against what `lets backlog` prints.

### 2. The caller says who wrote the work; the skill only ranks

The skill takes these inputs, all optional but `--for`:

| Input | Who passes it |
|---|---|
| `--for` value | every caller |
| author families | `lets-review-plan`, `lets-review-build`, `lets-review-pr` |
| author models, as its evidence writes them | `lets-review-pr` |
| test writer's families and builder's families | `lets-review-build` |
| the model the user allowed for this run | any caller, after `none-allowed` |

`lets-review-pr` passes the implementer values it gathered, from captured
PR provenance notes and from `Co-Authored-By` trailers, unchanged, such
as `Claude Opus 5.5`. The skill matches a value to a listed model only when
the identity is clear, and otherwise counts only its family, which is
`lets-review-pr`'s own rule today. So discovery runs once, in the skill,
and `lets-review-pr` keeps no discovery or matching of its own (D25).

Every result but `failed` carries the guidance, so a review skill can
keep the guidance's exclusions on its subagent fallback after
`none-listed`. When the caller names the roles, every result but
`failed` also carries the tier of each family the caller named; any
other family is in the tier `no commit on the branch` (D26).

Reading commits stays in the caller: `lets-review-build`'s *Find the
author* sorts the families by role. So the skill names no caller and
knows nothing of branches (D3). `lets-go` passes no author family, so its
order stays guidance then option order.

- *Alternative:* the skill reads the branch's commits itself. It would
  then hold a rule only code review uses, and `lets-review-plan`, which
  reads only plan paths, would need a way to switch it off.

### 3. One ranking, as ordered keys

The skill sorts the models the guidance leaves in by these keys, first
to last:

1. The guidance.
2. The family tier. Each author model's family counts as an
   author family, and so does each test writer's and builder's
   family. With no author family, no author model, no test writer's
   family and no builder's family: one tier. With author families only: outside every author family, then
   the rest. With the test writer's and builder's families: the four
   tiers of the *choose-model* spec.
3. Within a tier, an exact author model after the tier's other models.
4. The order `options` lists them.

Key 3 reproduces `lets-review-pr`'s rule. Its rule reads "outside the
exact-model set, then outside the family set", but every exact author
model belongs to an author family, so the two orders are the same (D10).

### 4. `lets-review-build` reads each commit's role with one `git log`

*Find the author* runs, from the repository root:

```bash
git log --reverse --topo-order --no-merges \
  --format='%h%x09%s%x09%(trailers:key=Lets-Step,valueonly,unfold,separator=%x20%x7C%x20)%x09%(trailers:key=Co-Authored-By,valueonly,unfold,separator=%x20%x7C%x20)' \
  <base>..HEAD
```

Git's `%(trailers)` reads only the message's trailer block and matches the
key in any case, as `lets go records` does. `--topo-order` puts each
commit after its parents whatever the commit dates say, as
`lets go test-ownership` does, so a rebase or a clock skew cannot move a
plan commit after the contracts commit. `unfold` keeps a folded trailer
on one line. Two values of one key are split by ` | `, not by a comma,
so a person's `Co-Authored-By: Doe, Jane <jane@example.com>` stays one
value. `lets go records` uses the unit separator for the same reason;
an agent reads ` | ` more easily.

From each line the skill applies the delegate-review rules: test
commits, dispute round commits, builder's commits from the earliest
`Lets-Step: build-contracts` commit on. A `Co-Authored-By` value names a
family by the rule plan review already uses: `<family>` or
`<family>/<model>`, or another form that names one, such as a harness's
`Claude Opus 5.5 <noreply@anthropic.com>`. A value that names no family,
such as a person, is ignored. A dispute round's commit must name at
least one family. The commit with no family trailer keeps today's rule
(this session's family if it wrote it, otherwise ask), and is never a
dispute round's commit.

The *earliest* contracts commit counts, when there are several, because
it puts more families in the builder's tier. A mistake that way ranks a
family lower than it needs; a mistake the other way could pick the
builder's family over a family that only planned.

- *Alternative:* `lets go test-ownership`, which lists test commits with
  their `Co-Authored-By` values. It does not see dispute round commits or
  the contracts commit, so the skill would still need `git log`.

### 5. The Code review section gets one line, `Reviewer's tier: <tier>`

The skill's result carries the tier of each family the caller named,
and any other family is in the tier `no commit on the branch` (D26).
After the run, `lets-review-build` takes the tier of the family the meta
line names. After the subagent step, it takes the tier of the family the
tool's output names, whether or not that family was among the ranked
models, or writes `not evidenced`. `independent: yes` stays as today:
only for an evidenced family outside every author family, which is the
tier `no commit on the branch` (D17).

### 6. `lets-go` asks on `none-allowed`, and remembers the answer only for the step

At the top level, `lets-go` asks its own question, at either question
mode, because the question carries no recommendation. It holds the answer
in the session for that step's rounds, so *Relay the questions* passes
it to the skill again for the step's next round, and writes it nowhere
(D20). A run started again asks again. A story run's child ends with
`stopped: the guidance allows no listed model for <step name>`, then the
guidance and the listed models (D19), through the existing *Any other
stop of the walk* report. In a dispute round, `<step name>` is
`dispute round`, and the reason does not start `failed at dispute
round: `, because no round ran. The epic run asks for `--for story` itself,
with `#<i>: ` before the question, and holds the answer for that story's
run, so *Relay a story run's questions* passes it again when it starts
the child again (D24).

When the user names a model that `options` does not list, the skill
returns `none-allowed` again, with a question that names the rejected
answer. At the top level, `lets-go` asks that question (D27).

A review skill in a `lets-go` step cannot ask, so it ends with
`needs-input`. `lets-go` relays the question, and the resumed step finds
the answer in its prompt's `## Answers`. A subagent answer goes straight
to the subagent step. A model answer goes to the skill again. When the
skill rejects it, the resumed step ends with a `failed` report that
names the rejected answer and the listed models (D27). The step then
stops cleanly rather than costing another round trip through `lets-go`
and another fresh session on an answer that cannot run. The new question
would not trip `lets-go`'s settled-question stop the first time, because
it names the rejected answer, but the same bad answer again would.

The answer, an allowed model or the subagent step, holds for every round
of that review in the run. A plan review that gets `REVISE` revises the
plan and runs its next round in the same session, so that round passes
the answer to the skill again instead of asking again. `lets-review-pr` holds its answer for every role of that
`--for` value in the review (D24), and offers its subagent fallback
beside the question, as the other two review skills do.

### 7. Callers link the skill's file as well as naming it

Each caller says to follow the `lets-choose-model` skill and links
`../lets-choose-model/SKILL.md`. A harness with no skill tool can still
open the file, and the link check proves the path resolves.

### 8. Where the README lists the skill

The flow table's *Skills it adds* row gains `lets-choose-model` in both
columns. The paragraph right after the guidance table ends today with
"Guidance still ranks first: `lets-go` orders the models by the
guidance, then in the order `options` lists them." That sentence is
replaced by one that keeps `Guidance still ranks first` and says that
the `lets-choose-model` skill ranks the models for every session a skill
starts. It stays in that first paragraph, because
`tests/contracts/guidance-table.test.ts` reads only that paragraph. The
`delegate.review-plan` and `delegate.review-build` rows' *A sensible
value* cells drop "the review skills' own rule to pick another family".
The `delegate.review-plan` row says the `lets-choose-model` skill ranks
a family outside every author family first; the `delegate.review-build`
row says code review prefers a family that wrote neither the code nor
the tests. The step
skills table stays as it is: the new skill runs no step.

## Risks / Trade-offs

- [An agent skips the skill and ranks by memory] → Each caller keeps its
  per-result action list beside the instruction, and the contract check
  fails when a caller holds its old ranking phrase.
- [The skill's prose changes the order a caller had] → The specs hold a
  scenario per caller with today's input and today's output; review plan
  and review build check them against the new text.
- [A nested skill call costs a tool call in every step] → The skill is
  short and reads one command. That cost buys one home for the rules.
- [Dispute round rule misreads a builder's `test:` commit] → Only a
  commit whose `Co-Authored-By` names at least one family, and only the
  test writer's families, is exempt. With one family for both roles, the
  family is in the builder's tier anyway, so the exemption changes
  nothing there.
- [A dispute round run on a third family counts as the builder's] →
  Known limitation, kept (D22). When the test writer's model is refused,
  `--for test` can start a family that is neither the test writer's nor
  the builder's. Its `test:` commit names no test writer's family, so
  that family ranks in the builder's tier, lower than it needs. That is
  the safer mistake of decision 4. Exempting every `test:` commit that
  names no builder's family would also exempt a review build session's
  own `test:` fix made on another family.

- [A commit with no family trailer that `lets-go` made itself] →
  Known limitation, kept. `lets-go` commits the discovery map, `docs:
  the discovery map from #<parent>`, on the change's branch with no
  `Co-Authored-By` trailer. *Find the author* now reads each commit, so a fresh review build
  session, which did not write that commit, asks the user who did, as
  today's rule already says. In a `lets-go` run that is a `needs-input`
  stop on every shaped branch. Writing a trailer on those commits is a
  later change: this one writes nothing to commits (D13).

## Migration & Rollback

N/A for data. `lets sync` installs the new skill with the next release,
as it does every skill in `flows.json`. Rollback is a revert of the
change's commits; no config or commit format changes.
