<!-- Lead with the problem and resulting behavior. Give a reader enough context to decide whether the scope solves that problem. Keep the required headings. -->

## Why

The start of a `lets-go` run is about 450 lines of prose that run a
fixed sequence of `git`, `gh` and `lets backlog` commands, with a branch
for each output. None of it needs judgment, an agent can lose its place
in it, and no test can check it. Epic #432 makes `lets-go` short, and
this story moves the first fixed sequence into a `lets` command that a
black-box test can check (D1, D5).

A second reason is a defect. Today the merged-or-closed stop for the
change's pull request comes after the claim, in *Give out the work*, so
a rejected change is claimed first. And a story shaped again after its
pull request closed (#429) gets the message for a rejected change, which
does not tell the user what to do.

## What Changes

- **New command `lets go request`.** It takes the rest of the request
  as one optional argument after `--`, and prints one JSON object:
  - the checkout facts: the default branch, the current branch, whether
    the checkout is at the default branch, and the start commit;
  - what the request is: an issue, an idea, or nothing (`next`);
  - for an issue: the `lets backlog item` view of the issue, with its
    Kind, its open blockers, the change's name, and the change's branch
    here and on `origin`;
  - the change's pull request: its number, URL and state (D7);
  - for nothing: the ranked ready candidates of `lets backlog ready`,
    with `--exclude` for the claims lost in this run (D6);
  - a named stop reason with the message the user sees today, when the
    run cannot continue.
- **The command runs the key check** of *Read the request*. A word that
  is not a key comes back as an idea (D9).
- **The command stops before the claim** on a merged or closed pull
  request (D7). It tells a story shaped again from a rejected change by
  date, and the stop for a story shaped again says to give the story a
  new change name (D8).
- **`lets-go` runs the command and acts on its result.** The text the
  command replaces leaves the skill: the three checkout checks of *Read
  the settings*, the `lets backlog key` text and the entry table's
  branches of *Read the request*, the blocker read and the branch lookup
  of *Check the issue*, and the ready listing of *Find the source of
  demand*. Each stop keeps today's message (D1).
- **What stays in the skill:** the question-mode word and its question
  (D4), *Check the prerequisite* of a glossary handoff (D3), *Confirm
  the packet*, the pick among the candidates and *Route* (D2, D6), the
  idea's title search, and the claim and the branch (D2). The
  `lets go records` stop on a merged or closed pull request stays for
  the reads after each step (D7).

## Capabilities

### New Capabilities

- `go-request`: the `lets go request` command: its input, the checkout
  decision, the issue lookup, the pull request read, the stop reasons,
  the output, the errors and the exit codes.

### Modified Capabilities

- `lets-go`: the start of a run runs `lets go request` in place of the
  checkout checks, the key check, the blocker read, the branch lookup
  and the ready listing. The merged-or-closed stop also comes before the
  claim, with a new stop for a story shaped again. A `lets go request`
  error stops the run as a backlog error does.

## Impact

- **Code:** new `lets/src/go/request.ts`; `lets/src/main.ts` adds the
  subcommand and its help; `lets/src/backlog/commands.ts` exposes how a
  command opens the backlog provider, so `lets go request` reads the
  backlog in process, with the same errors and redaction.
- **Skill:** `skills/lets-go/SKILL.md` (*The run at a glance*,
  *Placeholders*, *Read the settings*, *Read the request*, *Check the
  issue*, *Enter the branch*, *Find the source of demand*, *Claim*'s
  lost-claim path), `skills/lets-go/references/terms.md` (*Checkout at
  the default branch*), and the links in `references/story-run.md`,
  `references/epic-run.md` and `references/shape.md` that name the
  moved text.
- **Specs:** `openspec/specs/go-request/spec.md` is new;
  `openspec/specs/lets-go/spec.md` changes.
- **Tests:** new `tests/go/request.test.ts`, black-box, with a stand-in
  `gh` and a temporary Git repository with an `origin`. The contract
  tests in `tests/contracts/` that read the moved prose change with it.
- **Later stories:** #443 can move the packet check and the pick into
  the command, and #435 the claim and the branch. #400 gets one place to
  quote keys. #429 keeps the open question of whether `lets-shape`
  renames the change itself.
