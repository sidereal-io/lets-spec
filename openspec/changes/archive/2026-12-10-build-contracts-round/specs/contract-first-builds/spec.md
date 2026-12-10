## ADDED Requirements

### Requirement: The contracts round commits only the contracts
When its prompt says to run `lets-build` in its contracts round, `skills/lets-build/SKILL.md` SHALL tell the build agent to run only Phase 1, Constrain, for the pending tasks, and then stop. In that round the agent SHALL:

- tick no task, not even a shared-contracts task;
- change no path under `openspec/changes/<name>/` or `docs/decisions/`, because the delta specs are already contracts and a change there is a change to the plan;
- make exactly one commit, whose trailer block, the message's last paragraph, holds `Lets-Step: build-contracts` with the prompt's `Co-Authored-By` line;
- make that commit empty, with `git commit --allow-empty`, when Phase 1 changes no file, with a message that says the specs are the only contracts;
- put each Deviations Ledger note from Phase 1 in that commit's message, in a paragraph whose first line is `Deviations Ledger:` and whose other lines each start `- `, before the trailer block, and never in `tasks.md`;
- end with a `done` report whose evidence names that commit.

This section SHALL override the apply instruction's rules for ticking a shared-contracts task in Phase 1 and for a phase that changes no file. The schemas' apply instructions SHALL not change.

#### Scenario: A change with a new command
- **WHEN** the contracts round builds a change whose one behavior task adds a command, and Phase 1 writes the command's types and a stub that throws "not implemented"
- **THEN** the skill tells the agent to make one commit holding the types and the stub, with `Lets-Step: build-contracts` in its trailer block, and to leave `tasks.md` unchanged

#### Scenario: A change with no contract to write
- **WHEN** the contracts round builds a change whose tasks only edit skill text, so Phase 1 changes no file
- **THEN** the skill tells the agent to make one empty commit with `git commit --allow-empty`, whose message says the specs are the only contracts and whose trailer block holds `Lets-Step: build-contracts`

#### Scenario: A shared-contracts task
- **WHEN** the contracts round finishes a shared-contracts task and the project's static check passes
- **THEN** the skill tells the agent to leave the task unticked

#### Scenario: A departure found in the contracts round
- **WHEN** the contracts round records a small departure from the plan
- **THEN** the skill tells the agent to write it as a `- ` line under a `Deviations Ledger:` paragraph of the contracts commit's message, and to leave `tasks.md` unchanged

#### Scenario: A partly built change
- **WHEN** the contracts round runs on a change whose first task is ticked and whose second task's contracts are already committed
- **THEN** the skill tells the agent to write contracts for pending tasks only, and to make an empty commit when none is missing

### Requirement: The code round picks up after the contracts round
In this requirement, the contracts commit of the change is the commit that the `build-contracts` record of `lets go records <name>` names, as its `commit`. *Build contracts' record is the newest contracts commit since the plan last changed*, in *go-records*, says which commit that is, so `lets-build` applies the same tree check and the same plan rule as `lets go records`. The branch holds no contracts commit of the change when the record is `null`: for example, when the only commit with the trailer belongs to another change, belongs to an archived change that had the same name, or comes before a change to the plan.

When `lets-build` runs without the words `contracts round` in its prompt, `skills/lets-build/SKILL.md` SHALL tell the build agent to run `lets go records <name>` from the repo root before it builds. When that command exits non-zero, the agent SHALL show its stderr, build nothing and stop. When the record is not `null`, the skill SHALL tell the agent that a contracts round ran. The agent SHALL build as the apply instruction says, with one override: it SHALL not tick a shared-contracts task in Phase 1, as the apply instruction says, but only in its first commit that ticks a task, as this requirement says. The contracts are already committed, so a Phase 1 tick would commit an edit to `tasks.md` before any behavior task is ticked.

The agent SHALL hand off from the contracts round only while `openspec/changes/<name>/tasks.md` is the same in `HEAD` as in the contracts commit: `git diff --quiet <commit> HEAD -- openspec/changes/<name>/tasks.md` exits 0. Then its first commit that ticks a task SHALL also:

- tick each shared-contracts task whose contracts are committed, with its evidence on the same line;
- when `tasks.md` has a `## Deviations Ledger` heading, copy each `- ` line of the `Deviations Ledger:` paragraph of the contracts commit's message into it.

When that command exits 1, a commit after the contracts commit changed `tasks.md`: an earlier session's hand-off, or an edit to `tasks.md` made while a task was already ticked, which does not void the record. The agent SHALL copy no note; the notes stay in the contracts commit's message. Its first commit that ticks a task SHALL still tick each shared-contracts task whose contracts are committed and that is not yet ticked, so no such task is left unticked. After a hand-off, every such task is ticked, and the agent ticks nothing extra. When it exits with any other code, the agent SHALL show its stderr and stop. When `tasks.md` has no `## Deviations Ledger` heading, as on `lets-minimal`, the agent SHALL add none and copy nothing: the notes stay in the contracts commit's message, as `lets-minimal` keeps its notes in commit messages. When every pending task is a shared-contracts task, the hand-off commit SHALL be a commit of its own. Before that commit, the agent SHALL commit no edit to `tasks.md`.

