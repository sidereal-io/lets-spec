# Messages

Read this file when a [message](terms.md#message) is open, when a session
waits for a reply or an answer, or when build runs again.

## Handle the messages

[Give out the work](../SKILL.md#give-out-the-work) runs this before it goes
through the entries, and [Read the report](../SKILL.md#read-the-report) runs
it for the messages of a report. In an epic run, each stop in this file ends
only its story's run, as
[A stop in an epic run](epic-run.md#a-stop-in-an-epic-run) says.

Run `lets go assignments`, with no goal. Its `--help` says what each key
holds. Here, take only the objects whose `checkout` is this repository root,
also the ones that an earlier run left. Take these actions in order, and
then return to the section that ran this one.

1. **Act on each open message:** each object of `messages` whose `open` is
   `true`, in their order. Read the text in its `file`. Then print this line,
   once for each message:

   ```text
   Message <id>, <from> to <to>: <what it says>
   ```

   `<from>` is its `session`, or `coordinator` when that is `null`, `<to>` is
   its `to`, and `<what it says>` is one sentence in plain words. Then judge
   which of these fits:
   - **The work in question needs a change, or its delegate must answer:**
     [pass the message on](#pass-a-message-on). When the work is that of a
     different role, give the message to that role, and say why in the
     reason.
   - **The specs, the records or an earlier answer of the user settle it:**
     answer it, with `--result answered`.
   - **No work is needed,** such as when a commit already holds the fix: use
     `--result no-work`.
   - **The delegates do not agree, and nobody has new evidence:**
     [decide the dispute](#decide-a-dispute).
   - **Only the user can decide it:** [raise a flag](../SKILL.md#raise-a-flag),
     at `auto` and at `ask`.

   Record an answer, or that no work is needed, and print the `print` of the
   command:

   ```bash
   lets go message settle '<id>' --result answered --reason 'The scenario *No pointer* gives the exit code 2.'
   ```

   When the session that sent the message waits, which is when the `waits` of
   its last assignment is `true`, also write the answer as a reply to its
   role. Write the text with your file writing tool first:

   ```bash
   lets go message write --to build --answers '<id>' --text-file .workspace/lets-go/message.md
   ```

2. **Write each reply that is missing,** for each assignment whose `waits` is
   `true`, also when the loop will give out its step. Read the messages of
   the session's last report, `.workspace/lets-go/<session>-report.json`. A
   message that replaced one counts as that one. A reply is missing when the
   message is not open, no object of `messages` has its id in `answers`, and
   the session that got it neither works nor waits. Write the reply from the
   last report of the session that got the message, or from the `result` and
   the `reason` of the message.
3. **Run each waiting session again that the loop does not give out:** an
   assignment whose `waits` is `true` and whose `messages` holds an id. Leave
   it alone while a message that it sent is open, or is with a session that
   works or waits. For any other one, in this order:
   1. When its last report holds a question with no answer in
      `.workspace/lets-go/<session>-answers.yaml`,
      [relay its questions](../SKILL.md#relay-the-questions), or, in a story
      run's child, [pass them up](story-run.md#pass-the-questions-up). Until
      then, each message to it stays open, so that it gets both in one run.
   2. Run it once, as [Pass a message on](#pass-a-message-on) says, with each
      open message to it, and with `--answers-file` when its answers file
      exists. With answers alone, give no `--message`: `lets` starts a new
      session, and gives it the earlier messages again. `<assignment>` then
      names the ids that the waiting assignment holds.
4. **Write the message of a repeated build,** when the `done` of build is
   `false` in the latest output, and a `<name>-build` session in
   `assignments` ended with a `done` report. An open message to it must say
   who found the missed work, which tasks are open and what each one asks
   for, and where the evidence is. When none does, write one:

   ```bash
   lets go message write --to build --text-file .workspace/lets-go/message.md
   ```

   Take the facts from the report of the step that found the work, from
   `tasks.md`, from the commit that added the task and from the **Plan
   review** section of the pull request. State no fact that you did not find
   there. A build that stopped in the middle gets no such message.

When `lets go message write` or `lets go message settle` exits non-zero, show
the user its stderr, and stop.

## Pass a message on

1. **Find the session.** When `replyTo` is not `null`, the message is a
   reply, and goes to that session. Any other message goes to the session
   that made the work in question: the last assignment of that work, such as
   `<name>-plan`, `<name>-test` or `<name>-build`, or the reviewer
   `<name>-plan-review` or `<name>-code-review` for a finding. The own session
   of a review step has the role `plan` or `build` too, but it made neither
   the plan nor the code.
2. **Check if the work converges,** as
   [Raise a flag](../SKILL.md#raise-a-flag) says, when the delegates sent a
   message about the same problem before.
3. **Check a message to the test writer.** It holds no code, and no text of
   the plan except the specs. When it does, write it again without that text,
   and pass on only the new one:

   ```bash
   lets go message write --to test --replaces '<id>' --text-file .workspace/lets-go/message.md
   ```

4. **Leave the message open when the loop will give out the step of that
   session:** its `done` is `false` in the latest output, and the loop does
   not pass over its entry. The loop then gives the step out with the
   message.
5. Otherwise, give it to the session now, as
   [Run a step](../SKILL.md#run-a-step) runs a step, with the session's label
   as `<session>`, its `role` as `<for>`, and `message <id>` as
   `<assignment>`, with the ids joined with `, ` for more than one. For a
   reviewer, write no prompt: the prompt file is the one that the review step
   wrote, `.workspace/<name>-review-prompt.md` or
   `.workspace/<name>-code-review-prompt.md`, and the models are the `models`
   of its assignment. Its answer is not a second review: a review of changed
   work is a new session, which the review step starts.

Each run with a message, the loop's too, adds these to
`lets delegate step run`: `--message '<id>'` for each open message to that
session, and `--reason` with one line that says why they go to it. `lets`
continues the session when it can, and uses the prompt file only for a new
one. Add `--new-session` when you have a reason for a new session, such as
one that lost track of its task, and give that reason.

### Read the report of a session with a message

Read a report of a step that the loop gave out as
[Read the report](../SKILL.md#read-the-report) says. For any other session,
run `lets go records <name>` first, and act on it as the three stops of
[Give out the work](../SKILL.md#give-out-the-work) say. Then:

- **`done`:** it stands, also when the step is not done now, unless the step
  was done before the session got the message, or the `test` record moved.
  Print this line, with `the reviewer answered` as the evidence of a
  reviewer. Then [handle the messages](#handle-the-messages) again: the
  report can hold a reply, and when it holds none, you write it.

  ```text
  Done message <id>: <date>. <evidence>
  ```

- **`needs-input`:** act on it as
  [Read the report](../SKILL.md#read-the-report) says, but a step that is
  done is no failure here.
- **`failed`, or a `done` that does not stand:** print this line, and stop as
  [Read the report](../SKILL.md#read-the-report) stops on a failed step:

  ```text
  Failed message <id>: <reason>
  ```

The `test` record moved when it named a commit before the session got the
message, and now names a different one or is `null`. The reason is then
`the session moved the test record`. The record names the tests that only the
test writer changes, so they lost their protection. Say what must come off
the branch before `lets-go` runs again:

- **The record names a commit:** name it. A new run would read it as the
  commit of the test step.
- **The record is `null`:** a commit of the session with the trailer
  `Lets-Step: test` also changed a path under `openspec/changes/<name>/` or
  `docs/decisions/`. Name no commit as the record's.

## Decide a dispute

Any delegate can dispute the work of a different one, or a message, and the
delegates exchange messages until they agree. When the one that owns the work
keeps it, and the other one still does not agree, you decide, at `auto` and
at `ask`. Judge from the specs, the records and the evidence in the messages.

Do not decide against a requirement, against an answer that the user
confirmed or against the scope, and fill no gap in the specs. Do not decide
the same dispute twice without new evidence. In each of these cases,
[raise a flag](../SKILL.md#raise-a-flag). When the specs must change, the
user's answer goes to `plan`.

1. Settle the last message of the dispute, and print the `print` of the
   command. The reason goes to the pull request, where the user judges it
   before the merge. So it says what was in dispute, what you decided, and
   why:

   ```bash
   lets go message settle '<id>' --result decided --reason 'The test is right: the scenario *A plan commit* names the planned key.'
   ```

2. Write the decision as a message to the role that must act on it, and as a
   reply, with `--answers`, to the session that waits. Only the delegate that
   owns the work changes it, so only the test writer changes its tests.
