## Context

- `lets delegate step run` starts a session, waits for its final message and prints a report. `readReport` in `lets/src/delegate/report.ts` is the one reader of a report. `lets delegate step read` uses it too.
- The assignment record is an append-only file, `assignments-<goal>.jsonl`, in the checkout of the coordinator. The pointer `goal.json` names it in each checkout of the run. Many processes write to it at once. A line must stay under 4 KiB ([ADR-062](../../../docs/decisions/ADR-062-lets-keeps-each-goals-assignment-record-as-an-append-only-file-that-a-pointer-names.md)).
- An `end` event holds the `handle` of the session, such as `{"kind":"thread","id":"…"}`, and the record holds its checkout. Nothing uses them today after the session ends.
- The T3 resolver puts the thread of a `done` session in the archive. T3 Code 0.1.17 refuses a message for an archived thread with `Thread <id> is archived.` It refuses `thread.unarchive` for a thread that is not archived. Both facts are from its server bundle, read on 2027-01-01.
- The dispute round is in many places: a key of a question, a section and a flag of `lets go step-prompt`, 160 lines of `skills/lets-go/SKILL.md`, 100 lines of `skills/lets-test/SKILL.md`, and parts of `skills/lets-build/SKILL.md`, `skills/lets-review-build/SKILL.md` and the references of `lets-go`.
- `terms.md` of `lets-go` copies entries of the glossary word for word. The glossary changed with the ledger, so two tests of `tests/contracts/terms.test.ts` fail on this branch until task 3.2. The second one also compares `terms.md` with its typed list `LETS_GO_TERMS`, and its title says fourteen: the test step changes both to the fifteen terms of *lets-go carries the glossary's entries for its own terms*. A third test, `no text says that the builder never changes the test writer's tests with no exception`, fails too. It holds the rule that D19 reverses, so the test writer changes it.

## Goals / Non-Goals

**Goals:**

- The rules that a test can check are in `lets` code: if a session can go on, what a new session gets, which messages are open, which sessions wait, and what the record holds. The skill keeps the judgement.
- One way for every message: a fix, a dispute, a reply, a decision and the missed work of a build.
- `skills/` holds fewer lines after the change than before it.
- A run without messages runs the same commands as today.

**Non-Goals:**

- A `cli` session that goes on ([#489 cli-session-resume](https://github.com/sidereal-io/lets-spec/issues/489)).
- Messages on GitHub, messages without the coordinator, and messages between two goals.
- A check by `lets` that a message to the test writer holds no code. `lets` cannot tell code from a quoted spec line.

## Test Seams

- **Primary test seam:** the built `lets` command in a temporary Git repository, with stand-ins for `gh`, the CLIs and the T3 server. A test starts a record, runs commands, and reads their output and the record.
- **Existing seams reused:** `tests/delegate/` with `repo.ts` and `steps.ts`, `tests/go/` with `assignment-record.ts` and `pull-request-gh.ts`, the T3 stand-in of `tests/lets/resolvers/t3`, and the text checks of `tests/contracts/`.

## Scrutiny Tier & Blast Radius

- **Tier:** high
- **Blast radius:** `lets delegate step run`, which starts every session of a run; the format of the assignment record and of a step report; two more commands of the private T3 protocol; the `test` record; and the text of six skills.

## Decisions

`D-1` with a hyphen names a decision of this design. `D1` without one names a row of the ledger in `brainstorm.md`.

**D-1. Delegates exchange messages through their reports, and the coordinator passes them on.** A message is a part of the step report, which every harness returns. No case gets a mechanism of its own, so the dispute round goes away. Alternative: keep the dispute round and add messages beside it. Two ways then lead to the test writer, and a third one comes with each new kind of dispute. Record: [ADR-068](../../../docs/decisions/ADR-068-delegates-exchange-messages-through-the-coordinator.md).

**D-2. `step run` takes messages, and there is no new command that starts a session.** `lets delegate step run --message <id> --reason <text>` is the same call that gives out a step, with one more input. It tries to continue the session first and starts a new one when it cannot. So the caller needs no branch, and `--name`, `--for`, the report file, exit 3 and the time limit keep their meaning. This keeps [ADR-034](../../../docs/decisions/ADR-034-one-delegate-command-starts-every-session.md). Alternative: a command `lets delegate step send`. It needs a second copy of the options, and the skill must decide which of the two commands to run. Record: [ADR-069](../../../docs/decisions/ADR-069-step-run-continues-the-session-that-did-the-work.md).

**D-3. `lets` gives each message its id when it reads the report.** The id is 8 random hexadecimal characters. Alternative: a number in the record. Two children of an epic run write at the same time, and a number needs a lock. A check that the record does not hold the id yet is enough. A message goes to a role, never to the coordinator, as the glossary says. The coordinator reads each one, so a delegate that does not agree with the coordinator writes to the role whose work or view is in dispute. `shape` and `story` get none: the shape step works on the default branch before the change exists, and a story run gives out work and makes none.

**D-4. Two new events.** They go in `assignment-record.ts`:

```ts
type MessageEvent = {
  event: 'message'; at: string; id: string;
  from: Intent | 'coordinator'; session: string | null; to: Intent;
  answers: string | null; file: string; checkout: string;
};
type MessageResultEvent = {
  event: 'message-result'; at: string; id: string;
  result: 'passed-on' | 'rerouted' | 'answered' | 'no-work' | 'decided' | 'raised' | 'replaced';
  reason: string; session: string | null; pid: number | null;
};
```

`StartEvent` gets `messages?: string[]`, and `EndEvent` gets `continued?: boolean | null`. A message that replaces one keeps the `from` and the `session` of that one. A record from before this change has none of them, and the fold reads it as before. `fold` also gives the messages and computes `open`: the last result decides, and for `passed-on` and `rerouted` the assignment of `session` and `pid` does, as the spec says. `fold` computes `waits` of each assignment and `replyTo` of each message too, so neither rule is in the text of a skill, and neither is in an event. `step run` appends the `start` event with the ids first, then one `message-result` event for each message, and only then asks a resolver. A process that dies between two of these leaves a message with no result, which is open. Alternative: write the result when the resolver has the session. The adapter gives no sign at that moment: `step` and `resume` return only at the end of the session. The reason goes in the line, so `lets` refuses a reason of more than 500 characters.

**D-5. Files beside the record.** `messages/<id>.md` holds the text, then `Evidence:` and the evidence. `reports/<session>.json` holds the last printed report, with the session's name as `normalizeName(name, Infinity)` gives it. Both are beside the record, not in the checkout of the session, so a removed worktree takes nothing away. They stay when a new run starts a new record, so `step run` reads a kept report only when the open record holds an assignment of that session. The coordinator's own file `<session>-report.json` cannot serve as the earlier report: the shell empties it before `step run` starts. Each file is written before its event, so a record never names a file that is not there.

**D-6. How `step run` decides to continue.** One pure function gets the folded record, the name, the role and the options, and gives one of these:

| The last assignment for the name and the role, but for one that ended with exit 2 | Result |
|---|---|
| `--new-session`, or no assignment | new session |
| It was handed back to a subagent | exit 3 at once, with both files |
| Its checkout is gone, it has no handle, as after exit 4 or 6, or its resolver has no `resume` or does not run here | new session |
| Any other | continue, and a new session when the resolver refuses |

A new session gets the whole prompt through the existing path, so `withTeam`, `withAuthor` and `withAnswers` stay as they are. Two new functions in `report.ts` add `## Earlier report` and `## Messages`. A new session also gets each message that the session got since it last ended `done`, with or without `--message`. The last assignment alone is not enough: a session that continued with a reply holds only the id of the reply there. Answers start a new session (D27), and without this rule that session reads an answer about a message that it never saw. The text for a session that goes on is `## Messages` and the answers only.

