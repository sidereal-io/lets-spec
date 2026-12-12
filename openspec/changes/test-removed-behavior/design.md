<!-- Plain language: Help the next implementer find the approach, understand the choices and act on the plan. Explain necessary technical terms. Put each risk beside its mitigation and each open question beside the decision it affects. -->

## Context

- `lets go records` decides whether the test step is due. In
  `lets/src/go/records.ts`, `deltaNeeds` reads the delta specs from
  `HEAD` and returns two booleans: `contracts`, for an ADDED, MODIFIED
  or REMOVED requirement, and `tests`, for an ADDED or MODIFIED one.
  `lets/src/go/walk.ts` carries them as the facts `needsContracts` and
  `needsTests`, and `done()` reads one for each row.
- `skills/lets-test/SKILL.md` runs the test step. Its *What to test*
  section gives REMOVED requirements no test. Its *Commit* section has a
  `No test:` paragraph for ADDED or MODIFIED requirements only, with a
  free-text reason.
- `skills/lets-build/SKILL.md`, step 4 of *Apply*, overrides the schema's
  apply instruction when a `test` record exists. Its Phase 2 override
  writes tests for every requirement the `Tested:` paragraph does not
  name, including those under `No test:`. Its tick rule needs a test to
  pass for each task.
- The schema apply instructions, which hold the requirement-coverage
  checks, are not in this change. `lets-build` overrides them, as it
  already does for the test writer's tests (ADR-029: a step skill owns
  its rules).

## Goals / Non-Goals

**Goals:**

- One rule decides both the contracts round and the test step.
- A fixed phrase marks a wording requirement, so the builder can find it
  in the test commit's message without judgment.
- The skills tell the test writer how to test a removal and how to
  rewrite a test of old behavior.

**Non-Goals:**

- No change to the schema apply instructions in `schemas/`.
- No new key or field in the output of `lets go records`.
- No test round for behavior the builder adds during the build (D10).

## Test Seams

- **Primary test seam:** `tests/go/records.test.ts`. It runs
  `lets go records` in a temporary Git repository with a stand-in `gh`
  and `openspec`, and its `planned` helper commits a delta spec. The
  `done` answers for a removal-only change are checked there.
- **Existing seams reused:** the same file already reads
  `skills/lets-test/SKILL.md` to check the `Lets-Step: test` trailer. A
  test that reads both skills for `about wording that no test can check`
  can sit beside it. The skill-text requirements about how a skill reads
  have no seam: they are wording, and review build checks them.

## Scrutiny Tier & Blast Radius

- **Tier:** medium
- **Blast radius:** the `test` done answer of `lets go records` for a
  removal-only change, and so whether `lets-go` runs the test step; the
  instructions that `lets-test` and `lets-build` give their agents; one
  `Skipped test:` line that `lets-go` prints. No data, schema or trust
  boundary changes.

## Decisions

1. **One fact for both rounds.** `deltaNeeds` returns one boolean, true
   when a delta spec has an ADDED, MODIFIED or REMOVED section holding a
   `### Requirement:` line. `Facts` replaces `needsContracts` and
   `needsTests` with one field, `changesRequirements`, and `done()`
   reads it for both rows. The early return on the first match stays.
   Keeping two fields that are always equal was the alternative; it
   leaves two names for one fact, and a later edit could split them
   again without a spec saying so.
2. **Replace the go-records requirement, do not rename it.** The old
   requirement's name says "add or change". The delta removes it and
   adds *A change needs a test step when its delta specs add, change or
   remove a requirement*, and the MODIFIED *The done key says whether
   each step is done* cites the new name. `lets-write-specs` reserves
   RENAMED for a change of name only.
3. **Mark wording with a fixed reason prefix.** A wording requirement's
   line in the `No test:` paragraph has a reason that starts
   `about wording that no test can check`, for example
   `- lets-go, The README names the test step and lets-test: about wording that no test can check, how README.md's lets-go section reads`.
   The builder treats a `No test:` line as a wording requirement only
   when its reason starts with that text; any other `No test:` line,
   such as one for a missing contract, still gets a test from the
   builder. The alternative, a separate `Wording:` paragraph, would add a
   third paragraph for both skills to agree on. The prefix keeps one
   paragraph and the existing rule that an empty paragraph is left out.
   A test checks that both skills hold the phrase.
4. **The overrides live in `lets-build`.** The wording skip in both
   coverage checks and the verify-command tick join step 4's list of
   overrides. They apply only when the `test` record is not `null`, so a
   build with no test step keeps the apply instruction's rules.
5. **The tick rule splits by the `Tested:` paragraph.** A task that
   builds a requirement the `Tested:` paragraph names keeps today's
   rule. A task that builds none, such as a task that only edits the
   README for a wording requirement, is ticked when its planned verify
   command passes after the task's code, and the builder's own tests for
   its requirements, if any, pass too.
6. **How `lets-test` tests a removal.** Its *What to test* section adds
   REMOVED requirements. The test reads the expected behavior from the
   main spec's requirement of the same name and from the delta's
   **Reason** and **Migration**, which the test writer may already read.
   The skill tells it to pair each absence check with a check that the
   boundary still runs, so a test of "the output does not name X" cannot
   pass on an empty output. When the removal test passes at once, the
   existing rule for behavior that already exists applies: commit
   nothing, stop `failed`.
7. **How `lets-test` rewrites old tests.** A new paragraph in *What to
   test* tells the test writer to search the project's tests for the
   behavior a MODIFIED or REMOVED requirement changes, rewrite each one
   it finds, never delete or skip it, and name it on the requirement's
   `Tested:` line. *What to change* already allows changes to test
   files.
8. **Prose follows the rule.** `lets go records --help` in
   `lets/src/main.ts` says a change needs a test step in the same case
   as a contracts round. `skills/lets-go/SKILL.md` changes its summary,
   the step-table paragraph on when test is done without a session, and
   the `Skipped test:` line to
   `Skipped test: no test step is due: the delta specs add, change or remove no requirement, or a task is already ticked.`
   The README's `lets-go` section says the same.

No decision here needs an ADR: each is cheap to reverse, and ADR-045
and ADR-046 already record how the two steps find their commits.

## Risks / Trade-offs

- [A test writer calls a testable requirement wording, so the behavior
  goes untested] → The definition is narrow (D7): any scenario that
  names output or exact text needs a test. The `No test:` lines are in
  the commit message, where review build reads them.
- [The builder misreads a `No test:` line for a missing contract as
  wording, and writes no test] → Only the fixed prefix marks wording,
  and a test checks that both skills hold the same text.
- [An absence test passes for the wrong reason, such as a crash with no
  output] → The skill pairs each absence check with a check that the
  boundary still runs.
- [A change in progress changes route] → A removal-only change whose
  contracts round ran before this release, with no task ticked, now
  gets a test step. That is the intended result, and the test step
  refuses to run once a task is ticked.
- [The existing tests in `tests/go/records.test.ts` that expect `test`
  to be done for a removal-only change start to fail] → By D4 the test
  writer rewrites them in its `test:` commit, and the code change makes
  them pass.

## Migration & Rollback

N/A. Nothing changes shape. Reverting the change restores the old done
answer and skill text; a test commit already on a branch stays valid.
