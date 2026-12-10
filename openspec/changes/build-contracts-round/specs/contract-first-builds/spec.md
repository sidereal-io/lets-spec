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
In this requirement, a contracts commit of the change is a commit reachable from `HEAD` whose trailer block holds `Lets-Step: build-contracts` and whose own tree holds `openspec/changes/<name>/tasks.md`. A commit with the trailer whose tree does not hold that file, such as another change's contracts commit merged in from the default branch, is not one. `lets go records` reads the trailer with the same check.

When `lets-build` runs without the words `contracts round` in its prompt, and the branch holds a contracts commit of the change, `skills/lets-build/SKILL.md` SHALL tell the build agent that a contracts round ran. The agent SHALL build as the apply instruction says, and its first commit that ticks a task SHALL also:

- tick each shared-contracts task whose contracts are committed, with its evidence on the same line;
- when `tasks.md` has a `## Deviations Ledger` heading, copy each `- ` line of the `Deviations Ledger:` paragraph of the newest contracts commit of the change into it.

When `tasks.md` has no `## Deviations Ledger` heading, as on `lets-minimal`, the agent SHALL add none and copy nothing: the notes stay in the contracts commit's message, as `lets-minimal` keeps its notes in commit messages. When every pending task is a shared-contracts task, that commit SHALL be a commit of its own. Before that commit, the agent SHALL commit no edit to `tasks.md`.

#### Scenario: The first behavior task
- **WHEN** the code round finishes the code of the first behavior task, after a contracts commit whose message holds a `Deviations Ledger:` paragraph with one note, on a change with one shared-contracts task
- **THEN** the skill tells the agent to tick the behavior task and the shared-contracts task, and to add the note under `## Deviations Ledger`, in that one commit

#### Scenario: Only shared-contracts tasks
- **WHEN** the code round runs on a change whose only pending task is a shared-contracts task whose contracts the contracts commit holds
- **THEN** the skill tells the agent to tick that task in a commit of its own

#### Scenario: Two contracts commits
- **WHEN** two commits carry `Lets-Step: build-contracts`, because the plan changed between them, and each message holds a `Deviations Ledger:` paragraph
- **THEN** the skill tells the agent to copy only the newer commit's notes

#### Scenario: Another change's contracts commit
- **WHEN** `lets-build` runs without the words `contracts round` in its prompt for the change `lets-go-chore`, and the only commit that carries `Lets-Step: build-contracts` belongs to another change, so its tree holds no `openspec/changes/lets-go-chore/tasks.md`
- **THEN** the skill tells the agent to build as *lets-build run alone builds in one session* says, and to copy no note from that commit

#### Scenario: A lets-minimal change
- **WHEN** the code round runs on a `lets-minimal` change whose `tasks.md` has no `## Deviations Ledger` heading, after a contracts commit of the change whose message holds a `Deviations Ledger:` paragraph
- **THEN** the skill tells the agent to add no `## Deviations Ledger` heading to `tasks.md` and to copy no note

### Requirement: lets-build run alone builds in one session
When `lets-build` runs without the words `contracts round` in its prompt, on a branch that holds no contracts commit of the change, as *The code round picks up after the contracts round* defines one, it SHALL build as it did before build rounds existed: contracts, then failing tests, then code, in one session, as the apply instruction says. Its commits SHALL carry no `Lets-Step:` trailer.

#### Scenario: Someone builds a change by hand
- **WHEN** a person asks an agent to build the planned change on the current branch, and no contracts commit of the change is on the branch
- **THEN** `lets-build` runs all three phases in that session, ticks the shared-contracts tasks in Phase 1 as the apply instruction says, and no commit it makes carries a `Lets-Step:` trailer

### Requirement: The contracts round's words and trailer match on both sides
The words `in its contracts round` that `lets go step-prompt` writes for `build-contracts` SHALL appear in `skills/lets-build/SKILL.md`. The trailer `Lets-Step: build-contracts` that `lets go records` reads SHALL appear in `skills/lets-build/SKILL.md`. A Node test SHALL fail, naming the missing text, when either side changes without the other.

#### Scenario: The skill drops the trailer
- **WHEN** an edit removes `Lets-Step: build-contracts` from `skills/lets-build/SKILL.md`
- **THEN** `pnpm test` fails, and the failure names `Lets-Step: build-contracts` and `skills/lets-build/SKILL.md`

#### Scenario: The prompt's words change
- **WHEN** an edit changes the `build-contracts` prompt's words `in its contracts round` in `lets go step-prompt`, and `skills/lets-build/SKILL.md` keeps the old words
- **THEN** `pnpm test` fails, and the failure names the prompt's new words and `skills/lets-build/SKILL.md`
