# The resolvers

A resolver is the part of `lets` that turns a review or a step
into a real session in one harness. `lets` has three, and you choose them by name
under `delegate.resolvers` in your `lets` config. There is nothing to install. The README's
[Set up delegation](../README.md#set-up-delegation) section explains the
config file.

| Name | It answers | It needs | A review runs as | A step |
|---|---|---|---|---|
| [`t3`](#t3) | Inside T3 Code | T3 Code running | A new thread, archived when the review succeeds | A new thread, archived when it is done |
| [`cli`](#cli) | In any terminal | `codex`, `claude` or `agy` on your `PATH` | A child process of that CLI, in its read-only mode | A child process of that CLI, in its write mode |
| [`subagent`](#subagent) | Anywhere | nothing | Nothing: the skill runs the review in a subagent | Saves the prompt, and exits 3, so the caller runs the step in a subagent |

Each one declines where it cannot work, and the next in your config is
asked. List them in this order, and leave out any you do not use:

```yaml
version: 5
delegate:
  resolvers:
    - t3
    - cli
    - subagent
```

## `t3`

`t3` opens each fresh session as a T3 Code thread, so you can watch it
work. It runs on Linux and macOS, and runs `t3` and `git` from your
`PATH`.

It counts as inside T3 Code only when the running T3 server started
`lets`, through any number of parent processes. A terminal outside T3
Code declines, even while T3 Code runs. If you also work in other
terminals, list `cli` after it.

A session runs in the checkout you started it from. A session started
from a linked worktree runs in that worktree, on its branch, as part of
the main checkout's T3 project. From the main checkout, it runs in the project's
own checkout. Either way, a detached HEAD gives the session no branch.

A review opens in T3's default mode, not in plan mode, so the model works
through to a result instead of stopping on a plan. It can run the tests.
The tree check still keeps it read-only: a review that changes files
outside `.workspace/` gives a `failed` report at exit 0
([ADR-024](decisions/ADR-024-the-tree-check-keeps-a-review-read-only.md)).
A review whose run ends holding a proposed plan gives a `failed` report
whose `reason` is `the session returned a plan, not a result (thread <id>)`.
The thread stays, so you can read it.

A review also gives a `failed` report when the session asks a question
and waits for an answer. Its `reason` is then
`the session stopped to ask (thread <id>)`. The thread stays, so you can
answer it in T3 Code. A run that T3 shows as
`waiting` for a moment, with no question, does not count: `t3` waits for
it to end, up to the review's time limit.

A review or a step still running at its time limit exits 6. `t3` first
asks T3 Code to stop the thread, as its Stop button does, which also
stops every task the thread delegated. The thread stays, so you can see
where it stopped. When T3 Code rejects the stop, or does not accept it
within 10 seconds, stderr says that `t3` could not stop the thread, so
it may still be running.

The review's JSON line on stderr names `checkout` and `commit`. `checkout`
is where T3 records that the thread ran: its worktree, or else the
project's root. It is not where `t3` asked for the thread, so a thread T3
opened elsewhere shows up. `commit` is the full hash at that checkout's
`HEAD` after the session. Each is `null` when `lets` cannot tell.

### How a step runs

A step opens a new thread in the same checkout as a review, in default
mode with full access. The session can change files and run commands
without asking you, as a `cli` step can. It gets its model and effort as
a review does, and a time limit of 120 minutes unless `--timeout-minutes`
says otherwise. `lets delegate step run` reads the
[step report](#a-steps-report) from the thread's final message.

- A `done` step's thread is archived.
- Any other step keeps its thread, so you can read it. A thread that
  stops to ask, ends on a proposed plan, or fails after the model has
  answered gives a `failed` report at exit 0. Its `reason` names the
  thread.
- When T3 Code or your account says no before the model answers, `t3`
  archives the thread and tries the next `--model`. When every model is
  refused, the step exits 3.

To run steps somewhere else inside T3 Code, list `cli` before `t3`.

### How a thread goes on

`t3` is the one resolver that can continue a session with a
[message](#send-a-message-to-a-session). It takes the thread out of the
archive when it is there, sends the message, and reads the answer from the run
that the message starts. The thread keeps its model and its checkout. When a
person works in the thread at that moment, the message waits for that run to
end.

- A `done` report, or the answer of a reviewer, puts the thread in the archive
  again. With any other report, the thread stays.
- When T3 has no such thread, rejects the message, or the new run fails before
  the model answers, `t3` refuses, and `lets` starts a new session.
- When the run of the message does not appear in 2 minutes, nobody knows what
  T3 did with it. The time in which a person's run works does not count, but
  the time limit of the step does. The command exits 4, names the thread and
  does not stop it. Check that thread before you pass the message on again.

### Which model runs

The caller chooses the model, and `t3` runs exactly that one:

- `lets delegate step instructions` lists the
  models that T3 Code's model picker offers, as `<family>/<model>`.
  `t3` asks the running T3 server for its live catalogue each time.
- It lists a provider only when it is enabled, its status is ready or
  warning, and T3 Code does not mark it unavailable. A provider in
  warning is one T3 Code has not checked yet.
- It takes each provider in the catalogue's order, with its default
  model first. It leaves out the models you hid in T3 Code, but never a
  custom model. It lists each Gemini model once, without its effort.
- When T3 Code gives no catalogue within 10 seconds, or refuses to, it
  lists no models, says why on stderr, and still exits 0.
- A review or a step runs the model that `--model` names. A bare
  family, such as `claude`, runs that provider's default model in the
  catalogue. When you hid the default, it runs the first model you did
  not hide.
- `t3` refuses a bare family when it does not list that provider, the
  provider has no model you can see, or T3 Code gives no catalogue. It
  then tries the next `--model`.
- A Gemini model runs as given, such as `gemini-4-argon`. T3 Code has no
  effort setting for Gemini, so a review's `--effort` does not apply to
  it. A bare `gemini` runs the default model without its effort:
  `gemini-3.8-flash-high` runs as `gemini-3.8-flash`.
- When T3 Code or your account says no before the model answers, `t3`
  refuses: the command exits 3, says why on stderr, and archives any
  thread it started. Examples are a model your account cannot run, T3
  Code not running, and a repository with no T3 project. The caller can
  then try another model.

### Before the first review in T3 Code

Add your repository as a T3 project once:

```sh
t3 project add <path>
```

`t3` keeps a T3 token beside the `lets` config:

- in `$XDG_CONFIG_HOME/lets/t3-token` when `XDG_CONFIG_HOME` is
  set and not empty
- in `~/.config/lets/t3-token` otherwise

It issues a new token when none is stored there, or when T3 rejects the
one it has. T3 Code keeps its data in `~/.t3`. If you set `T3CODE_HOME`,
`t3` reads T3 Code's data from that folder instead, and issues its tokens
against it.

### After a t3 update

`t3` depends on T3 Code's internal protocol and database: it speaks
orchestration protocol 2, makes each thread with the same `launchThread`
request as the T3 UI, continues one with its `message.dispatch` command, and
reads the result from `statev2.sqlite`. A T3 Code update can break it. After
each update, run these from a T3 thread in a project that T3 knows:

```sh
printf 'Reply with the single word READY and nothing else.\n' > .workspace/p.md
lets delegate step run --for review-build --name smoke-review --prompt-file .workspace/p.md \
  --source-family claude --effort low --model gpt
```

Expect:

1. A `done` report on stdout, whose `findings` is `READY`.
2. A JSON line on stderr with `"resolver":"t3"`, `"independent":true`, and
   `"checkout"` set to the top level of the checkout you ran it from.
3. An archived thread for the review.

Then check that a step runs, and ends with its report:

```sh
printf 'Change no file. End your reply with this block, exactly:\n\n```step-report\noutcome: done\nevidence:\n  - smoke test\n```\n' > .workspace/s.md
lets delegate step run --for build --name smoke-step --prompt-file .workspace/s.md \
  --effort low --model gpt
```

Expect `"outcome":"done"` on stdout, a JSON line on stderr with
`"resolver":"t3"`, and an archived thread for the step.

Then check that the thread of the step goes on with a message. Run this in a
checkout with no `lets-go` run:

```sh
lets go assignments smoke --start
lets delegate step run --for build --name smoke-step --prompt-file .workspace/s.md \
  --effort low --model gpt
printf 'Change no file. Report done again, with the evidence: smoke message.\n' > .workspace/m.md
lets go message write --to build --text-file .workspace/m.md
lets delegate step run --for build --name smoke-step --prompt-file .workspace/s.md \
  --effort low --model gpt --message <id> --reason 'The smoke test.'
lets go assignments smoke --end
```

`<id>` is the `id` that `lets go message write` printed. Expect the evidence
`smoke message` on stdout, a JSON line on stderr with `"continued":true` and
the thread of the first run, and that one thread, with both runs, in the
archive.

Then check that `t3` still reads T3 Code's model catalogue:

```sh
lets delegate step instructions --for review-build
```

Its `options` should list the same models as the model picker in a new
T3 thread. If they are empty, stderr says why.

To check that a session from a linked worktree runs in that worktree,
run the review from one. Its `"checkout"` should be that worktree, not
the main checkout.

The review and the steps spend tokens. CI never runs them.

## `cli`

`cli` runs each review and each step headless with the command line
tool (CLI) of a model family: `codex`, `claude` or `agy`. It works in a
plain terminal, or inside another harness. It declines when none of the
three is on your `PATH`.

### Which models it lists

`lets delegate step instructions` lists the models each CLI on your `PATH` reports, in the order `gpt`,
`claude`, `gemini`:

| Family | Listed from | What it lists |
|---|---|---|
| `gpt` | `codex debug models` | `gpt/<model>` for each model codex shows, not the hidden ones |
| `claude` | nothing: `claude` cannot list its models | the bare family `claude`, which runs claude's default model |
| `gemini` | `agy models` | `gemini/<model>` for each Gemini model, once, without its effort |

Each listing gets 20 seconds. When one fails, for example because codex
is signed out, the bare family is listed instead, such as `gpt`, and a
line on stderr says why.

### How a review runs

`cli` runs the CLI of the family that `--model` names, in the repository,
and waits for its final message:

| Family | Command | The prompt goes | The answer comes from |
|---|---|---|---|
| `gpt` | `codex exec -s read-only` | on stdin | `.workspace/lets-delegate/<name>.last-message.md` |
| `claude` | `claude -p --permission-mode plan` | on stdin | stdout |
| `gemini` | `agy --mode plan … -p <prompt>` | in the arguments | stdout |

Each command gets the review's effort, and the model that `--model`
names, with `-m` for codex and `--model` for the others. A Gemini model
also gets the effort, as `gemini-3.8-flash-high`. A bare family passes no
model, so the CLI runs its default. `cli` also tries a model it did not
list. When the review succeeds, the session's files in
`.workspace/lets-delegate/` are removed. When it fails, they stay, so you
can read them.

The review's JSON line on stderr names the repository the CLI ran in as
`checkout`, and the full hash at its `HEAD` after the review as `commit`.

When a review runs past its time limit, `lets` sends `SIGTERM` to the
CLI and to every process the CLI started. Any that are still running 5
seconds later get `SIGKILL`, and `lets` exits 6. `lets` cannot stop a
process that moves itself out of the CLI's process group, such as a
daemon. Ctrl-C reaches the CLI and every process it started.

Each failure has its own result:

| What happened | Result |
|---|---|
| The CLI cannot start | Exit 3 |
| The CLI exits non-zero having printed nothing, such as for a model it cannot run | Exit 3 |
| The CLI prints and then exits non-zero, or ends with an empty message | A `failed` report at exit 0 |
| The session changes a file outside `.workspace/` | A `failed` report at exit 0 |
| The CLI runs past the time limit | Exit 6 |

Exit 3 is a refusal: the caller can try another model.

### How a step runs

A step runs the same CLI in the same way, but in its write mode:

| Family | Command | The prompt goes | The answer comes from |
|---|---|---|---|
| `gpt` | `codex exec --dangerously-bypass-approvals-and-sandbox` | on stdin | `.workspace/lets-delegate/<name>.last-message.md` |
| `claude` | `claude -p --permission-mode bypassPermissions` | on stdin | stdout |
| `gemini` | `agy --mode accept-edits --dangerously-skip-permissions … -p <prompt>` | in the arguments | stdout |

A step runs with your own rights, with no sandbox and no prompts, so it
can run any command you can. You opt in to this by listing `cli` in
`delegate.resolvers`. To run steps elsewhere, list that resolver before
`cli`, or leave `cli` out.

The step gets its effort, model and files as a review does, and a time
limit of 120 minutes unless `--timeout-minutes` says otherwise.
`lets delegate step run` reads the [step report](#a-steps-report) from
the final message. A done step's files are removed. Any other step keeps
them, so you can read them. A refusal is exit 3, and a step past its time
limit is exit 6. A CLI that prints and then exits non-zero, or ends with
no report, gives a `failed` report at exit 0.

## `subagent`

`subagent` is the default. `lets` asks it when your config lists no
`delegate.resolvers`, or where that list has `subagent`. It never declines, it can
run no model, and it starts no session.

| Request | What it does |
|---|---|
| A reviewer | Starts nothing, saves no prompt, and the command exits 3. The review skill then runs the review in a subagent. With a message, `lets` saves both texts. |
| A step | Saves the prompt, with any answers added, to `.workspace/lets-delegate/<name>.prompt.md`. Then the command exits 3, and stderr names that file. The caller runs the step in a subagent with it. |
| `instructions` | Lists no models. |

To get a fresh session in another model family, list `t3` or `cli` before
`subagent` in `delegate.resolvers`.

## A step's report

This section is for you if you write a step's prompt, or a resolver that
runs steps.

`lets delegate step run` waits for the session's final message, and reads
the step report at its end. The report is a fenced block tagged
`step-report`, holding one YAML mapping. Its `outcome` is one of three:

````markdown
```step-report
outcome: done
evidence:
  - "commit 3f2a1c0: feat: run a step"
  - "pull request #164"
```

```step-report
outcome: needs-input
questions:
  - question: Which schema should the change use?
    recommendation: lets-minimal
  - question: Should the story split?
```

```step-report
outcome: failed
reason: The tests fail on main before any change.
```
````

Tell the step to follow these rules:

- **Write the report last.** `lets` reads the last `step-report` block,
  and ignores the text before it and after it.
- **Quote a line that holds `#` or `: `.** YAML reads ` #` as the start of
  a comment, so `- pull request #164` loses its number.
- **Quote no other `step-report` block.** To show one, put it inside a
  longer fence, as this page does. A block closes only at a line of at
  least as many backticks as opened it.

A `needs-input` question may also hold `ask: true`. It asks the caller
to put that question to the user whatever the question mode: a story
run's child marks each question of a step's sixth round this way. `ask`
must be `true` or `false`. `lets` keeps `"ask":true` on the question it
prints, drops `ask: false`, and reads any other value as a report that
is not valid.

`lets` prints the report as one JSON line, `outcome` first, and adds
`date` to a `done` report. A final message with no valid report becomes a
`failed` report. Its `reason` says what is wrong, and its `message` holds
the final message. A session that the resolver reports failed becomes a
`failed` report with the resolver's reason. Exit 0 means a report is on
stdout, whatever its outcome.

### Send a message to a session

A `done` or a `needs-input` report can hold `messages`. Each one is for the
session that made the work it is about:

```yaml
messages:
  - to: plan
    text: The design gives the exit code 3 to a case that the spec gives 2.
    evidence: "design.md, D-4, and the scenario *No pointer* of the spec"
```

`to` is the role of that session: `plan`, `review-plan`, `build`, `test` or
`review-build`. `text` says what is wrong, and `evidence` where the proof is.
In a reply, `answers` is the id of the message that it replies to, in quotes.
A `needs-input` report holds questions, messages, or both.

In a `lets-go` run, `lets` records each message and prints it with an id.
`lets go assignments` lists them. The coordinator, the `lets-go` session,
then passes an open message on:

```bash
lets delegate step run --for plan --name fix-x-plan --message 3f2a9c1d \
  --reason 'It is about the design.' --prompt-file .workspace/lets-go/fix-x-plan-prompt.md \
  --effort high --model claude
```

`lets` continues the last session of that name and role when its resolver
can, and sends it only the message. Of the three resolvers, `t3` can. In
every other case, a new session gets the prompt file, the last report of the
earlier session and the message. `--new-session` asks for that too. When the
work was done in a subagent, the command exits 3 and saves both texts: the
caller can continue that subagent, or start a new one. The record line says
which happened, with `continued`.

A reviewer gets one message at a time, and answers it in its final message.
It reviews nothing else, and `lets` checks that it changed no file and made no
commit.

`lets go message write` records a message of the coordinator, and
`lets go message settle` the result of one that it does not pass on. Their
`--help` lists the options.

### Resume a step with answers

When a step reports `needs-input`, put the answers in a file:

```yaml
- question: Which schema should the change use?
  answer: lets-minimal
- question: Should the story split?
  answer: No.
```

Then run the step again, with the same `--prompt-file` and
`--answers-file <path>`. `lets` adds an `## Answers` section to the end of
the prompt. It lists each pair, and says the questions are settled. A file
that is missing, is not such a list, is empty, or holds a blank question
or answer makes the command exit 2.

### Run a step in the background

An epic run can build several stories at the same time, so it cannot
wait for each story run in turn. Two commands run a step in the
background, on any agent host whose shell can run `lets`:

```bash
lets delegate step start --for story --name fix-x-story \
  --checkout .workspace/lets-go/worktrees/fix-x \
  --prompt-file .workspace/lets-go/fix-x-story-prompt.md \
  --report-file .workspace/lets-go/fix-x-story-report.json \
  --meta-file .workspace/lets-go/fix-x-story-meta.txt \
  --effort high --model claude
lets delegate step wait --timeout-minutes 5 --name fix-x-story --name other-story
```

- `lets delegate step start` takes every option of `step run` but
  `--message`, `--reason` and `--new-session`, and starts `step run` with
  them in the background. `--checkout`, which is optional, names the
  checkout the session runs in, such as a git worktree. `--report-file` and
  `--meta-file`, which are required, take the step's stdout, its report, and
  its stderr, its record line. It prints `{"name":"<name>","pid":<pid>}` and
  exits 0, or exits 2 with nothing started on a usage error, such as a name
  whose step still runs.
- `lets delegate step wait` takes one `--name` for each step to wait
  for. When one has ended, it prints `{"name":"<name>","exit":<code>}`,
  where the code is the one `step run` gave, and exits 0. The step's
  report is then in its report file. A step whose process ended without
  an exit code, such as one that was killed, counts as exit 4, and its
  meta file says so. With `--timeout-minutes`, it exits 6 when no step
  ended in time, and each step still runs. Run it again to go on
  waiting.

Both keep their state in `.workspace/lets-delegate/` of the repository
root where `step start` ran, so run them from the same root.

### The step's guidance

The `--for` value of a session is its role, and the `team` section of
your `lets` config guides each role.
`lets delegate step instructions --for <role>` prints the selection that
applies to the role, which the calling skill ranks the models by.
`lets delegate step run` adds the instructions that apply to the role to
the prompt, so a resolver gets them with it. `team.roles.review-plan`
guides the read-only plan reviewer, while the review plan step's own
session takes `team.roles.plan`; `team.roles.review-build` and
`team.roles.build` pair the same way.
[Set up delegation](../README.md#set-up-delegation) lists every key.