#### Scenario: The first behavior task
- **WHEN** the code round finishes the code of the first behavior task, after a contracts commit whose message holds a `Deviations Ledger:` paragraph with one note, on a change with one shared-contracts task, and `tasks.md` is unchanged since the contracts commit
- **THEN** the skill tells the agent to tick the behavior task and the shared-contracts task, and to add the note under `## Deviations Ledger`, in that one commit

#### Scenario: Only shared-contracts tasks
- **WHEN** the code round runs on a change whose only pending task is a shared-contracts task whose contracts the contracts commit holds
- **THEN** the skill tells the agent to tick that task in a commit of its own

#### Scenario: Two contracts commits
- **WHEN** two commits carry `Lets-Step: build-contracts`, because the plan changed between them, each message holds a `Deviations Ledger:` paragraph, and the `build-contracts` record names the newer one
- **THEN** the skill tells the agent to copy only the newer commit's notes

#### Scenario: A resumed code round
- **WHEN** an earlier code round session ticked task 1.1 and the shared-contracts task and copied the contracts commit's note, then stopped, so `tasks.md` in `HEAD` differs from the contracts commit's copy, and a new session builds the change
- **THEN** the skill tells the agent to tick no extra task and to copy no note, so the note appears once under `## Deviations Ledger`

#### Scenario: A task list edited after the contracts commit
- **WHEN** task 1.1 was ticked before the contracts commit, a later commit edits only the wording of task 2.2 in `tasks.md`, so the `build-contracts` record still names the contracts commit, and the shared-contracts task 2.1 is unticked
- **THEN** the skill tells the agent to tick task 2.1 in its first commit that ticks a task, and to copy no note

#### Scenario: No record
- **WHEN** `lets-build` runs without the words `contracts round` in its prompt for the change `lets-go-chore`, and `lets go records lets-go-chore` prints a `null` `build-contracts` record, because the only commit that carries `Lets-Step: build-contracts` belongs to another change or to an archived change that was also named `lets-go-chore`
- **THEN** the skill tells the agent to build as *lets-build run alone builds in one session* says, and to copy no note from that commit

#### Scenario: The records cannot be read
- **WHEN** `lets-build` runs without the words `contracts round` in its prompt, and `lets go records lets-go-chore` exits 4
- **THEN** the skill tells the agent to show the command's stderr, build nothing and stop

#### Scenario: A lets-minimal change
- **WHEN** the code round runs on a `lets-minimal` change whose `tasks.md` has no `## Deviations Ledger` heading, after a contracts commit of the change whose message holds a `Deviations Ledger:` paragraph
- **THEN** the skill tells the agent to add no `## Deviations Ledger` heading to `tasks.md` and to copy no note

### Requirement: lets-build run alone builds in one session
When `lets-build` runs without the words `contracts round` in its prompt, and `lets go records <name>` prints a `null` `build-contracts` record, so the branch holds no contracts commit of the change, as *The code round picks up after the contracts round* defines one, it SHALL build as it did before build rounds existed: contracts, then failing tests, then code, in one session, as the apply instruction says. Its commits SHALL carry no `Lets-Step:` trailer.

#### Scenario: Someone builds a change by hand
- **WHEN** a person asks an agent to build the planned change on the current branch, and `lets go records <name>` prints a `null` `build-contracts` record
- **THEN** `lets-build` runs all three phases in that session, ticks the shared-contracts tasks in Phase 1 as the apply instruction says, and no commit it makes carries a `Lets-Step:` trailer

### Requirement: The contracts round's words and trailer match on both sides
The words `in its contracts round` that `lets go step-prompt` writes for `build-contracts` SHALL appear in `skills/lets-build/SKILL.md`. The trailer `Lets-Step: build-contracts` that `lets go records` reads SHALL appear in `skills/lets-build/SKILL.md`. `lets/src/go/records.ts` SHALL export the trailer's key and value, and use them to read the record. A Node test SHALL read the prompt's words from `lets go step-prompt` output and the trailer from what `records.ts` exports, never from text typed into the test, and SHALL fail, naming the missing text, when either side changes without the other.

#### Scenario: The skill drops the trailer
- **WHEN** an edit removes `Lets-Step: build-contracts` from `skills/lets-build/SKILL.md`
- **THEN** `pnpm test` fails, and the failure names `Lets-Step: build-contracts` and `skills/lets-build/SKILL.md`

#### Scenario: The command's trailer changes
- **WHEN** an edit changes the trailer that `lets/src/go/records.ts` exports to `Lets-Step: contracts`, and `skills/lets-build/SKILL.md` keeps `Lets-Step: build-contracts`
- **THEN** `pnpm test` fails, and the failure names `Lets-Step: contracts` and `skills/lets-build/SKILL.md`

#### Scenario: The prompt's words change
- **WHEN** an edit changes the `build-contracts` prompt's words `in its contracts round` in `lets go step-prompt`, and `skills/lets-build/SKILL.md` keeps the old words
- **THEN** `pnpm test` fails, and the failure names the prompt's new words and `skills/lets-build/SKILL.md`