**D-7. The adapter gets one optional method.**

```ts
// Sends text to a session that this adapter made, and waits for the answer.
// Throws Refused when the session cannot go on, after it left the session
// as it found it. Without it, lets starts a new session.
resume?(handle: Handle, text: string, options: { cwd: string; timeoutMs: number }):
  Promise<{ handle: Handle; text: string; checkout: string | null }>;
```

`t3` implements it. #489 adds it to `cli` and changes nothing else. Alternative: a flag `canResume`. The method says the same.

**D-8. The T3 thread.** `resume` reads the thread's row first. With no row, or with a `deletedAt`, it refuses. It sends `thread.unarchive` when `archivedAt` is set, and then sends:

```json
{"type":"message.dispatch","commandId":"…","threadId":"…","messageId":"…","text":"…",
 "attachments":[],"dispatchMode":{"type":"queue_after_active"},"createdBy":"user","creationSource":"web"}
```

`queue_after_active` is safe when a person started a run in that thread. `waitForText` gets the `messageId`, and ignores the thread until it holds the run whose payload has that id as `userMessageId`. So the run of a person, which can start at the same moment, is not read as the answer. From that run on, it reads the newest run, as for a thread that it created, because work that the session awaits wakes it in a later run. The server bundle of T3 Code 0.1.17 holds the key `userMessageId`, but a later version can rename it. So `waitForText` waits at most 2 minutes for that run, and does not count the time in which a different run is active. After that, or at the time limit when that run did not appear before it, it throws a `SpawnError`, exit 4, and not a refusal or a stop of the thread: the message can still be in the queue, and a new session would then work beside the thread. The next call for that session starts a new one, because the assignment has no handle. A run that fails with no assistant message of its own is a refusal. `hasReply` reads the whole thread today, so here it must read only that run and the later ones. The end of the session uses `finish`, which archives on `done`.

