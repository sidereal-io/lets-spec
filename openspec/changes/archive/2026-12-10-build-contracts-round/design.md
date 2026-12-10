<!-- Plain language: Help the next implementer find the approach, understand the choices and act on the plan. Explain necessary technical terms. Put each risk beside its mitigation and each open question beside the decision it affects. -->

## Context

- `lets-go` walks one step table: `plan`, `review-plan`, `build`,
  `review-build`. `lets go records <name>` decides each row's done
  answer and prints each row's record; the walk reads nothing else
  (`lets/src/go/records.ts`, `lets/src/go/walk.ts`).
- Each row runs one fresh session with `lets delegate step run`. The
  prompt comes from `lets go step-prompt`
  (`lets/src/go/step-prompt.ts`), which checks `--for` against the
  `lets delegate` intents.
- `lets delegate step run --for build` adds an `## Author` section to the
  prompt, so every commit the build session makes carries
  `Co-Authored-By: <model>` (ADR-044). A contracts round that runs with
  `--for build` gets the same line.
- Both apply instructions build in three phases: every pending task's
  contracts, then every pending task's failing tests, then the code task
  by task. A resumed build already skips contracts and failing tests that
  the branch holds. The schemas stay as they are (D5).
- Review plan's done rule 4 (`reviewPlanDone` in
  `lets/src/go/plan-review.ts`) already defines "a commit that changes the
  plan": it touches `openspec/changes/<name>/` or `docs/decisions/`, and
  once `HEAD`'s `tasks.md` holds a ticked task, an edit to `tasks.md` does
  not count (D4).
- A `lets-minimal` change has no `proposal.md`, so `openspec show
  <name> --json --deltas-only` fails on it. The delta specs must be read
  some other way (D1).
- `lets-go` and `lets` ship in one release, so `lets go records` output
  can change shape in step with the skill.

## Goals / Non-Goals

**Goals:**

- For a change whose delta specs add, change or remove a requirement,
  `lets-go` runs the contracts round, then the code round, each in its
  own session, on any schema.
- A rerun finds where the build stopped from Git alone.
- A plan that changes after the contracts round gets a new contracts
  round before the code round.

**Non-Goals:**

- The test step (#374) and anything it needs beyond a contracts commit
  of its own.
- Any change to the schemas' apply instructions, to `lets delegate`, or
  to what `lets-build` does when someone runs it alone (D10).

## Test Seams

- **Primary test seam:** `tests/go/records.test.ts`. It runs
  `lets go records` as a program in a temporary Git repository with a
  stand-in `gh` and a stand-in `openspec`. The new record, the
  needs-a-round rule, the done answer and the `null-record` exception
  are all observable there. The helper's `commit` needs one addition:
  a way to make an empty commit, for the empty contracts commit.
- **Existing seams reused:**
  - `tests/go/step-prompt.test.ts` for the `build-contracts` prompt, its
    flags and the help. It also holds the check that `lets-build` holds
    the prompt's words `in its contracts round`.
  - `tests/go/records.test.ts` also holds the check that `lets-build`
    holds the trailer the command reads. The test imports the trailer's
    key and value from `lets/src/go/records.ts`, so a rename on either
    side fails it.
  - `tests/go/records.test.ts`'s `help` tests gain the new names that
    *The help says what each record holds* lists.
  - Of the contract tests in `tests/contracts/`, `links.test.ts` checks
    the edited skills' links, the new `#build-round` link included,
    `terms.test.ts` checks the *Build round* copy in `terms.md`, and
    `fields.test.ts` reads the new skill text. No contract test checks
    `lets-go`'s fixed lines, its `## Placeholders` table or which line
    first mentions a glossary term. Task 4.2's verify command searches
    for the fixed lines and the `#build-round` link, and review checks
    the rest.

Name each new test so it starts with what it checks, such as
`the build-contracts record` or `the build-contracts done answer`, so a
task can run only its own tests with `--test-name-pattern`.

## Scrutiny Tier & Blast Radius

- **Tier:** medium. One subsystem, `lets go` and the `lets-go` and
  `lets-build` skills, on patterns that exist. It adds one record format
  that a skill writes and a command reads, and one row to the walk.
- **Blast radius:** `lets go records`, `lets go step-prompt` and their
  help; `skills/lets-go/SKILL.md`, `references/epic-run.md` and
  `references/story-run.md`;
  `skills/lets-build/SKILL.md`; the README. `lets delegate`, the backlog
  commands and both schemas are untouched. Anything else that parses
  `lets go records` output sees a new key.

## Decisions

### 1. A `build-contracts` row, started with `--for build`

The step table gets a row `build-contracts` between `review-plan` and
`build`. Its printed name is "build contracts". Both build rounds start
with `lets delegate step instructions --for build` and
`lets delegate step run --for build`, so both read
`delegate.build.guidance` and both credit the build model. Their session
labels differ: `<name>-build-contracts` and `<name>-build`. This fits
`lets-go`'s existing split between `<step>` (the row, used for
`lets go step-prompt --for`, `--name` and file names) and `<for>` (the
`lets delegate` intent): `<for>` is `build` for build contracts, as it
is for review build.

