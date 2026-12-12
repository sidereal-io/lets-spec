<!-- Plain language: Help the next implementer find the approach, understand the choices and act on the plan. Explain necessary technical terms. Put each risk beside its mitigation and each open question beside the decision it affects. -->

## Context

#374 added the test step. Three parts decide how it runs today:

- `lets go records` (`lets/src/go/records.ts`) decides whether the step
  is due. `deltaNeeds` reads the delta specs from `HEAD` and sets
  `needsTests` when an ADDED or MODIFIED section holds a requirement.
  `walk.ts` turns `needsTests`, the tick state and the `test` record
  into `done.test`.
- The `test` record (`testRecord`) is the newest `Lets-Step: test`
  commit on the ancestry path after the contracts commit. With no
  contracts commit, it is always `null` (ADR-046).
- `lets-test` stops when the `build-contracts` record is `null`, and
  `lets-build` *Apply* step 2 skips the test commit when that record is
  `null`.

So a bug whose fix changes no spec gets no test step: no delta spec
asks for one, and with no contracts commit the record cannot exist.

The backlog knows the issue's Kind. `lets backlog item` prints it in
its `kind` field. Nothing on the branch records it, and the ledger
(D12) says later steps read the branch, not the backlog.

OpenSpec 1.13 parses `.openspec.yaml` with a non-strict schema: it
ignores keys it does not know. A test in this session added a line to
this change's `.openspec.yaml`, and `openspec status` and
`openspec instructions apply` still worked.

## Goals / Non-Goals

**Goals:**

- A change records its issue's Kind once, at the plan step, where
  `lets go records` and `lets-test` can read it from Git.
- `lets go records` alone decides whether the test step is due, for a
  bug as for any change. No skill adds a rule of its own.
- The code round keeps the reproduction, with or without a contracts
  round.

**Non-Goals:**

- No new step, record key or trailer. The reproduction lives in the
  existing `test` step and its `Lets-Step: test` commit (D2).
- No rule that reads a schema's name (D1).
- No back-fill of the Kind on changes already planned. They keep
  today's behavior.
- No change to `lets go step-prompt`: the test step's prompt already
  holds the `Key:` line the test writer needs.

## Test Seams

- **Primary test seam:** `tests/go/records.test.ts`, which runs
  `lets go records` as a program in a temporary Git repository with
  stand-in `gh` and `openspec`. It covers the new `issue_kind` rule, the
  `test` record without a contracts commit, and the help text.
- **Existing seams reused:** the text checks under `tests/contracts/`
  (`texts.test.ts`, `fields.test.ts`) for the skill and schema wording
  the specs name. The behavior of `lets-test`, `lets-build` and
  `lets-plan` is skill text: the specs' reader scenarios are checked
  there or by review build.

## Scrutiny Tier & Blast Radius

- **Tier:** medium
- **Blast radius:** `lets go records` (`records.ts`, its help in
  `main.ts`); the skills `lets-test`, `lets-build`, `lets-plan` and
  `lets-go`; the brainstorm instruction of both schemas; the README. One
  new key in each new change's `.openspec.yaml`. No change to the
  `lets go records` output's shape.

## Decisions

### D-1: Record the Kind as `issue_kind: <Kind>` in `.openspec.yaml`

The brainstorm instruction of both schemas adds the line
`issue_kind: <kind>` to `.openspec.yaml`, from the `kind` field that
`lets-plan` kept, in the commit that adds `brainstorm.md`. Every Kind is
recorded, not only Bug: the line says what the issue was, and only
`issue_kind: Bug` changes a rule.

- **Why `.openspec.yaml`:** the test writer may already read it, and
  `lets go records` already reads the `schema:` line of the same file.
  Any other file under the change folder is outside what the test
  writer may read.
- **Why `issue_kind`, not `kind`:** OpenSpec owns this file's schema.
  A plain `kind` key is more likely to collide with a key OpenSpec adds
  later.
- **Why the brainstorm instruction, not `lets-plan`:** `openspec new
  change`, inside `openspec-propose`, creates `.openspec.yaml`, after
  `lets-plan` hands over. The brainstorm instruction already uses a
  field that `lets-plan` kept, the `reference` field, in the same way.
