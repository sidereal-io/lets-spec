## Context

- `lets/src/go/records.ts` reads Git, the pull request and the change state once, and prints one JSON line. `lets/src/go/walk.ts` turns these facts into `done`, `steps` and `disagreements`, as pure functions. `lets/src/go/plan-review.ts` reads the sections **Plan review** and **Code review** and applies *Check an earlier review*.
- Two lines fix the reviews today. In `walk.ts`, `done` makes review plan done when the change's schema is `lets-minimal`. In `skills/lets-review-build/SKILL.md`, *Start* reviews the code on each `lets-standard` flow.
- `planCommits` in `plan-review.ts` lists the commits that touch the plan after a commit. Review plan's rule 4, the `build-contracts` record and the `test` record start from it. An archive commit and its revert are in that list, which is the defect of [#456 reopened-change-keeps-plan-review](https://github.com/sidereal-io/lets-spec/issues/456).
- `lets-go` passes over each step that has a line in the run or is `settled`, also when the step is no longer done.
- The stand-in `gh` of the tests records the stdin of each call, so a test can read the body that a command writes.

## Goals / Non-Goals

**Goals:**

- `lets` gives facts that a test can check. The judgement stays in one short section of `lets-go`.
- The loop keeps one read, `lets go records <name>`. The `git diff` of D-8 is the one exception, and only for a choice.
- A project on the minimal flow sees no change, except for the new key, the rule on an archive commit and its revert, and a build that runs again in a new run when a task is not ticked.

**Non-Goals:**