`lets go step-prompt` accepts `--for build-contracts`, with the same
flags as `build`. It is a value of `lets go step-prompt` only, not a
`lets delegate` intent, so no resolver entry, guidance key or time limit
changes. In code, `step-prompt.ts` keeps its own list of `--for`
values: the intents, with `build-contracts` after `review-plan`. Help and
errors list them in that order. `SKILL` and `STEP_FLAGS` gain an entry
for it, equal to `build`'s.

The prompt's `## What to run` says ``Invoke the `lets-build` skill for
the change `<name>`, for issue #<i>, in its contracts round, and stop
where it stops.`` That is how the prompt says which round runs (D5). The
code round's prompt is the `build` prompt as it is today.

*Alternative:* a `build-contracts` intent in `lets delegate`. It would
add a guidance key, a resolver entry and a time limit for what is still
the build step, and let the two rounds run different models by
configuration. Nothing asks for that.

*Alternative:* one row whose done answer has three values. The walk
reads one boolean per row today; two rows keep it that way.

### 2. The record is a commit trailer

ADR-045 records this decision. The contracts commit carries the trailer
`Lets-Step: build-contracts` in its last paragraph, with the
`Co-Authored-By` line (D3). `lets go records` finds the newest commit
reachable from `HEAD` whose trailers hold that line, as Git parses
trailers, and whose own tree holds `openspec/changes/<name>/tasks.md`
(D14). It voids that commit when it or a later commit changed the plan
(decision 3).

Reading:

1. Run
   `git log -i --grep=Lets-Step: --format=%H%x00%h%x00%as%x00%(trailers:key=Lets-Step,valueonly,unfold,separator=%x1F) HEAD`.
   `-i --grep` keeps only the commits whose message holds `Lets-Step:`
   in any case, so the output grows with the contracts commits, not
   with the whole history. It is only a filter: it also keeps a commit
   whose `Lets-Step:` line is in the body. `%(trailers:key=...)` then
   decides. It matches the key in any case, as `git interpret-trailers`
   does, and reads only the trailer block, so a `Lets-Step:` line in
   the body gives no value. `unfold` joins a folded trailer's
   continuation lines into its value, so each commit prints one line,
   and `separator=%x1F` puts the unit separator, which no commit
   message holds, between two `Lets-Step` trailers of one commit.
2. Walk the lines newest first. Split each line's values on `\x1F`,
   never on `,`, and keep a line with a value that equals
   `build-contracts` once trimmed. So `Lets-Step: plan, build-contracts`
   is one value, `plan, build-contracts`, and does not count, as
   `git interpret-trailers --parse` reads it. When none is kept, the record
   is `null`, and the command runs no step below.
3. Check every kept commit's tree in one process: run
   `git cat-file --batch-check` with one line
   `<full hash>:openspec/changes/<name>/tasks.md` per kept commit on
   stdin, newest first. Git prints one line per input line, in order:
   `<oid> blob <size>` when the tree holds the file, and
   `<input> missing` when it does not, and exits 0 either way. A
   non-zero exit, a timeout, a signal or a line count that differs from
   the input is a failed read, and the command exits 4, as for any
   read that fails. Take the first kept commit whose line's second
   field is `blob`. A line `<input> missing`, or a `tree` at that path,
   does not count. When no line has `blob`, the record is `null`.
   `records.ts` calls `io.execFile` with its `input` option for this
   one call, since `exec` and `runner` in `read.ts` pass no stdin.
4. Void it when the commit itself changes a plan path, `tasks.md`
   included: `git diff-tree -r --no-commit-id --name-only --no-renames -z <full hash> -- openspec/changes/<name>/ docs/decisions/`
   prints a path.
5. Void it when a later commit changes the plan, with the shared helper
   of decision 3 over `<full hash>..HEAD`.

The trailer's key and value are exported constants of `records.ts`,
which steps 1 and 2 use and the trailer test imports (decision 5).