**D-9. Commands for the coordinator.** `lets go message write` and `lets go message settle` are in a new file `lets/src/go/message.ts`. `decided` writes to the pull request before it writes the event, so that no decision is in the record only. When the process dies between the two, the next call finds the line by the id of the message and replaces it. The reader of a section, `section`, is in `lets/src/go/plan-review.ts` and is exported already. Only the part of `withChoice` in `checks.ts` that finds and writes the span of a section moves into a shared function, because `## Check choices` and `## Coordinator decisions` need the same care. [ADR-067](../../../docs/decisions/ADR-067-the-pull-request-records-each-choice-of-a-review.md) holds the reasons for a section of the pull request.

**D-10. `lets go assignments` without a goal.** A story run's child knows its parent, but the goal of an epic run can be the name of an idea, and the record is in a different checkout. The pointer knows both. Alternative: a command `lets go message list`. It prints a part of the same record, and the coordinator needs the sessions too.

**D-11. The `test` record and its `done` answer are two questions.** The record names the test commit for as long as the branch holds it. A new rule, *current*, holds the old conditions, and only the `done` answer uses it. So a dispute that changes the plan, before or after the first ticked task, never takes the protection away (D23). `lets-go` passes over the test step in the same run as before, and the test writer changes its tests through a message. Such a message goes out at once, although the `done` of test is `false`, because the loop will not give the step out again. A session that got a message after its step settled does not change `settled`, so a new run on the unfinished goal does not run the test step again either. Alternative: run the test step again. It costs two sessions, and a second test commit next to the first one leaves open which tests are protected. Alternative: keep the record only after the first ticked task. The build can dispute the plan before its first tick, and the tests are then not protected. Record: [ADR-071](../../../docs/decisions/ADR-071-the-test-record-names-the-test-commit-and-the-done-answer-says-if-it-is-current.md).

**D-12. The text of the skills.** The steps of the coordinator are in `skills/lets-go/references/messages.md`, because only some runs need them. The rules for a delegate are in the prompts that `lets` writes: when to send a message is in `## The report` of `lets go step-prompt`, and how to act on one is in `## Messages`. Each skill keeps only what is special to it: `lets-build` and `lets-test` what a message about a test holds and how the test writer decides, `lets-build` also how it acts on a message when every task is ticked or in its contracts round, `lets-plan` how it revises a finished plan, and the two review skills which fixes they send out and how a new session finishes a review. Removed from `lets-go`: *Run a dispute round* and *Repeat the build*.

