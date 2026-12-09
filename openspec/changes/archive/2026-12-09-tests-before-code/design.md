<!-- Plain language: Help the next implementer find the approach, understand the choices and act on the plan. Explain necessary technical terms. Put each risk beside its mitigation and each open question beside the decision it affects. -->

## Context

- The build's method lives in the `apply` instruction of
  `schemas/lets-standard/schema.yaml` and `schemas/lets-minimal/schema.yaml`.
  Today both say "Work on each task with the `lets-verify-contracts` skill,
  in its three phases: write the contracts, then the code, then black-box
  and invariant tests", and "Commit each task on its own". The two
  instructions are identical in these paragraphs, apart from subagents
  (standard only) and the Deviations Ledger (standard only).
- `skills/lets-verify-contracts/SKILL.md` is #304's text word for word
  today: a diff against the fenced block in #304's body is empty.
- No test reads these sentences. The change
  `skill-wording-is-reviewed` deleted the phrase tests, and review checks
  wording since. The Node contract checks under `tests/contracts/` still
  check every link, skill name, `lets` command, `gh` command, template
  path and `lets backlog` field a text names.
- `lets go records` takes the build's record from the last commit that
  changes `tasks.md` (`lets/src/go/records.ts`), and `lets-go`'s step table
  calls it the "last task commit". The last Phase 3 commit ticks the last
  task, so it stays that commit. No `lets` code changes.
