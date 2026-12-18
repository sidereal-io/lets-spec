<!-- Plain language: Lead with the problem and resulting behavior. Give a reader enough context to decide whether the scope solves that problem. Keep the required headings. -->

## Why

Four skills start sessions through `lets delegate`, and each carries its own copy of the rules that rank the models (D2). Every new rule makes each copy longer. The next rule is #370's: once the test writer's commits are on the branch, code review should prefer a family that wrote neither the code nor the tests. Today it ranks only by the guidance, "outside every author family" and the option order, so it cannot tell the test writer from the builder.

## What Changes

- **New skill `lets-choose-model`** (`skills/lets-choose-model/SKILL.md`). A skill uses it before it starts a session through `lets delegate`. The caller gives the session's `--for` value and the families or models that wrote the work. The skill reads `lets delegate step instructions`, and returns the ranked models, or the question to ask the user when the guidance allows none of the listed models. It names no calling skill (D3). A caller may pass author models as the trailers write them, such as `Claude Opus 5.5`; the skill matches one to a listed model only when the identity is clear (D25). Every result but `failed` carries the guidance, and, for code review, the tier of each family (D26).
- **The guidance still ranks first.** Every family rule applies only among the models the guidance leaves equal (D5). The skill adds no family rule for the test step or the build step: `lets delegate step instructions` already orders those options (D6).
- **The four callers each replace their ranking rules with one line that uses the skill**: `lets-go` (*Run a step*, action 3, which its dispute round, resumed rounds and the epic run's story ranking follow), `lets-review-plan` and `lets-review-build` (*Run the review*, step 3), and `lets-review-pr` (*Select models from attributed provenance*) (D2). For the same input each gets the same models as today, except for code review's new order (D3).
- **`lets-review-pr` keeps today's models.** Its tier for a different model of the author's family stays, and applies only when a caller passes exact author models (D10). The new code-review order applies only when the caller names the test writer's and the builder's families, which `lets-review-pr` does not (D9).
- **Code review ranks by what each family wrote.** After the guidance, `lets-review-build` ranks families in four tiers: no commit on the branch, then plan author only, then the test writer's family, then the builder's family; the option order breaks ties (D8, D14). The test writer's family is the one in the `Co-Authored-By` trailer of the commit marked `Lets-Step: test` (D7). The builder's family is named by the contracts commit, marked `Lets-Step: build-contracts`, and every later commit except a test commit; with no contracts round, every commit except a test commit counts (D12). A dispute round's `test:` commit, whose `Co-Authored-By` lines name at least one family and only the test writer's families, is not the builder's either (D21). A dispute round run on a third family counts as the builder's, a known limitation (D22). With no test commit, the test writer's tier is empty (D15).
- **The Code review section gains one line** that names the reviewer's tier (D16). The review is `independent: yes` only when the reviewer's family wrote no commit on the branch (D17).
- **`lets-go` asks the user when the guidance rules out every listed model**, as the review skills already do, and the answer holds for that step's rounds only (D11, D20). An epic run's answer for a story run holds for that story's run, and `lets-review-pr`'s for every role of that `--for` value (D24). An answer that names no listed model is asked again at the top level; a review step that `lets-go` runs ends with a `failed` report instead, so it never repeats a settled question (D27). A story run's child cannot ask, so it ends the story's run with a `failed` report that shows the guidance and the listed models (D19). Today the text says nothing about this case.
- **Nothing writes a model family to a commit.** The skill and its callers read only what the commits already carry (D13).
- `flows.json` and the README's flow table list the new skill in both flows (D1). The glossary's *Builder* entry is already written (D18, commit 9bb3c6e4), and gains the dispute round exception and the earliest contracts commit (D21, D23).

## Capabilities

### New Capabilities

- `choose-model`: what `lets-choose-model` takes, how it ranks the models a resolver lists, what it returns, and the question it returns when the guidance allows no listed model.

### Modified Capabilities

- `delegate-review`: the review skills ask what can run and rank through `lets-choose-model`, which changes four in-force requirements that had them run `lets delegate step instructions` and rank by themselves; build review ranks by four tiers of what each family wrote, records the tier on a new line, and says `independent: yes` only for a family with no commit on the branch.
- `lets-go`: each step and each story run's child ranks its models through `lets-choose-model`, and `lets-go` asks the user when the guidance rules out every listed model.

## Impact

- **Skills:** a new `skills/lets-choose-model/SKILL.md`; shorter ranking text in `skills/lets-go/SKILL.md`, `skills/lets-go/references/epic-run.md`, `skills/lets-review-plan/SKILL.md`, `skills/lets-review-build/SKILL.md` and `skills/lets-review-pr/SKILL.md`.
- **Flows and docs:** `flows.json`, `README.md` (the flow table, the last sentence of the paragraph after the guidance table, and the `delegate.review-plan` and `delegate.review-build` rows), `openspec/glossary.md` (the Builder entry, written, with its dispute round exception).
- **Tests:** `tests/contracts/skills.test.ts`. The existing checks that every skill a text names exists and ships with its flow cover the new skill once the callers name it.
- **No code changes:** `lets delegate` and its output stay as they are, and no `lets` config key is added (D4).
