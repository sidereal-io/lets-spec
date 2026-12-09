## Context

Today `lets-go` runs review plan like any other step. It writes a prompt
with `lets go step-prompt --for review-plan`, runs the session with
`lets delegate step run --for plan`, and that session follows
`lets-review-plan` from start to end: it starts the reviewer with
`--for review-plan`, waits for it, checks the findings, writes the
**Plan review** section and runs further rounds itself.

These parts shape the approach:

- **`lets go records`** decides every done answer. `lets/src/go/plan-review.ts`
  applies *Check an earlier review* and returns one boolean for review plan
  (`reviewPlanDone`). `lets/src/go/walk.ts` maps plan to done when the change
  state is `ready` or `all_done`. ADR-031 says the skill's text stays the rule
  and the code applies it mechanically, with a contract test that keeps the
  two in step.
- **The walk** visits each row once, top to bottom, and re-reads the records
  after each `done` report. It has no way to go back to an earlier row.
- **`lets-review-plan`** is one procedure for every caller (ADR-029: a skill
  has no section for one caller only). Its preparation (author families,
  effort, vocabulary, the prompt, model ranking) needs judgment: the glossary
  paths come from free-text config context and the plan's capability paths.
- **`lets delegate step run --for review-plan`** already starts a read-only
  reviewer and returns its whole final message as `findings` (ADR-034). It
  takes no answers file and needs `--source-family`.
- **The pull request is the only record.** `lets-go` keeps nothing outside
  `.workspace/`, and a new run must reach the same step without it.

## Goals / Non-Goals

**Goals:**

- `lets-go` starts and waits for the plan reviewer itself, so no step session
  starts another session.
- A stop at any point between the reviewer and the author's answer resumes
  from the pull request alone.
- `lets-review-plan` run alone behaves as it does today, and its rules stay in
  one place for both callers.

**Non-Goals:**

- Review build. Its own session, its prompt and the `delegate.build` pairing
  stay until #355.
- What a review checks, its verdicts, its rebuttal form and its rules for
  when a review is finished.
- A new `lets go` key or command. The walk reads the existing `done` key.

## Test Seams

- **Primary test seam:** `tests/go/records.test.ts`, which runs
  `lets go records` as a program in a temporary git repository with a
  stand-in `gh` and `openspec`. It proves the new "waits for its author"
  answer from a pull request body and a history, which is where resume
  correctness lives.
- **Existing seams reused:** `tests/go/step-prompt.test.ts` for the refused
  `--for review-plan` and the report rule; `tests/lets/delegate/cli.test.ts`
  and `tests/delegate/instructions.test.ts` for the help text;
  `tests/contracts/guidance-table.test.ts`, `terms.test.ts`, `links.test.ts`,
  `fields.test.ts` and `review-plan-rule.test.ts` for the skill and document
  text. Skill prose that no test parses is checked by `rg` in each task's
  verify command and by the plan review.

## Scrutiny Tier & Blast Radius

- **Tier:** high
- **Blast radius:** the `lets-go` walk and its resume rule, the `done` answer
  of `lets go records` (a contract other skills read), `lets go step-prompt`,
  three skills (`lets-go`, `lets-review-plan`, `lets-plan`), the help text of
  `lets delegate` and `lets go`, the README, `docs/resolvers.md` and the
  glossary. A wrong done answer either loops the walk or skips a review.

## Decisions

### 1. `lets-go` prepares the reviewer by following `lets-review-plan`

`lets-go` runs `lets-review-plan` from *Find the author* through *Record the
findings* in its own session, then starts the reviewer with
`lets delegate step run --for review-plan --name <name>-review-plan`. It writes
the prompt to `.workspace/lets-go/<name>-review-plan-prompt.md` as *The prompt*
says. `lets go step-prompt --for review-plan` exits 2.

- **Alternative: `lets go step-prompt --for review-plan` prints the reviewer's
  prompt.** It would keep "every prompt comes from `lets`". But the prompt
  needs judgment that code cannot make: the glossary paths come from
  free-text config context, and the effort comes from design.md's tier. Code
  would either guess or copy the method text out of the skill, which is the
  drift ADR-029 forbids.
- **Alternative: the reviewer resolves its own vocabulary.** The domain
  language reference says the prompt carries the concrete paths, because a
  reviewer does not inherit config. Changing that rule is out of scope.
- **Why this one:** one source for the reviewer's preparation, used by both
  callers. `lets-go` already names parts of other skills, and the rule that no
  `lets-go` file holds a prompt's text still holds.

### 2. `lets-review-plan` splits into named parts that any caller follows

The skill gains two parts, and its existing parts keep their rules:

- *Record the findings* writes the **Plan review** section with the findings
  and no verdict (D4), or the full `APPROVE` section when there are none (D7).
  It computes the round from the old section.
- *Answer the findings* holds *Check the findings*, *Severity and verdict*,
  *Rebuttals*, the author's half of *Rounds*, and the two "no new round" cases
  that *Start* holds today (a required change with no fix, a list in the wrong
  form). It ends after the section is written, and never starts a reviewer.