- Text outside the apply instructions that states the old order:
  `skills/lets-write-tasks/SKILL.md` (description and *Size*), both
  `schemas/*/templates/tasks.md` comments, `skills/lets-build/SKILL.md`
  (description and *Apply*) and three rows of `README.md` (the
  `lets-build` row of *The step skills*, the *Building* row and the apply
  stage's row of *The flows*).

## Goals / Non-Goals

**Goals:**
- Both apply instructions give a build agent the same three phases, the
  same commit pattern and the same rules for the failing tests, so the
  two flows differ only where they already differ.
- A build that stops and resumes can tell from the branch which phase
  each pending task is in.
- The phase order reads the same in every shipped text.

**Non-Goals:**
- Another session writing the tests (#374). This change leaves Phase 2 in
  the builder's session.
- A check that blocks the builder from editing its own tests. The rule is
  an instruction here; #370 plans a check for the test writer's tests.
- Changing `lets` code, the step table or the review skills.
- Rewriting this repository's existing tests.

## Test Seams

- **Primary test seam:** the reader. Each task's verify command searches
  the edited file for the sentences the spec scenarios name, as the change
  `review-guidance-stays` did, and the plan review and code review read
  the wording. This follows the project's choice in
  `skill-wording-is-reviewed`: no new phrase test in `tests/`.
- **Existing seams reused:** `pnpm test` (the Node contract checks, which
  catch a broken link, skill name or template path in the edited texts),
  `nix flake check` (builds both flows and syncs a project), and
  `mise run check` (OpenSpec validation of the specs and the changed
  schemas). For the skill, a one-off diff of its *Hard Rules* and *Exit
  Criteria* sections against the skill on `main`, which is #304's text (D-3).

## Scrutiny Tier & Blast Radius

- **Tier:** medium
- **Blast radius:** the prose of two schemas, two templates, three skills
  and the README. Every project gets the new build order at its next
  `lets sync`, and its build's commit history changes shape. No code,
  data, contract or trust boundary changes.

## Decisions

### D-1: Rewrite the middle of both apply instructions as one block

In both apply instructions, replace everything from the paragraph that
starts `Read brainstorm.md` through the paragraph that starts
`Tick a task` with the block below. Keep the paragraphs before it (plain
language, domain language, `The lets-build skill runs this step`) and after
it (departures from the plan, and `When every task is done, stop`) as they
are. The two schemas differ only where marked.

```text
Read brainstorm.md, design.md, the specs and tasks.md. Then build the
pending tasks with the `lets-verify-contracts` skill, one phase at a time
across the whole change:

1. Phase 1, Constrain: write the contracts of every pending task, in task
   order. Where the static check or a test needs a body to compile or
   import, give each new entry point a stub that only fails, such as one
   that throws "not implemented". A stub holds no logic. Run the static
   checks the project has, such as its type checker or linter. When it has
   none, Phase 1 ends once the contracts are written down: signatures,
   usage text or spec scenarios, and the skill's first exit criterion is
   met. Phase 2's failing black-box test then shows what the code must do.
2. Phase 2, Verify: write the black-box and invariant tests of every
   pending task, at public boundaries, before any of its code. Run them.
   Each must fail because the behavior it checks is missing. A test that
   fails on a Phase 1 stub fails for that reason; a test that does not
   compile or import has not run yet.
3. Phase 3, Synthesize: write the code task by task, in order, until each
   task's tests pass. You may run `[parallel]` tasks in concurrent
   subagents once the sections they depend on are done. Work Phases 1 and
   2 yourself.

When you resume a build, keep what the branch already holds: a pending
task whose contracts are already committed goes on to Phase 2, and one
whose contracts and failing tests are already committed goes straight to
Phase 3.

Take each expected value in a test from the spec or a worked example, never
from the code's own logic. Code takes its external clients, such as an HTTP
client or the clock, as inputs, so a test can pass in a substitute.

A Phase 2 test that passes before its code exists is wrong. Rewrite it
until it fails because the behavior is missing. If the behavior turns out
to exist already, stop and ask the user, because the plan assumed it was
missing.

In Phase 3, change a test from Phase 2 only to fix a mistake in the test
itself, and record the fix under `## Deviations Ledger` in tasks.md. Never
change an expected value to match what the code produces, and never delete
or weaken a test to make it pass.

The skill's exit criteria check spec coverage only for the requirements the
task builds. The integration task, which runs last, checks that every
requirement in the change's specs has at least one black-box or invariant
test. In Phase 3, the last exit criterion, that the full test suite
passes, allows the failing Phase 2 tests of tasks not yet built. The
integration task runs the full suite, and every test must pass.

Tick a task `- [x]` only with its evidence on the same line, such as
`(✓ <command> passed)`. Never tick ahead. Tick a behavior task in Phase 3,
when its test passes after its code exists. Tick a shared-contracts task in
Phase 1, when the static check passes.

Commit in this pattern:

- one commit for all Phase 1 contracts, with its real type, such as
  `feat:`, and the ticks of the shared-contracts tasks;
- one `test:` commit for all Phase 2 tests, while they fail;
- one commit per task in Phase 3, with its real type, `feat:`, `fix:`,
  `refactor:` or `test:`, holding the task's code and its ticked checkbox.

A phase that changes no file makes no commit. Hold a `## Deviations
Ledger` note from Phase 1 or Phase 2 until the first Phase 3 commit: before
a task is ticked, `lets-go` reads an edit to tasks.md as a change to the
plan. If you stop before then, put the note in what you tell the user.
If a commit hook refuses the Phase 2 commit, for example because it
runs the tests, stop and tell the user. Never bypass the hook, for example
with `--no-verify`.
```

On `lets-minimal`:

- The first paragraph reads `Read brainstorm.md, the specs and tasks.md.`
  (no design.md).
- Item 3, Phase 3, ends `Work every task yourself: no subagents.` in place
  of the `[parallel]` sentence and `Work Phases 1 and 2 yourself.`
- The Phase 3 test-fix paragraph says `and record the fix in the message
  of that task's commit` in place of `and record the fix under
  ## Deviations Ledger in tasks.md`, because the flow has no ledger.
- The commit paragraph leaves out the sentence that starts `Hold a`,
  because the flow has no ledger and no plan review.

Alternatives: keep "work each task through three phases" and add a
sentence that Phase 2 is batched. Rejected: an agent reads the first
sentence as the method, and the order is the whole point of the change.

### D-2: Run subagents only in Phase 3

On `lets-standard`, `[parallel]` tasks may run in concurrent subagents in
Phase 3 only. The builder writes every contract and every test itself.

Alternatives: allow subagents in Phase 2 too. Rejected: Phases 1 and 2
each end in one commit, a single author keeps the tests consistent with
each other, and #374 replaces Phase 2 with one test writer's session
anyway, so parallel test writing would be undone by the next story.

### D-3: Edit only what the new order makes false in `lets-verify-contracts`

Make these edits to `skills/lets-verify-contracts/SKILL.md`, and no
others (ledger D5):

| Where | Today | After |
|---|---|---|
| `description` | `a Constrain-Synthesize-Verify workflow` | `a Constrain-Verify-Synthesize workflow` |
| Title | `# Constrain, Synthesize, Verify` | `# Constrain, Verify, Synthesize` |
| Opening paragraph, last sentence | `…constrain the solution space with types and contracts first, synthesize the implementation cleanly, and verify behavior at public boundaries.` | `…constrain the solution space with types and contracts first, verify behavior at public boundaries with tests that fail until the code exists, and then synthesize the implementation cleanly.` |
| Phase order | Phase 2 Synthesize, Phase 3 Verify | The Verify section moves before Synthesize. Headings: `## Phase 2: Verify (Black-Box & Invariants)` and `## Phase 3: Synthesize (Implementation)`. |
| Verify's opening sentence | `Verify the implementation strictly against the **original specification**, not the internal code structure.` | `Write these tests before the implementation, strictly from the **original specification** and the Phase 1 contracts, not from any internal code structure. Run them: each must fail because the behavior is missing, and pass once Phase 3 builds it.` |
| Verify's *3. Targeted Unit Tests (Exception Only)* | Two bullets: the complex pure function, and the regression bug fix | Only the regression bullet, which ends `(reproduce the bug at the lowest *public* boundary possible; Phase 3 fixes it).` in place of `…possible, then fix it).`, because no code changes in Verify |
| Synthesize | Items 1 to 3 | Items 1 to 3 unchanged, plus `4. **Targeted Unit Tests (Exception Only):** The one exception to item 2: once it exists, a pure function with complex branching logic that is awkward to trigger from the public boundary may get a narrow unit test.` |

The opening paragraph is not in D5's list, but it states the old order as
a sequence, so the new order makes it false. *Hard Rules* and *Exit
Criteria* stay byte for byte. The skill on `main` is #304's text word for
word, so the build task checks them against `main`, with no network:

```bash
diff <(git show main:skills/lets-verify-contracts/SKILL.md | sed -n '/^## Hard Rules/,$p') <(sed -n '/^## Hard Rules/,$p' skills/lets-verify-contracts/SKILL.md)
```

Alternatives: rewrite the skill freely into the project's plain-language
style. Rejected by D5: the skill keeps #304's voice, and a small diff is
easy to review against the source.

### D-4: Describe the order in the other texts with the same words

| File | Change |
|---|---|
| `skills/lets-write-tasks/SKILL.md` | `description`: `…so that an agent can build them one at a time, contract first.` becomes `…so that an agent can build them contract first, then test, then code.` *Size*, second bullet: **One task is one behavior, taken through contract, black-box test and code:** its contract, then the black-box or invariant test that proves it at a public boundary, which fails, then the code that makes it pass. The build runs each phase for every task before the next phase starts, so a task's phases do not run back to back; the task is done when its test passes after its code exists. The bullet's last two sentences, on not splitting phases and on "and", stay. The intro's `picks up one task at a time` becomes `reads each task on its own`, because Phases 1 and 2 span every task. |
| `schemas/*/templates/tasks.md` | The comment's second sentence becomes `One task is one behavior: its contract, its black-box test, then its code.` |
| `skills/lets-build/SKILL.md` | `description`: `Runs openspec-apply-change, contract first, and stops…` becomes `Runs openspec-apply-change: contracts first, then failing tests, then the code. Stops…`. *Apply*: `The schema's apply instruction works each task with the lets-verify-contracts skill.` becomes `The schema's apply instruction builds the change with the lets-verify-contracts skill: every task's contracts first, then every task's failing tests, then the code, task by task.` |
| `README.md` | `lets-build` row: `Builds the tasks: contracts first, then failing tests, then the code. Stops when every task is ticked.` *Building* row, both columns: `Contracts, then failing tests, then code`. Apply stage row: `Writes every task's contracts, then every task's failing tests, then the code task by task.` with output `One commit for the contracts, one for the tests, then one per task`. |
| `openspec/specs/contract-first-builds/spec.md` | `## Purpose` becomes `Say how the build step works a change: it fixes every task's contracts first, writes every task's black-box and invariant tests next and commits them failing, and writes the code task by task last, instead of writing a failing unit test before each piece of code.` A delta cannot change an existing Purpose, so the build edits the main spec directly, as the schema's specs instruction says. |

### D-5: Remove and add the skill requirement; keep the other headings

In the `contract-first-builds` delta, *Ship the contract-first skill as
written* is removed and *Order the contract-first skill Constrain, Verify,
Synthesize* added, because the old name says "as written" and no longer
holds. *Build each task contract first* and, in `task-planning`, *Size a
task as one behavior through contract, code and test* keep their headings
under MODIFIED: each name is still true, and archive matches a MODIFIED
requirement by its heading.

## Risks / Trade-offs

- [A build that stops mid-Phase 3 resumes and rewrites Phases 1 and 2] →
  D-1's resume paragraph: a pending task whose contracts and failing tests
  are committed goes straight to Phase 3.
- [Batched tests make a long change's Phase 2 commit large] → Accepted. The
  task list caps a change at twelve tasks, and #374 needs exactly this one
  cut point.
- [The builder writes its own tests, so it can still shape them around the
  code it plans] → Accepted for this story. The tests are committed before
  the code, so review build can see them unchanged; #374 moves them to
  another family.
- [A commit hook that runs the tests blocks Phase 2 in some projects] →
  The builder stops and tells the user (ledger D9). The user can relax the
  hook for the branch; the run never bypasses it.
- [The skill's opening paragraph changes, though D5 did not list it] → D-3
  names the edit and its reason, so the plan review can reject it.

## Migration & Rollback

N/A for data. Projects pick up the new order at their next `lets sync`. A
change whose build has already started keeps its committed tasks; its
remaining tasks follow the new order. To roll back, revert the commits and
release again.
