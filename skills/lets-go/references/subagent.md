# The subagent step

Read this file when `lets delegate step run` exits 3, and the meta file
names a saved prompt.

## Run a step in a subagent

In an epic run, each stop in this section ends only its story's run, as
[A stop in an epic run](epic-run.md#a-stop-in-an-epic-run) says.

Take this step only when `lets delegate step run` exits 3, and the meta
file names the prompt `lets` saved,
`.workspace/lets-delegate/<session>.prompt.md`. That file holds the
prompt, with any answers added.

1. Print the assignment line again, as
   [Run a step](../SKILL.md#run-a-step) says, with
   `a subagent of this session` as `<models>`. Then run that prompt in
   a subagent that starts with no context from this session. It follows the saved prompt, works only in this repository
   on the branch `<name>`, or on `<start-branch>` for shape, and makes
   only the changes that the step calls for. In an epic run's walk, this
   repository is the story's worktree, `<path>`, as
   [Wait for the wave](epic-run.md#wait-for-the-wave) says.
2. Save the subagent's final message, unchanged and in full, to
   `.workspace/lets-go/<session>-message.md`. In an epic run's walk,
   that is `<path>/.workspace/lets-go/<session>-message.md`. Write it
   with your file writing tool, not with a shell command such as a
   heredoc or `echo`: quotes and backticks in the message would break
   the command.
3. Have `lets` read the step report from that message. In an epic run's
   walk, run this from `<path>`:

   ```bash
   lets delegate step read --message-file .workspace/lets-go/<session>-message.md \
     > .workspace/lets-go/<session>-report.json
   ```

   `lets` reads the last `step-report` block and checks it, as it does
   for `lets delegate step run`. Do not read the block, check it or add
   its date yourself.
4. Act on its exit code:
   - **0**: the report file holds the report, one JSON line, whatever
     its outcome. Read it as you read a report from
     `lets delegate step run` at exit 0.
   - **Anything else**: show the user its stderr, name the step, and
     stop. Do not read a report.

### Give a subagent a message

With `--message`, the meta file names two saved files. When your harness can
continue the subagent that did the work, give that subagent the text of
`.workspace/lets-delegate/<session>.messages.md`. Otherwise run
`.workspace/lets-delegate/<session>.prompt.md` in a new one. Either way, go
on as above.

A reviewer's subagent is read-only and writes no step report, so do not run
`lets delegate step read` for it. Run `git status --porcelain` and
`git rev-parse HEAD` before and after it, and stop when one of them differs.
Then write its answer as the reply, which the record shows as the
coordinator's: put `Answer of <session>:` on the first line of the text, and
the final message, unchanged, after it. `<role>` is the role of the session
that sent the message:

```bash
lets go message write --to <role> --answers '<id>' --text-file .workspace/lets-go/<session>-message.md
```