**D-13. Who waits for a reply.** A session that ends with `needs-input` and a message waits. Its step is not done, so the loop gives it out again, with each open message for its session. The loop therefore needs no new state: a message to a step that is not done stays open until the loop reaches the step. This also puts a new plan review before the reply to the build, because review plan comes first in `steps`.

A session outside the loop can wait too, such as the session of the plan after the plan step is done. The loop never gives it out, and a coordinator that starts later, such as the next child of a story run, has no memory of it. So the record says who waits: `waits` is `true` for the last assignment of a session when it ended `needs-input`. The coordinator writes a reply that is missing for each session that waits, also for one that the loop gives out: a run can stop after the receiver ended and before the reply was written. It runs a session outside the loop again when its answers or its reply are there, and gives the answers of a story prompt to the session that asked last, not to the first entry that is not done. Alternative: make the message open again when its session asks. The coordinator would then pass it on at once, before the user answered, and would need a second rule to hold it back.

`waits` also ends an exchange. The `## Messages` section asks for a reply only when the sender waits, or when the session does not agree. Without this, two sessions that agree thank each other, one turn each time.

**D-14. The coordinator decides, and the review steps keep narrow fixes.** Both are decisions of the user (D15, D20). Records: [ADR-070](../../../docs/decisions/ADR-070-the-coordinator-decides-a-dispute-that-the-delegates-do-not-settle.md) for a dispute, and [ADR-072](../../../docs/decisions/ADR-072-a-review-step-keeps-its-narrow-fixes.md) for the fixes of a review step.

**D-15. Scenario titles that keep an old name.** OpenSpec refuses a changed requirement that drops a scenario title. So some scenarios keep a title such as *A dispute round*, and their text says the new behavior.

## Risks / Trade-offs

- [T3 Code changes `message.dispatch` or `thread.unarchive`] → The resolver refuses, and a new session gets the message and the earlier report. When T3 Code accepts the message but the run does not show its id, the run stops after 2 minutes with exit 4, and the next run starts a new session. So each message costs a stop until the resolver is fixed. The smoke test in `docs/resolvers.md` gets a step for a thread that goes on.
- [A thread goes on after a long run, and its context is full] → T3 Code compacts it. The coordinator can use `--new-session`.
- [Two delegates send the same point again and again] → *Raise a flag* judges before each message on the same problem, and a decided dispute that comes back goes to the user. There is no number, as the user decided (D7).
- [A reviewer that ran in a subagent cannot go on, and `lets` has no report of it] → The message quotes the finding in full. When the run stops before the coordinator records the answer, the message is closed and the answer is lost. The review step is not done then, so the new run runs it again.
- [A message to the test writer shows the code of the builder] → The step prompt says what it must not hold, the coordinator checks it, and `--replaces` gives it a clean text. The test writer's own rules tell it to decide from the specs alone.
- [The coordinator decides wrongly] → The pull request lists each decision with its reason before the merge, and it may not decide against a requirement, a confirmed answer or the scope.
- [The test writer's commit holds the `Lets-Step: test` trailer by mistake, and the `test` record moves] → `lets-test` forbids it, and `lets-go` stops the run when the record names a different commit after the session of a message.
- [`lets` cannot write a message file] → The report is still printed, without an id, and stderr says so. The coordinator can write the message itself.
- [The run stops between the report and the message] → The message is open in the record, and a new run handles it first. A message whose session was lost is open again, so it can reach the same thread twice. The section names the id, and the session sees that it acted on it.
- [A session changes the file of a message after the coordinator read it] → No check finds it. A session that can write this file can also write the record beside it, so a hash in the record would protect nothing. The rule against it is the one that keeps each session to the work of its own role.

## Migration & Rollback

- No data moves. An open record from the earlier version has no message events, and the fold gives an empty list.
- A `needs-input` report with a `dispute` key, from a session that the earlier version started, loses the key. The question then goes to the user, as a question without a recommendation does.
- `lets` and the skills are in one release. To go back, install the earlier release. Its fold skips the events that it does not know.