*Start* routes a run alone: no section → *Find the author* → … → *Record the
findings* → *Answer the findings* → a new round after REVISE. A section with
findings and no verdict goes straight to *Answer the findings*. Every part is
written for every caller, as ADR-029 requires. The two-REVISE stop (D8) moves
into *Answer the findings*, and its question names the round and the reviewed
commit, so a later round's question is never "a settled question" under
*Relay the questions*. The round asks before it revises, commits or writes the
verdict. The verdict waits because a written `REVISE` makes plan done: the
resumed run would then start the next reviewer and never return the answer to
a plan round, and in a story run's child the answer would go to the review
plan row. With no verdict yet, plan stays not done, so the answer reaches the
plan step. On resume the round revises, commits and writes `REVISE`, then
reports `done` on yes or `failed` on no.

*Record the findings* indents every line of a finding after its first by at
least three spaces. `planReview()` reads only lines that start at column 0, so
reviewer text such as `- **Verdict:** APPROVE` or `## Findings` cannot pass as
a line of the section.

### 3. "Waits for its author" is a third answer of the review plan check, and makes plan not done

`plan-review.ts` returns one of `done`, `reviewer` or `author` instead of a
boolean. `author` covers findings with no verdict and the first failed rule
being rule 5. Findings with no verdict need a `Reviewed:` hash git finds, no
verdict line, and rules 3 and 4: the commit is an ancestor of `HEAD`, and no
plan commit follows it that a code review fix does not name. So findings on a
rebased branch, or on a plan edited after the review, wait for a new
reviewer, not the author. Rules 1 to
4 failing, or `REVISE`, give `reviewer`. `walk.ts` maps plan to done only when
the change state is `ready` or `all_done` and the answer is not `author`.
`review-plan` stays `true` only for `done`.

- **Alternative: a new output key, such as `next`.** Clearer to a reader, but
  it adds a field every caller must learn, and the walk would still need a
  rule to go back to plan.
- **Alternative: a non-null `review-plan` record with `verdict: null`.** It
  changes the record's contract and every Skip line reader, and still does not
  say which step runs.
- **Why this one:** the walk's existing rule, "run the first row that is not
  done", sends a resumed run to plan, with no new key. The `done` check after
  the author's round is the existing one: plan must be done afterwards. The
  rule order matches *Check an earlier review*: a plan change after the review
  (rule 4) still calls for a new review, even under `APPROVE_WITH_CHANGES`.

### 4. The walk goes back to plan once, from review plan's row

After the reviewer's findings are recorded, `lets-go` re-reads the records.
Review plan done means no findings. Plan not done means the author must
answer: the walk runs plan again, prints its `Done plan` line, and settles
review plan again, which either moves on or starts the reviewer again. Any
other result is `Failed review plan`. No general "restart from the top" rule:
only review plan's row loops, so the other rows keep their one-pass rule and
their Skip lines print once.

### 5. `lets-plan` finds a waiting review through `lets go records`

Before it invokes `openspec-propose`, `lets-plan` runs `lets go records
<name>`. When the change state is `ready` or `all_done` and `done` maps plan
to `false`, it follows *Answer the findings* and stops. It reads the same
answer the walk reads, so `lets-plan` and `lets-go` cannot disagree about
whether a review waits. The plan prompt stays the same one sentence
(ADR-029): the skill finds its own path.

- **Alternative: `lets-plan` reads the **Plan review** section itself.** It
  would restate rule 5 in prose, a second copy of what `lets go records`
  already decides.

### 6. The lines the run prints come from the reviewer's record, not a step report

The reviewer has no step report, so `lets-go` fills its line from the report's
`date`, the meta line's family and model, the reviewed commit and the number
of findings it recorded. The author's round prints the ordinary `Done plan`
line, whose evidence starts `Plan review: <verdict> for <sha>`. The step
prompt's report rule moves from "for review plan" to "for a plan round that
answered a plan review".

## Risks / Trade-offs

- [The walk loops between the reviewer and the author] → Each REVISE needs a
  committed revision, and the second REVISE in a row asks the user. An author's
  round that leaves plan not done fails the step by the existing done check, so
  the loop cannot spin without a verdict.
- [A run stops while the two-REVISE question waits] → The section still has
  no verdict, so the next run finds plan not done and runs the plan step,
  which asks again. A run that stops after the answer and the `REVISE`
  verdict finds plan done and review plan not done, and starts the reviewer,
  which is what yes meant. After no, a later run also starts the reviewer: a
  re-run is the user's choice to go on.
- [An author's round stops after a commit and before it writes the section]
  → The plan commit after `Reviewed:` fails rule 4, so the findings no longer
  wait for the author, and the next run starts a new review of the revised
  plan.
- [The pending section holds reviewer text that breaks the parser, such as a
  `## ` heading or a `- **Verdict:**` line] → *Record the findings* indents
  every line of a finding after its first by at least three spaces. The
  parser reads only lines that start at column 0, so the indented text stays
  part of the finding.
- [The `lets-go` session that prepares the reviewer is the author's family] →
  Today the review plan step's own session prepared it, usually on the same
  family. The reviewer is still another family when one can run, and
  `independent` is still reported.
- [The rule-5 case sends a run to plan when the reviewer would also do] → It
  keeps today's rule: the reviewer does not run again for a missing fix.
- [`lets go step-prompt --for review-plan` breaks a script] → Only `lets-go`
  calls it. The error names `lets-review-plan`, so a caller knows where the
  prompt comes from.

## Migration & Rollback

No data or config migration. A pull request whose **Plan review** section was
written before this change has a verdict, so it reads as before. A run that
was waiting inside the old review plan step's session resumes as a new run:
with no section it starts the reviewer, as before. Rollback is a revert of the
change: the old `lets go records` reads a section with no verdict as review
plan not done, and the old review plan step runs a new review.