Why the tree check: the trailer names no change, so another change's
contracts commit, merged into the default branch, is reachable from
every later branch. Without the check, a new branch, or a `skip_specs`
change, would take that commit as its own record, and `lets-build`'s
code round, which takes its contracts commit from this record, would
copy its notes. A change's contracts round runs after
its plan is committed, so its contracts commit's tree always holds its
own `tasks.md`. A commit from before this change's plan, on the default
branch or on the branch a stacked change starts from, never does.

The record holds `commit` and `date`, as the `plan` and `build` records
do. The output's keys become, in order: `plan`, `review-plan`,
`build-contracts`, `build`, `review-build`, `done`, `disagreements`,
`pull-request`.

*Alternative:* a line in the pull request's body, as the closed plan for
#374 used. A session must then edit the body without dropping other
sections, and a body line survives a reset that drops its commit.
*Alternative:* infer the round from the commit pattern. A build that ran
in one session leaves the same pattern, so a rerun could not tell them
apart.
*Alternative:* the change's name in the trailer, as
`Lets-Step: build-contracts <name>`. It ties the commit to the change as
well, but the trailer's format, which ADR-045 and #374 build on, would
change, and a session must copy the name exactly.
*Alternative:* read only the commits in `<base>..HEAD`. A branch with no
pull request yet has no base that `lets go records` can read, and a
base that moves changes the answer.

### 3. "Since the plan last changed" reuses review plan's rule 4

The rule in `reviewPlanDone` that lists commits changing the plan after
a given commit moves into an exported helper in `plan-review.ts`, used
by both review plan's rule 4 and the `build-contracts` record. Same
paths, same `tasks.md` exception once `HEAD` holds a ticked task, same
`git log` call. Review plan's behavior does not change; its existing
tests guard that.

The helper returns the list before rule 4 sets the fixes aside, and the
`build-contracts` record uses that list as it is. A commit that the
**Plan review** or **Code review** section names as a fix still voids
the record: a fix that edits design.md or a spec changes the plan that
the contracts were written for, so the contracts round must run again.
Review plan alone sets fixes aside, because a fix answers its own
review.

The contracts commit itself is checked without the `tasks.md`
exception (decision 2, step 4). The exception is there because each
task's commit ticks `tasks.md`. The contracts round ticks no task, so
any change it makes under `openspec/changes/<name>/` or
`docs/decisions/` voids its own record. Applying the exception to it
would let a contracts commit that ticks task 1.1 put a `- [x] ` line in
`HEAD` and so hide its own edit.

The contracts round never edits those paths (decision 5), so the
contracts commit never voids review plan, and the code round's ticks and
Deviations Ledger notes never void the contracts record.

After archive, the archive commit moves `openspec/changes/<name>/`, which
changes the plan, so the record is `null`. Every row is done after
archive anyway, and the Skip line for a `null` record with `build` done
says no round is on record since the plan last changed, which is true.

### 4. When a change needs a contracts round

`lets go records` lists `openspec/changes/<name>/specs/` in `HEAD`'s tree
with `git ls-tree -r --name-only -z`, splits the output on NUL as
`records.ts` does for other path lists, keeps each path that ends
`/spec.md`, and reads each with `git cat-file blob`. It splits each file
into lines on `/\r?\n/`, as `plan-review.ts` does, and compares each
line with its trailing spaces and tabs removed (`trimEnd()`), so a
heading with a trailing space still counts. A change needs a
round when one file has an `## ADDED Requirements`, `## MODIFIED Requirements` or
`## REMOVED Requirements` line followed, before the next `## ` line, by
a line that starts `### Requirement:` (D6, D8). It reads the files only
when the change state is `ready`: when `blocked`, the plan is not done
and the row is not done; when `all_done`, the row is done (D11).

Reading `HEAD`'s tree, not the working tree, matches how the other
records read Git, and an uncommitted spec is a `dirty-tree`
disagreement anyway. Reading with `git` keeps the stand-in `openspec`
called only with `instructions apply`, as the go-records spec says.

*Alternative:* `openspec show <name> --json --deltas-only`, which lists
each delta's operation. It fails on a `lets-minimal` change, which has
no `proposal.md`, and D1 runs the round on every schema.

### 5. `lets-build` owns both rounds' rules

Under ADR-029, a step skill owns its rules, so the prompt only names the
round. `skills/lets-build/SKILL.md` gains a section *The contracts
round*, which applies only when the prompt says `in its contracts
round`. It tells the agent to:

