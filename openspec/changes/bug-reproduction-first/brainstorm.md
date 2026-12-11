<!-- Plain language: Write questions and answers so a reader without the conversation can understand each decision and its source. Keep the confirmation marker exactly as written. -->

## Story

#375 bug-reproduction-first — on lets-minimal, a test writer from another model family writes a bug's failing reproduction before the fix
https://github.com/sidereal-io/lets-spec/issues/375

## Decisions

| # | Question | Answer | Source |
|---|---|---|---|
| D1 | Which bugs get a reproduction: only a Bug-kind change on `lets-minimal`, or a bug on every schema? | Every change whose issue's Kind is Bug, whatever its schema. No rule, skill or record names a schema to decide it, as the #374 test step names none. A Bug of Size M on `lets-standard` gets one too. | User |
| D2 | Is the reproduction a step of its own? | No. It is part of the test step: `lets-test` writes it, in the step's one `Lets-Step: test` commit, and `lets-go` runs it in the step table's `test` row. | Evidence: #375 packet, *Scope* ("`lets-go` runs the test step when the issue's Kind is Bug") |
| D3 | Does a Bug-kind change get the test step when its delta specs change no requirement (`skip_specs: true`, or only REMOVED requirements), with no contracts round before it? | Yes. The reproduction then runs against today's code, before any fix. Those bugs, where the code breaks a spec that is already right, are the ones a reproduction helps most. | Assumption |
| D4 | What does the test writer read to write the reproduction? | The issue body only, from `lets backlog item`: *Expected*, *Actual* and *How to reproduce*, plus *Relevant code* for where to call. It takes the expected value from *Expected* or a spec, and never reads the issue's comments. | Assumption |
| D5 | What about a bug whose change also has delta specs that add or change a requirement? | The test writer tests those as the test step does today, and the reproduction goes in the same test commit. | Assumption |
| D6 | Do chores skip the test step, as the packet says? | No. A chore gets no reproduction, and nothing else changes for it: a chore whose delta specs add or change a requirement keeps the #374 test step, because it has behavior to test. | Assumption |
| D7 | What does the test writer do when the reproduction passes on today's code? | It commits nothing and stops with a `failed` report that names the bug and the test, as the test step does when a requirement's behavior already exists. | Assumption |
| D8 | What does the test writer do when no automated test can reproduce the bug, such as wording in a skill that no test reads? | It makes the test commit anyway, empty if it holds no other test, with a `No test:` line that names the bug and the reason. The code round then fixes the bug under today's rules. | Assumption |
| D9 | What does the code round do with the reproduction? | It fixes the bug until the reproduction passes, and never edits the reproduction. When it thinks the reproduction is wrong, it stops with `failed` and names the test, as for any test writer's test. | Evidence: #375 packet, *Scope*; `openspec/specs/test-step/spec.md` |
| D10 | Does a bug's test step still run once a task is ticked? | No. As for every test step, it runs only while no task in `tasks.md` is ticked. | Evidence: `openspec/specs/go-records/spec.md`, *The done key says whether each step is done* |
| D11 | Which model writes the reproduction? | The test step's model, ranked by `delegate.test.guidance` like any other step's. No skill adds a rule about the builder's family. | Evidence: `openspec/glossary.md`, *Test writer* |
| D12 | Where do later steps learn that the change is a Bug? | From the change itself: the plan step records it when it writes the change, from the issue's Kind. `lets go records` and `lets-test` then read the branch, not the backlog, to decide whether the reproduction is due. | Assumption |
| D13 | Does the glossary change? | No. *Test step* already names "the reproduction of a bug" and "the bug report" as a source. | Evidence: `openspec/glossary.md`, *Test step* |

## Changes from the story

- **Changed:** chores do not skip the test step (D6). The packet says "chores skip the test step"; the epic's reason, that chores have no behavior to test, does not hold for a chore whose delta specs add or change a requirement. Chores only get no reproduction.
- **Added:** a Bug-kind change gets the test step even with no contracts round (D3). Under #374, the test step needs a contracts record, which a bug that changes no spec never has.
- **Added:** the test writer may read the issue body (D4). Under #374 it may read only the specs, the contracts and the tests; the packet's *Expected*, *Actual* and *How to reproduce* live in the issue.
- **Added:** what the test writer does when the bug does not reproduce (D7) or cannot be tested automatically (D8). The packet does not say.
- **Changed:** every bug gets a reproduction, whatever its schema (D1). The packet scopes it to `lets-minimal` and leaves `lets-standard` out, because the test step was meant to be `lets-standard`'s; #374 shipped the test step on every schema instead, and the user wants neither step tied to a schema's name. The issue's title still says "on lets-minimal".

Confirmed by user: yes