- Patterns in the lets config ([#445 operator-check-patterns](https://github.com/sidereal-io/lets-spec/issues/445)).
- A change to what the two reviews look for, or to how they rank their models.
- Messages between delegates, a record of them, and a session that continues. A repeated build is a new session.
- The records of the contracts round and the test step after a planned edit of a decision record ([#467 planned-adr-edit-resets-records](https://github.com/sidereal-io/lets-spec/issues/467)).

## Test Seams

- **Primary test seam:** `lets go records`, run as a program in a temporary Git repository with a stand-in `gh` and a stand-in `openspec`. Real commits, real reverts and a body in the stand-in prove each fact from outside.
- **Existing seams reused:** `tests/go/records.test.ts` for the key and the rule on a revert, `tests/go/step-prompt.test.ts` for `--omit-code-review` and for the three facts of the missed work, and `tests/contracts/` for the skill text that code reads, the links, the terms and the field names.
- **New file at the same seam:** `tests/go/choose-check.test.ts` runs `lets go choose-check` as a program, and reads the body from the stdin of the stand-in `gh`. One test runs both commands in turn, so the writer and the reader of the section cannot drift apart.
- Review checks the rest of the skill text, because the project removed wording tests on purpose.

## Scrutiny Tier & Blast Radius

- **Tier:** high
- **Blast radius:** each `lets-go` run on the standard flow, because this change decides if an independent review runs. The JSON line of `lets go records` gets a key. Four skills change: `lets-go`, `lets-plan`, `lets-review-plan` and `lets-review-build`.

## Decisions

### D-1: A new file computes the `checks` key

`lets/src/go/checks.ts` holds the reader and the writer of the section **Check choices**, and `reviewChecks`, which gives the two entries:

```ts
type Check = 'plan-review' | 'code-review';
type Choice = { choice: 'run' | 'omit'; commit: string; reason: string };
type CheckEntry = {
  covered: string | null;
  since: string;
  planning: string[];
  other: string[];
  choice: Choice | null;
  due: boolean;
};
type Checks = Record<Check, CheckEntry>;
```

`records.ts` calls it when the four conditions of the spec hold, and gives the result to `walk.ts` as facts: `done`, `steps` and `disagreements` stay pure. `reviewPlanDone` splits its answer, because `due` needs the parts: whether the review is finished (rules 2 and 5, as D-6 says), whether its commit is an ancestor (rule 3), and which plan commits are no fix (rule 4).

The pull request read asks `gh` for one more field, `baseRefName`.

### D-2: The lists come from commits, not from one diff

`planning` and `other` are the paths of each commit in `<since>..HEAD` that counts. A commit does not count when it is a fix that a review named, or half of an archive and its exact revert. A merge commit gives only the paths that differ from all its parents, which `git log -z -c --name-only --no-renames` prints, so a conflict that the author resolved is in the list. The commits that a merge brought in are in the range too, and they count. So the list can be too long after a merge, and never too short. Git finds renames by default, and then prints only the new path of a moved file. `--no-renames` prints both, so a commit that moves a file out of the plan touches the plan. Without `-z`, Git prints a path with a non-ASCII character in quotes and with escapes, and such a path of the plan would then be in `other`.

The alternative, `git diff --name-only <since> HEAD`, is one call and hides an edit that a later commit undid. But it cannot leave out a fix, and a fix must not cause a second review.

### D-3: `lets` says when a choice is due

`due` joins three facts that `lets` can check: no recorded choice stands, the review does not still cover the change, and no plan review is open. The skill then needs one condition, and not a comparison of commits. This is also how the pattern `reviewed` works: when nothing was touched after a review, no choice is due. `lets-go` has nothing to ignore there, because *Check an earlier review* in both review skills keeps a review that still covers the change, whoever asks for it.

`due` is not a verdict. It says that a choice is missing, and not which one is right.

A choice that no longer stands is `null` in the output. The alternative, to print the old choice with a mark, makes each reader check the mark.

### D-4: `lets go choose-check` writes the choice

The choice has a fixed form that `lets go records` reads in a later run. So one program writes it and reads it. It takes the commit from `HEAD` itself, replaces only its own section, and sends the body to `gh pr edit <number> --body-file -`. Its `print` is the line for the user, so the line in the run and the line in the pull request are always the same.

The section looks like this:

```markdown
## Check choices

- **Plan review:** run, chosen at 7d16565. requirement: the change adds a requirement to go-records.
- **Code review:** omitted, chosen at 9c0ffee. dependencies: only package.json and the lock file changed.
```

The word `run` says what was chosen. The sections **Plan review** and **Code review** say what happened.

The alternative, to let the agent edit the body as the review skills do, adds the form and the rule for the span to `lets-go`, and a slip in the form loses the choice with no message.

### D-5: An omitted code review reaches review build in its prompt

Review build runs also when the code review is omitted, because it archives the change. `lets go step-prompt` gets `--omit-code-review`, which adds a `## Omitted review` section to the prompt. `lets-review-build` obeys that section only. The name avoids the word checks, which that skill uses for the test writer's tests.

The alternative, to let the skill read **Check choices**, changes what happens when a person runs the skill alone. Ledger row D11 says that this stays as it is.

### D-6: An open plan review cannot be omitted

A plan review with the verdict `REVISE`, or with a required change that has no fix, is not finished. `lets go choose-check` refuses to omit it, `due` is `false`, and `lets-go` gives out review plan as today. Otherwise one line in the pull request could pass over a Critical finding that a reviewer already made. To ignore a pattern is to decide that a review is not needed. It is not a way to close a review that found something.

The verdict and the count of the fix items come from the section alone. So a `REVISE` holds also when Git cannot find the reviewed commit, as in a fresh clone after a rebase. Only the test of the fix commits needs Git, and it applies only when the reviewed commit is an ancestor of `HEAD`. After a rebase, an `APPROVE_WITH_CHANGES` review whose fix items are complete is finished but covers nothing, so a new choice is due.

### D-7: An exact revert is found by its content

`lets` lists the archive commits of the change: each commit that deletes the change's `tasks.md` and adds it in the change's archive folder. For each one, it compares the raw output of `git diff-tree -r -z --no-renames` with that of each later commit. `-z` is there for the reason that D-2 gives: a quoted path does not start with the folder of the plan, so the comparison for the plan would miss it. The revert is exact when both hold the same paths with the old and the new blob and mode swapped. The comparison uses the paths of the plan for the plan, and all paths for the rest. Most changes have no archive commit in the range, and then there is one more `git log` call and no comparison.

`planCommits` leaves the pairs out, so all its callers get the same answer.

The alternative, to read `This reverts commit <sha>` from the message, trusts a text that stays when the author amends the revert. The alternative, to compare the tree of the plan at the reviewed commit and at `HEAD`, fails as soon as a fix is between them.

### D-8: The patterns are a table in `lets-go`

*Choose the checks* in `skills/lets-go/SKILL.md` holds the five patterns with the names of the spec, the rule that `lets-go` weighs them, the command, and what the reason must name. The names give the reason a fixed word that a person can find in the table.

The paths settle most choices. Some need the content: a changed `package.json` can hold a version or a script, and an edit of `design.md` can be a correction or a new decision. `lets-go` then reads `git diff <since> HEAD -- <path>` for those paths. `lets` keeps the knowledge of where the planning files are: `lets-go` reads only paths that `lets` listed.

The alternative, patterns in `lets` code, gives a verdict for each change. That is the fixed list that epic [#432 lets-go coordinates a team](https://github.com/sidereal-io/lets-spec/issues/432) rules out.

### D-9: The loop has two exceptions, for review plan and build

In *Give out the work*, the rule that passes over a step with a line or `settled` stays, and gets two exceptions: review plan and build, each when its `done` is `false`. That covers the same run and a new run. Each further pass needs a new unticked task or a new edit of the plan that no review asked for. That is a condition for a pass, and no limit on their number: a builder that edits the plan in each build makes a new choice due each time. `lets-go` can then omit the review with its reason, or raise a flag, as below.

Build needs the exception because a plan review after the build can change what must be built. Without it, no step builds that change, and review build stops at the unticked task (ledger row D20). `lets-review-plan` adds the task, because only the author of the fix knows if it needs a build.

The contracts round and the test step do not run again, so no second model family writes the tests of such a task. `lets-build` needs no new rule for this. A fix that changes a delta spec, `design.md` or a decision record already voids the `build-contracts` and `test` records, and with both `null` the builder writes the contracts and the tests itself. A fix that changes only `tasks.md` voids neither, and then the earlier tests still count.

A voided `test` record has a cost: `lets-build` then does not apply its rules that keep the test writer's tests and that ask before one is changed. So the second build can change such a test for a task that was already built. The **Test ownership** section of the pull request still lists that commit, because `lets go test-ownership` reads the trailers and not the record. An edit of the plan during the build voids the record in the same way today, and [#467 planned-adr-edit-resets-records](https://github.com/sidereal-io/lets-spec/issues/467) holds that problem. This change accepts it.

A new run with no assignment record decides from the records alone, as today, so it can give out the contracts round again.

The alternatives were to stop with a named reason, which makes the user carry each such task, and to run no plan review after the build, which reverses a part of D19.

**The missed work reaches build in its prompt.** A repeated build is a new session and knows nothing of the review. `lets go step-prompt --for build` gets three flags, one for each fact:

```bash
--missed-by 'review plan, round 3 (claude/claude-fable-5-2)' \
--missed-work 'task 2.4: the command exits 4 when the base is missing' \
--missed-evidence 'finding 1 of the Plan review section of pull request #484, fixed in 1a2b3c4'
```

With them, the prompt holds a `## Missed work` section. `lets` refuses one or two of the three, and a blank one, so a test can prove that a repeated build gets all three facts. The section also says that the unticked tasks are the work, so `lets-build` needs no new rule: the plan says what to build, and the facts say why it is open. Each value is one line, as for each other flag. The evidence names where the proof is and does not copy it.

Only `lets-go` knows if a build is a repeated one, so the skill says when to give the flags. `settled` reads only the last session of the step, so it is `false` after a repeated build that stopped. The prompt file of that build still holds its `## Missed work` section, and that is the sign for a new run. `lets go step-prompt` reads no record, and this stays so.

The alternatives:

- One file with free text, as `--dispute-file` takes. A dispute passes on one question word for word. Here `lets-go` writes the three facts itself, and `lets` cannot see in free text that one is missing.
- A file with three keys. It needs a format, a reader and a file to write, and gives the same check.
- The task alone, with no facts in the prompt. The builder then has to find out why a finished build is open again.

**A flag is a judgement, and the skill holds its signs.** The section *Raise a flag* in `skills/lets-go/SKILL.md` holds the four signs of ledger row D20. `lets-go` weighs them before it gives out review plan or build again. `lets` counts no passes, because a count would be the limit that the user does not want.

A new run or a new child did not see the earlier passes. So the section names three sources that stay: the commits on the change's folder, the **Plan review** section, and the `Flag: ` pairs in the answers files. `lets go assignments` is not one of them: it reads the record under its own repository root, and a child works in a worktree.

In a story run, the child ends with a `needs-input` report that holds one question, which starts `Flag: `. The recommendation is in the text of the question and not in `recommendation`. The epic run sends each question without that key to the user, in both question modes, so the relay needs no new rule. The alternative, `ask: true` with a `recommendation`, also reaches the user, but the epic run then prints that the step asked for input five times, which is false.

The answer comes back to a child whose step asked nothing. So *Give the answers to the step* in `story-run.md` gets one exception: a pair whose question starts `Flag: ` belongs to the session that walks the story, which does not look for it in the report of a step. That is the child, or the epic run when no child can start: `epic-run.md` sends it to the same actions. Both take the first entry that the loop does not pass over, because a second plan review can leave build contracts settled and not done.

The answer of the user reaches the delegate through the answers file of the step that the flag is about. That is how each answer travels today, so the delegate reads it as settled and as the user's. No other step gets it.

**A step that runs again keeps its answers and its count of questions.** The alternative, to clear both for each pass, asks the user again for an answer that holds for the whole run, such as the model that reviews the plan, and loses the flags that the user answered. A new run already gives an earlier run's answers to a step today.

### D-10: The flow's schema decides if there is a choice

`checks` is `null` unless the `schema:` line of `openspec/config.yaml` is `lets-standard`. This is the test that `archive-not-ready` and `lets-review-build` use today. The change's schema only says which planning files exist. A `lets-minimal` change that was archived before this change has no choice and no review, and stays without a disagreement.

### D-11: The skill text gets longer, and no smaller fix works

`AGENTS.md` asks why a change adds lines to `skills/`. The section *Choose the checks* is new text that must be somewhere, because the choice is a judgement. All that can be checked moves to `lets`: the form of the record, when a choice is due, and the rule on a revert. The rule that a plan review after the build adds a task is a judgement too, and is a few lines in `lets-review-plan`. The signs of *Raise a flag* are a judgement as well. That `lets-go` names all three facts of the missed work is checked in `lets`. The change also removes text: the sentence that `lets-minimal` skips review plan, and each limit to `lets-standard` in `lets-review-plan`. The pull request description compares the line counts.

## Risks / Trade-offs

- [A run omits a review that the change needed] → The review runs when no pattern fits or when `lets-go` is in doubt. The reason names the pattern, in the run and in the pull request, and the user owns the merge.
- [A small story gets a plan review, and costs one more session] → The user saw this cost. The `low` effort for a narrow fix stays.
- [Anyone who can edit the description can record an omitted review] → The same person can write `- **Verdict:** APPROVE` today. The section is a record, not a permission.
- [A rebase makes each recorded commit unknown] → The choice no longer stands, so `lets-go` chooses again. The reviews have the same limit today.
- [The base branch on `origin` is old, so `since` is too early] → The lists are then too long, which can only add a review. `lets go request` fetches the default branch, and nothing fetches the base of a stacked change.
- [A clone has no base branch or no merge base, as a single-branch or a shallow clone] → `lets go records` exits 4 and names the base, and the run stops with that message. `lets-build` and `lets-test` run the same command, so those steps stop too. The user fetches the base branch or the missing history, and runs `lets-go` again.
- [A plan review after the build adds a task, and the same builder writes its code and its tests] → The code review still reads the branch, unless `lets-go` omits it with a reason that the user sees.
- [The second build changes a test of the test writer and asks nobody, because the `test` record is void] → **Test ownership** lists the commit, and the user sees it before the merge. D-9 says why this change accepts it.
- [A build edits the plan each time, so reviews and builds repeat with no limit] → The user decided on no limit (D20). `lets-go` raises a flag when it sees that the work does not converge. Each new choice is printed with its reason, and `lets-go` can omit the review. Each `run` costs a review session, and a new task costs a build session. In an epic run, the story keeps its place under the limit on delegates for that time.
- [`lets-go` does not see that the work does not converge, or raises a flag too soon] → No test can prove this judgement. Outside an epic run, the `Done` line for each pass shows the user how often a step ran. In an epic run, the lines of a child stay in its session, so the user sees the passes only in the commits and in the pull request. A flag that comes too soon costs the user one answer.
- [A step that runs again gets an old answer that no longer fits, or asks a settled question again and stops the run] → The user sees the question and the answer in the run. An old answer on two `REVISE` verdicts in a row also holds for a later plan review, and then the signs of *Raise a flag* catch a review that does not converge. After five reports with questions in all passes, each question of the step goes to the user and no dispute round runs.
- [Review build asks a question after it committed code, and its next round still omits the code review] → With `--omit-code-review`, that step only finishes the change, and its fixes come from a review that did not run. A commit of code is then not expected, and the user sees each commit before the merge.
- [A merge of the default branch brings in a decision record, and review plan is no longer done] → This happens today. Now `lets-go` can omit the second review, with its reason.
- [The help, the skill and the code of `lets go records` name the same keys] → `tests/go/records.test.ts` checks the help, and the contract test reads the strings that the code needs in *Check an earlier review*.

## Migration & Rollback

No data changes form. An open pull request without **Check choices** works: a review that covers the change stays valid, and otherwise `lets-go` makes a first choice. After a rollback, the section stays in the description, and nothing reads it.

`lets` and the skills ship in one release. A project that commits its skills gets both with the next `lets sync`.