1. Run `openspec-apply-change` as usual, but do only Phase 1 for the
   pending tasks, and stop there. Tick no task, not even a
   shared-contracts task. Change nothing under
   `openspec/changes/<name>/` or `docs/decisions/`.
2. Make one commit, of its real type, with `Lets-Step: build-contracts`
   in the trailer block beside the `Co-Authored-By` line. When Phase 1
   changes no file, make it with `git commit --allow-empty`, as
   `chore:`, saying the specs are the only contracts (D9).
3. Put each Deviations Ledger note in the commit's message, in a
   paragraph that starts `Deviations Ledger:` with one `- ` line per
   note, above the trailer block (D12).
4. Stop with a `done` report whose evidence names the commit.

The section overrides two rules of the apply instruction for this round
only: the shared-contracts tick in Phase 1, and "a phase that changes no
file makes no commit". It does not push: the build step does not push
today, and `lets go records` reads local history.

The *Apply* section gains the code round's hand-off (D15). When the
prompt does not say `contracts round`, the agent runs
`lets go records <name>` before it builds, and reads the
`build-contracts` record. The contracts commit of the change is the
record's `commit`. `lets-build` writes no reading rule of its own: the
record already applies the tree check (D14) and the plan rule (decision
3), so a commit of another change, a commit of an archived change with
the same name, and a commit from before a plan change all give `null`.
When the command exits non-zero, the agent shows its stderr and stops.

When the record is not `null`, the agent builds as usual. It hands off
only while `tasks.md` is unchanged since the contracts commit:
`git diff --quiet <commit> HEAD -- openspec/changes/<name>/tasks.md`
exits 0. Then its first commit that ticks a task also ticks the
shared-contracts tasks, and, when `tasks.md` has a
`## Deviations Ledger` heading, copies the contracts commit's
`Deviations Ledger:` lines into it. That commit changes `tasks.md`, so
in a later session the command exits 1, and the agent copies nothing
more: a resumed code round never copies the notes twice.

Exit 1 can also mean an edit to `tasks.md` alone after the contracts
commit, on a change that already had a ticked task: once a task is
ticked, such an edit does not void the record (decision 3). So on exit
1 the agent copies no note, which stays in the contracts commit's
message, and its first commit that ticks a task still ticks each
shared-contracts task whose contracts are committed and that is not yet
ticked. After a hand-off that ticks nothing, so no shared-contracts task
is ever left unticked. Any other exit is a failed read, and the agent
shows its stderr and stops.

The code round overrides one rule of the apply instruction: it ticks a
shared-contracts task only in its first commit that ticks a task, never
in Phase 1. Its contracts are already committed, and a Phase 1 tick
would commit an edit to `tasks.md` before a behavior task is ticked.

`skills/lets-build/SKILL.md` names the change `<branch>`, from
`git branch --show-current` in *Find where you are*, so its new
commands use `<branch>`: `lets go records <branch>` and
`git diff --quiet <commit> HEAD -- openspec/changes/<branch>/tasks.md`.
The `ready` row of *Find where you are* sends a prompt that says
`in its contracts round` to *The contracts round*, and any other prompt
to *Apply*. A `lets-minimal`
`tasks.md` has no such heading, so on `lets-minimal` the notes stay in
the contracts commit's message, as that schema keeps its notes in commit
messages. When every pending task is a shared-contracts task, that is a
commit of its own. The apply instruction's resume rule
already sends a task whose contracts are committed on to Phase 2, so the
code round needs nothing else.

Run alone with a `null` record, `lets-build` does what it does today
(D10), after the one `lets go records` call.

*Alternative:* have the code round's prompt say `in its code round`.
`lets go step-prompt` reads no records, so `lets-go` would have to pass a
flag it takes from `lets go records`. The trailer on the branch already
says a contracts round ran, and a person who runs `lets-build` by hand
after a contracts round gets the same hand-off.

### 6. Prose and fixed lines in `lets-go`

