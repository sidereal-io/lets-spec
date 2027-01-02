## Why

When a delegate finds a problem in the work of a different delegate, `lets-go` can only start a new session, which reads the whole change again. The one exchange between two delegates is the dispute round, and it works for one case only: a test that the builder thinks is wrong. In this change, a delegate tells the delegate that did the work, through the coordinator, and the fix goes to the session that knows the work. Mo can read the exchange after the run. The team stories [#440](https://github.com/sidereal-io/lets-spec/issues/440) and [#441](https://github.com/sidereal-io/lets-spec/issues/441) build on this.

## What Changes

- **A delegate can send a message in its report,** and the coordinator can write one (D1, D3, D11). A message names the role that it is for, what is wrong or the reply, and the evidence. There is no fixed list of roles (D8).
- **The coordinator reads each message before it is passed on** (D1, D10). It passes the message on, answers it, sends it to a different role, decides that no work is needed, or decides a dispute. The run prints each of these.
- **A message continues the session that did the work,** when that session can continue (D4, D25, D26). T3 Code threads continue in this change, and subagents when the harness can. In every other case, a new session gets the message and the earlier report. A session of a command-line tool continues later, with [#489 cli-session-resume](https://github.com/sidereal-io/lets-spec/issues/489) (D28).
- **`lets` records each message and its result** in the assignment record, and `lets go assignments` prints them (D24). It also says which sessions wait for a reply or an answer, so that a later run or a later child of an epic run can go on with them.
- **A dispute can be about any work,** and the delegates exchange messages to resolve it (D16, D17). The delegate that owns the work changes it, so only the test writer changes its tests (D19). A reviewer can answer a dispute about its own finding, in its own read-only session (D5, D18).
- **The coordinator decides a dispute that the delegates do not settle,** in both question modes, and gives its reason (D20). The pull request lists each decision (D21). A requirement, a confirmed answer, the scope and a gap in the specs stay with the user (D20, D22).
- **The two review steps keep their narrow fixes** (D15). The README says which fixes a review step makes itself, which ones go out as messages, what this saves and what it costs.
- **The tests of the test writer stay protected** when the plan changes, before or after the first ticked task (D23).
- **Removed: the dispute round,** with the `dispute` key of a question, its prompt section, its flag `--dispute-file`, its files and its printed lines (D16).
- **Removed: the `## Missed work` section** of a repeated build, and its three `--missed-` flags. A message holds the same facts (D13). No release holds the section yet.

`lets-go` and `lets` ship in one release, so the removed keys and flags break no installed project.

## Capabilities

### New Capabilities
- `go-message`: `lets go message`, with which the coordinator writes a message, and records what it did with a message that it does not pass on.

### Modified Capabilities
- `delegate-step`: a report can hold messages. `lets delegate step run` takes messages, continues the earlier session or starts a new one, and records both. A question has no `dispute` key.
- `delegate-resolvers`: the T3 resolver continues a thread.
- `go-assignments`: the record holds the messages and their results, and `lets go assignments` prints them. With no goal, it reads the record of the run in this checkout.
- `go-step-prompt`: the prompt says when and how to send a message. The `## Dispute` and `## Missed work` sections and their flags go away.
- `go-records`: a change to the plan does not void the `test` record. A message to a step that the run has settled does not change that it is settled.
- `lets-go`: the coordinator handles messages, runs a session that waits again, and decides disputes. The session of the plan answers a message about a finished plan. The dispute round and the facts of the missed work go away.
- `test-step`: the test writer answers a message about its tests, in place of a dispute round.
- `contract-first-builds`: the build agent sends a message about a test that it thinks is wrong, and never changes a test of the test writer. It also acts on a message in its contracts round, and after every task is ticked.
- `delegate-review`: the review steps send a message for a fix that is not theirs, or about a finding that they cannot settle.
- `test-ownership`: the text of a flagged commit no longer speaks of a change that the user approved.

## Impact

- **Code:** `lets/src/delegate/` (report, step, read, assignment record), `lets/src/go/` (a new `message.ts`, assignments, step prompt, records), `lets/src/resolvers/t3/t3.ts`, `lets/src/resolvers/kit/adapter.ts` and the help in `lets/src/main.ts`.
- **Skills:** `lets-go` with a new file `references/messages.md`, `lets-plan`, `lets-build`, `lets-test`, `lets-review-plan` and `lets-review-build`.
- **Documents:** `README.md`, `docs/resolvers.md`, the Purpose of `openspec/specs/test-ownership/spec.md`, and `openspec/glossary.md`, which the ledger already changed.
- **A private protocol:** the T3 resolver uses two more commands of T3 Code, `thread.unarchive` and `message.dispatch`. The smoke test in `docs/resolvers.md` covers them.
- **Cost:** a message needs at least one more turn of a session. A run without messages starts no more sessions than today.