- **Alternatives:** a `lets go records` read of `lets backlog item`
  (rejected by D12: the records would depend on the network and on a
  field someone can change after planning); a line in `proposal.md` or
  `brainstorm.md` (the test writer may not read them).

This decision gets an ADR: other steps will read the key, and changes
in flight carry it.

### D-2: Read the key from `HEAD`, line by line

`lets go records` reads `openspec/changes/<name>/.openspec.yaml` from
the tree of `HEAD` with `git cat-file`, as `deltaNeeds` reads the delta
specs, and matches the line `issue_kind: Bug` with trailing spaces and
tabs removed. It reads the file only when the change state is `ready`,
in the same call as the delta specs. The result ORs into `needsTests`:
`walk.ts` needs no change.

- **Alternative:** `schemaLine`, which reads the working tree. Rejected:
  a step's `done` answer must not change with an uncommitted edit, as
  for the delta specs.

### D-3: Without a contracts commit, anchor the `test` record like the `build-contracts` record

When the `build-contracts` record is `null`, the `test` record is the
newest `Lets-Step: test` commit whose tree holds the change's
`tasks.md`, voided by a later plan change. Build this by generalizing
`contractsRecord` into a helper that takes the trailer value, and call
it for `test` only when the contracts record is `null`. When it is not
`null`, the ancestry-path rule of ADR-046 stays as it is.

- **Why not only for a bug:** the anchor needs no extra read, works
  after archive and in every change state, and keeps the rule free of
  the Kind. For a change that needs a contracts round, a test commit
  before any contracts commit is an odd state, not a normal one:
  `lets-test` refuses it (its check 5), and once a contracts round
  runs, the ancestry-path rule leaves that commit out again.
- **Alternative:** a test record anchored on the commit that added
  `tasks.md`. Rejected: it would survive a plan change, which must void
  tests written against the old plan.

This amends ADR-046's rule that the record is always `null` without a
contracts commit. The ADR step records it.

### D-4: `lets-test` check 5 reads `done.build-contracts`

Check 5 becomes: the `build-contracts` record is not `null`, or `done`
maps `build-contracts` to `true`. `lets go records` already sets
`done.build-contracts` to `true` when a change needs no contracts round,
so the skill adds no rule of its own. With a ticked task, check 4 has
already stopped the step.

### D-5: The reproduction's place in the test commit

The bug gets a `- bug <label>` line in the commit's `Tested:` or
`No test:` paragraph, with the `label` field of `lets backlog item`,
such as `#412`. `lets-build` matches that line to keep the
reproduction and to decide when the fix task can be ticked. The test
writer finds the key from the prompt's `Key:` line, or with
`lets backlog find <name>`, as `lets-plan` does.

### D-6: `lets-build` reads the `test` record in every case

*Apply* step 2 stops skipping step 4 when the `build-contracts` record
is `null`. Step 4's overrides then apply whenever the `test` record is
not `null`. Step 3, the hand-off from the contracts round, still runs
only with a contracts commit.

## Risks / Trade-offs

- [A future OpenSpec rejects unknown keys in `.openspec.yaml`] →
  `tests/openspec/compat.test.ts` pins OpenSpec's behavior; add a case
  there that runs `openspec status` on a change with an `issue_kind`
  line, so an upgrade that breaks it fails a test.
- [The issue's Kind changes after planning, such as a Story re-shaped
  as a Bug] → the branch keeps the Kind it was planned with. Editing
  `issue_kind` in `.openspec.yaml` is a plan change, which voids the
  contracts and test records, so the steps run again.
- [The test commit's tree check ties a commit to the change by
  `tasks.md`, but a bug on `lets-minimal` may reach the test step before
  `tasks.md` exists] → it cannot: the test step runs only when the
  change state is `ready`, which needs `tasks.md`.
- [A bug the test writer cannot reproduce stops the run with `failed`]
  → the reason names the bug and the test, so the user can fix the
  issue's **How to reproduce** and run `lets-go` again.

## Migration & Rollback

No data migration. Changes planned before this ships have no
`issue_kind` line and behave as today. A user who wants a reproduction
on such a bug can add `issue_kind: Bug` to its `.openspec.yaml` before
the build: a plan change, so the contracts round runs again if one ran.

Rollback is a revert of the change's commits. A change planned in
between keeps its `issue_kind` line, which OpenSpec and the old
`lets go records` ignore.