- *The step table*: the `build-contracts` row, with the skill "the
  `lets-build` skill, in its contracts round", the record "The newest
  commit with a `Lets-Step: build-contracts` trailer since the plan last
  changed", and three Skip lines: the record line, and two fixed lines
  for a `null` record, picked by the same output's `build` answer. The
  intro says that build runs in two
  [build rounds](references/terms.md#build-round) for a change whose
  delta specs add, change or remove a requirement, and that `--name`
  and file names use `build-contracts`. The overview names the
  contracts round without the words "build round", so this link is the
  first mention of *Build round* in `SKILL.md`. The intro does not say again what a
  build round is, or that it is not a step: `terms.md` holds that, and
  *lets-go links each glossary term at its first use* forbids repeating
  it.
- *The step lines*: `Done build contracts: <date>. <evidence>`, and
  "all six lines" for "all five lines".
- *Walk the step table*: the Skip line of a row with a `null` record is
  one of the table's fixed lines; it says so for build contracts.
- *The change's name* and *Run a step*: `<for>` is `build` for build
  contracts, which reads `delegate.build.guidance`.
- *Placeholders*: the `<step>`, `<for>` and `<session>` rows name
  build contracts.
- The overview at the top names the contracts round.
- `references/epic-run.md`, *Start the story run*: also remove
  `<path>/.workspace/lets-go/<name>-build-contracts-rounds.txt`.
- `references/story-run.md`: the two stop reasons that name a step say
  "the <step name> session", not "the <step name> step":
  `stopped: the <step name> session asked a settled question again` and
  `stopped: the answers match no question the <step name> session asked`.
  Build contracts has a session but is not a step.
- README, `lets-go` section: names the two build rounds. The README's
  `tests/` row says `lets go records` tests also check the trailer.

## Risks / Trade-offs

- [The contracts round forgets the trailer] → `lets go records` then
  says the row is not done, and `lets-go` fails the step with "the step
  reported done, but lets go records <name> says it is not done". The
  user sees which row.
- [The contracts round ticks a task or edits the plan] → a contracts
  commit that changes any plan path, `tasks.md` included, gives a `null`
  record (decision 3), so the done check after the round fails and the
  walk stops, naming build contracts. The skill's rule is explicit to
  keep this rare.
- [Another change's contracts commit is in the branch's history] → it
  does not count, because its tree holds another change's `tasks.md`
  (decision 2).
- [A change's name is reused after the first change with that name was
  archived] → the old contracts commit's tree holds
  `openspec/changes/<name>/tasks.md` too. `lets go records` still voids
  it, because the archive commit after it moves that folder and so
  changes the plan. `lets-build` takes its contracts commit from that
  record (decision 5), so its code round copies no old note, inside
  `lets-go` or run by hand.
- [Someone edits `tasks.md` alone after the contracts commit, on a
  change with a ticked task] → the record stays, and the code round
  does not hand off the notes, which stay in the contracts commit's
  message. It still ticks the shared-contracts tasks (decision 5).
- [A code round stops after its hand-off commit and a new session
  resumes it] → `tasks.md` has changed since the contracts commit, so
  the new session hands off no more and copies no note twice (decision
  5).
- [`lets-build` run alone now runs `lets go records`, which calls
  `gh pr view` and `openspec instructions apply`] → a hand run in a
  checkout where either fails stops with the command's stderr, where
  today it would build. Every `lets-spec` project already needs both
  for its other skills, and the stderr names the failing command.
- [A repository with many contracts commits makes the record read
  slow] → `git log -i --grep` lists only commits whose message holds
  `Lets-Step:`, and one `git cat-file --batch-check` checks all their
  trees, so the cost is two processes whatever the history's length
  (decision 2).
- [A change that only renames requirements still has new behavior] →
  a rename changes no behavior, so no contract is due (D8).
- [Two sessions per build cost time and tokens] → only for a change that
  adds, changes or removes a requirement. Others build in one round.
- [An empty commit looks odd in history] → it appears only when a change
  has requirements but no code contract, and its message says why.
- [A plan change after the contracts round leaves the old contracts in
  the tree] → the rerun contracts round sees them as committed and
  writes only what is missing, so the code round may meet a contract
  that the new plan no longer wants. The code round then records the
  departure in the Deviations Ledger or stops to ask, as the apply
  instruction says for any departure.
- [Something other than `lets-go` parses `lets go records` output and
  expects seven keys] → the key is added in the middle, as the walk's
  order wants. `lets-go` and `lets` ship together; the help names the
  keys.

## Migration & Rollback

- No data migration. `lets go records` reads what Git holds.
- A change archived, or with every task ticked, before this ships:
  build contracts is done with a `null` record, and `lets-go` prints the
  fixed "every task is ticked" line.
- A change mid-build when the project moves to this release: if its
  delta specs add, change or remove a requirement, `lets-go` runs the
  contracts round before the rest of the build (D11). That round writes
  the missing contracts of pending tasks, or makes an empty commit.
- Rollback: revert the change. Older releases ignore the trailer, and a
  change built under this one is still `all_done` to them.
