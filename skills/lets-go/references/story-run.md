# Story run

Read this file only in a story run's child session: a `lets-go`
session whose request starts with
`You run a story run of a lets-go epic run:`.

An epic run has picked the story, claimed it, routed it and checked its
branch out in a git worktree of its own, which the story prompt names.
That worktree is this session's repository root: run every command
from it, and write no file outside it. This session gives out the
story's work on that branch, and ends with one step report, which the epic
run reads. This session is not an
epic run: where a part of `SKILL.md` says what happens in an epic run,
that is for the epic run's own session, not for this one.

## Take up the story run

[Read the request](../SKILL.md#read-the-request) sends the run here,
after [Read the settings](../SKILL.md#read-the-settings) has read the
current branch, `<branch>`, with `git branch --show-current`. A story
run's child checks only that `<branch>` is `<name>`, in action 2 below.
It runs no `lets go request`, so it does not read whether its checkout
is a
[checkout at the default branch](terms.md#checkout-at-the-default-branch).

1. Take these from the story prompt: `<i>`, `<name>` and `<parent>`
   from its first line; `<issue-url>` and `<route line>` from its
   second line, and `<schema>`, the change's schema, from the
   `Change schema:` label on that line, never from `Flow schema:`;
   `<mode>` from its `## Questions` section; and
   its `## Stack` section, when it has one, with the `<blocker>`,
   `<blocker-branch>` and `<blocker-pr>` it names. A story prompt with
   no `## Stack` section is for a story that is not stacked.
2. Check the branch. When `<branch>`, from `git branch --show-current`,
   is not `<name>`, run no step, and end the session with this report:

   ```step-report
   outcome: failed
   reason: "stopped: the story run is on <branch>, not <name>"
   ```

3. Run none of [Check the issue](../SKILL.md#check-the-issue),
   [Route](../SKILL.md#route),
   [Enter the branch](../SKILL.md#enter-the-branch), with its
   `lets go enter`, and
   [Set the question mode](../SKILL.md#set-the-question-mode): the epic
   run ran them for the story. Claim nothing, and stay on `<name>`.
4. Give out the work that is due on the branch `<name>`, as
   [Give out the work](../SKILL.md#give-out-the-work) says. Run
   each step that is not done as [Run a step](../SKILL.md#run-a-step)
   says, with the
   [subagent step](subagent.md#run-a-step-in-a-subagent) on that step's
   exit 3. Each step's prompt holds `<mode>` from the story prompt, and
   the story prompt's `## Stack` section when it has one, as
   [Run a step](../SKILL.md#run-a-step) says.

   When the story prompt ends with an `## Answers` section, first
   [Give the answers to the step](#give-the-answers-to-the-step) at the
   first entry whose `done` is `false` and that the loop does not pass
   over. When a step reports `needs-input`,
   [Pass the questions up](#pass-the-questions-up) instead of relaying
   them. When the loop ends, or stops, go on to
   [End the story run](#end-the-story-run).

## Pass the questions up

When a step reports `needs-input`, this session answers none of its
questions, at either question mode: the epic run applies `<mode>`, and
asks the user. Take these actions in place of
[Relay the questions](../SKILL.md#relay-the-questions):

1. Apply the settled-question check of
   [Relay the questions](../SKILL.md#relay-the-questions). When any
   question's exact text is already in
   `.workspace/lets-go/<session>-answers.yaml`, the step did not read
   its answers. Pass no question up, and end the session with a
   `failed` report whose reason is
   `stopped: the <step name> session asked a settled question again`.
2. Count the round. Append one line to
   `.workspace/lets-go/<session>-rounds.txt`, then count its lines:

   ```bash
   date -u +%Y-%m-%dT%H:%M:%SZ >> .workspace/lets-go/<session>-rounds.txt
   wc -l < .workspace/lets-go/<session>-rounds.txt
   ```

   The count is the step's rounds in this story run, this one included.
   The epic run cleared the file before the story's first child
   session, and leaves it alone between rounds. Count every
   `needs-input` report of the code round too, before any dispute
   round, so that a report that the dispute rounds settle alone still
   counts.
3. For the code round, the build step, while the count is 5 or less:
   when a question holds a `dispute` key, run its dispute round in this
   session, before you pass anything up. Run each one as
   [Run a dispute round](../SKILL.md#run-a-dispute-round) says, in the
   report's order. The epic run never sees a `dispute` key. When the
   `lets-choose-model` skill returns `none-allowed` for a round, no round
   ran: end the session as
   [End the story run](#end-the-story-run) says for a guidance that
   allows no listed model. Then:
   - **A round failed:** print its `Failed dispute round:` line, pass no
     question up, and end the session with a `failed` report whose
     reason is `failed at dispute round: ` followed by the round's
     reason. For `the dispute round moved the test record`, add what
     action 2 of
     [Act on the round's outcome](../SKILL.md#act-on-the-rounds-outcome)
     says.
   - **No question remains:** every question held a `dispute` key, and
     each round ended with a changed or a kept test. Pass nothing up.
     Run the build step again yourself, as
     [Run a step](../SKILL.md#run-a-step) says, with the same prompt
     file and `--answers-file .workspace/lets-go/<session>-answers.yaml`,
     and [read its report](../SKILL.md#read-the-report), which says
     whether the loop goes on.
   - **Questions remain:** read them again from
     `.workspace/lets-go/<session>-report.json`: each question with no
     `dispute` key, and each question that a gap replaced. Pass only
     those up, as action 4 says.

   From the code round's sixth round, when the count is 6 or more, run
   no dispute round: pass up every question, as action 4 says.
4. End the session with a `needs-input` report that holds the step's
   questions, in the step's order, each with the step's
   `recommendation` when it has one. Copy each question and
   recommendation word for word: the answers come back keyed by the
   question's exact text. Give no question a `dispute` key. From the
   step's sixth round, when the count is 6 or more, give each question
   `ask: true` too, so that the epic run asks the user, whatever
   `<mode>` is:

   ```step-report
   outcome: needs-input
   questions:
     - question: "Which schema should the change use?"
       recommendation: "lets-minimal"
       ask: true
   ```

   Before the sixth round, give no question `ask`.

## Pass a flag up

When [Raise a flag](../SKILL.md#raise-a-flag) finds that the work does not
converge, this session gives out no more work, and ends with a
`needs-input` report that holds one question. The question starts `Flag: `,
names the step that the flag is about, and holds what does not converge,
the evidence and your recommendation. Give it no `recommendation` and no
`ask`: the epic run then puts it to the user at either question mode.

```step-report
outcome: needs-input
questions:
  - question: "Flag: build. Three plan reviews found the same gap in the exit codes, and each added a task for it: 1a2b3c4, 2bbc7d0 and 7d16565. I recommend that you decide the exit code. Which one is it, or should the run stop?"
```

## Give the answers to the step

When the story prompt ends with an `## Answers` section, the epic run
has answered the questions of this story run's last `needs-input`
report. Each `- Q:` and `A:` pair is one question and its answer.
At the first entry of the `steps` key whose `done` is `false` and that
[Give out the work](../SKILL.md#give-out-the-work) does not pass over, take
its `step` as `<step>`, its `for` as `<for>` and its `session` as
`<session>`. Give the answers to the step that asked, in place of giving
that step out as [Give out the work](../SKILL.md#give-out-the-work) says:

1. When the pair's question starts `Flag: `, it answers a flag that this
   story run raised, and no question of a step. Check no report for it,
   and skip the actions below: do what the answer says, as
   [Raise a flag](../SKILL.md#raise-a-flag) says. Otherwise, read
   `.workspace/lets-go/<session>-report.json`, the step's last
   report. Check it before you write anything. When it is not a
   `needs-input` report, or a pair matches none of its questions, write
   nothing, run no step, and end the session with this report:

   ```step-report
   outcome: failed
   reason: "stopped: the answers match no question the <step name> session asked"
   ```

2. Otherwise, append each pair of the `## Answers` section whose
   question is one of that report's questions to
   `.workspace/lets-go/<session>-answers.yaml`, in order, as
   [Relay the questions](../SKILL.md#relay-the-questions) writes pairs.
   Keep the pairs of earlier rounds.
3. Run the step again, as [Run a step](../SKILL.md#run-a-step) says,
   with the same prompt file and
   `--answers-file .workspace/lets-go/<session>-answers.yaml`. Get the
   models from the `lets-choose-model` skill again, as
   [Run a step](../SKILL.md#run-a-step) says. Then
   [read its report](../SKILL.md#read-the-report), which says whether
   the loop goes on.

## End the story run

This session ends with one step report, which the epic run reads, and
prints no pull request URL and no epic line in place of it. Run none of
[A stop in an epic run](epic-run.md#a-stop-in-an-epic-run): the epic
run settles the story from the report. The report is one of these:

- **Every step done:** the loop ended with every entry given a line,
  even when every step was done before this session started and the
  loop printed only `Skipped` lines. Read the pull request's number and URL as `<pr>` and
  `<pr-url>`:

  ```bash
  gh pr view <name> --json number,url
  ```

  End with a `done` report whose first evidence line names the pull
  request:

  ```step-report
  outcome: done
  evidence:
    - "pull request #<pr>: <pr-url>"
  ```

- **A failed step:** [Read the report](../SKILL.md#read-the-report)
  ended the loop on a `failed` report, including a `done` report that
  its record does not bear out and a `needs-input` report that the
  records do not bear out. Print the step's `Failed` line, then
  end with a `failed` report whose reason is `failed at <step name>: `
  followed by the step's reason. `<step name>` is the step's name in
  plain words, as its `Failed` line names it, such as `review build`.
  For a build step that failed because the tests fail on main:

  ```step-report
  outcome: failed
  reason: "failed at build: tests fail on main"
  ```

- **The guidance allows no listed model:** the `lets-choose-model`
  skill returned `none-allowed` for one of the story's steps, or for a
  dispute round. This session asks the user nothing, so it starts no
  session for that step. End with a `failed` report whose reason starts
  `stopped: the guidance allows no listed model for <step name>`,
  followed by the guidance and the listed models. `<step name>` is the
  step's name in plain words, as for a failed step. For a dispute round
  it is `dispute round`, and the reason does not start
  `failed at dispute round: `, because no round ran. For the test step,
  with `options` listing `gemini/gemini-3-pro` only and the guidance
  `Never use gemini.`:

  ```step-report
  outcome: failed
  reason: "stopped: the guidance allows no listed model for test. Guidance: Never use gemini. Listed models: gemini/gemini-3-pro"
  ```

  The user changes the guidance and runs `lets-go` again. The epic run
  settles the story from this report, as after any other stop.

- **Any other stop of the loop:** such as records that disagree, a pull
  request that is merged or closed, a settled question asked again, a
  change state the loop does not know, or a `lets delegate step run`
  exit code that stops the loop. End with this report, where the reason
  is what the stop says:

  ```step-report
  outcome: failed
  reason: "stopped: <reason>"
  ```
