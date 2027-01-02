## Story

#486 team-messages — delegates send messages to each other through the coordinator, and a fix goes to the session that did the work
https://github.com/sidereal-io/lets-spec/issues/486

## Decisions

| # | Question | Answer | Source |
|---|---|---|---|
| D1 | What must the change deliver? | A delegate can send a message in its report, and the coordinator can write one. The coordinator reads each message before it goes on, and then passes it on, answers it, sends it to a different role, or decides that no work is needed. D20 adds one more result: it decides a dispute. It prints what it did. A message about a fix goes to the session that did the work, when that session can continue. `lets` records each message and its result. | Evidence: #486 packet, **Scope** in 1 to 4 |
| D2 | What stays out? | Messages on GitHub (#452, #453), a message that goes to a delegate without the coordinator, and messages between the coordinators of two goals. | Evidence: #486 packet, **Scope** out |
| D3 | What does each message hold? | The role that it is for, what is wrong, and the evidence. | Evidence: #486 packet, **Scope** in 1 |
| D4 | What happens when the session that did the work cannot continue? | A new session gets the message and the earlier report. The same holds when the coordinator gives a reason for a new session. | Evidence: #486 packet, **Scope** in 3 |
| D5 | Can a message continue the session of a reviewer? | Yes, for one purpose: the reviewer answers a dispute about its own finding. Its session stays read-only, and `lets` checks after each reply that it changed no file. The reply is not a second review and sets no verdict. A second review of changed work still gets a new session. | Evidence: #486 packet, **Scope** in 5, for the second review. The rest: assumption, from the words of the user in D16; the user confirmed it on 2027-01-01 |
| D6 | What can a message to the test writer hold? | No code, and no text of the plan except the specs. The coordinator checks this before it passes the message on, because `lets` code cannot tell code from a quoted spec line. | Evidence: #486 packet, **Scope** in 5; the check by the coordinator is an assumption that the user confirmed on 2027-01-01 |
| D7 | How many messages can a run have? | No number limits them. When the work does not converge, the coordinator raises a flag to the user, as *Raise a flag* in `skills/lets-go/SKILL.md` says. | Evidence: #486 packet, **Scope** in 6 |
| D8 | Which roles can get a message? | Each role whose delegate made the work that the message is about: a plan, a test, code or the findings of a review. There is no fixed list, so a role that a later story adds (#441) needs no change here. The child of a story run gets none, because it gives out work and makes none itself. | Assumption, from the words of the user in D16; the user confirmed it on 2027-01-01 |
| D9 | Who is the coordinator of a message in an epic run? | The child session of each story run does this work for its own story, because it gives out the steps of that story. It passes a flag up, as it does today. | Assumption; the user confirmed it on 2027-01-01 |
| D10 | What can the coordinator answer by itself? | What the specs, the records or an earlier answer of the user settle, and a dispute, within the limits of D20. What only the user can decide goes to the user, in both question modes. | Assumption, from the words of the user in D16; the user confirmed it on 2027-01-01 |
| D11 | Which reports can hold a message? | `done` and `needs-input`. A delegate that cannot go on before a different delegate acts reports `needs-input`, and that report can hold messages and no question. A `failed` report stops the run as today, and holds no message. | Assumption; the user confirmed it on 2027-01-01 |
| D12 | Does the limit of five `needs-input` reports for a step count a report that holds only messages? | No. That limit is on questions, and D7 sets no limit on messages. | Assumption; the user confirmed it on 2027-01-01 |
| D13 | Does the **Missed work** section in the prompt of a repeated build stay? | No. #439 added it for the three facts that a message now holds: who found the work, what is missing and the evidence. One form replaces it. No release holds the section yet. | Assumption; the user confirmed it on 2027-01-01 |
| D14 | What does the term "message" mean? | What a delegate or the coordinator tells a delegate about the work, with the evidence. The first prompt, a step report, and a question to the user with its answer are not messages. A reply to a message is a message too. The entry is in `openspec/glossary.md`. | User |
| D15 | Which fixes go out as messages? | Only a fix that is not the delegate's own to make. The two review steps keep the narrow fixes that they make today. The plan records this decision and its alternative in a decision record. The README says, in words for a user who does not know the code: which fixes a review step makes itself, which fixes go out as messages, what this saves, and what it costs. | User |
| D16 | Does the dispute round stay? | No. Its key, its prompt section and its files go away, and no special case for a test replaces it. Any delegate can dispute or critique the work of a different delegate, whatever the work is. The delegates exchange messages to reach a resolution, and the coordinator can decide. | User |
| D17 | Which term replaces "Dispute round" in the glossary? | **Dispute:** a disagreement of one delegate with the work of a different delegate, or with a message, with the evidence. It can be about any work, such as a plan, a design, a test, code or a finding of a review. The delegates exchange messages until they agree, or until the coordinator decides or raises a flag to the user. The entries Builder, Test writer, Question mode and Delegate change to agree with it. | Assumption, from the words of the user in D16; the user confirmed it on 2027-01-01 |
| D18 | When does a review step send a dispute to its reviewer? | Only when the evidence in the repository does not settle a finding. When it does settle it, the review step refutes the finding itself and gives the evidence, as today. So most reviews need no more sessions than today. | Assumption; the user confirmed it on 2027-01-01 |
| D19 | Who changes the work after a dispute is resolved? | The delegate that owns the work, in its own session. So the test writer changes its test, also when the coordinator or the user decided. The builder never changes a test of the test writer. Today the builder makes the change that the user approves. | Assumption; the user confirmed it on 2027-01-01 |
| D20 | Who decides when the delegates do not agree? | The coordinator, at `auto` and at `ask`, and it gives its reason. It never decides against a requirement, a confirmed answer of the user or the scope, and it never fills a gap in the specs. These go to the user, as a flag or a question. | Assumption, from the words of the user in D16; the user confirmed it on 2027-01-01 |
| D21 | Where can the user see a decision of the coordinator? | In three places: the run prints it, `lets` records it in the assignment record, and a section of the pull request description lists it with its reason. So the user sees it before the merge. | Assumption, from the words of the user in D16; the user confirmed it on 2027-01-01 |
| D22 | When does a dispute go to the user as a flag? | When D20 does not let the coordinator decide, or when the same dispute comes back after its decision with no new evidence. Today, *Raise a flag* in `skills/lets-go/SKILL.md` raises a flag as soon as two delegates disagree and neither has new evidence. That sign changes: the coordinator first decides. | Assumption; the user confirmed it on 2027-01-01 |
| D23 | Do the tests of the test writer stay protected when a dispute changes the plan? | Yes, for as long as the branch holds its test commit. Today, when a task is already ticked, such a change makes the `test` record of `lets go records` `null` and the test step does not run again, so `lets-build` no longer protects the tests. | Assumption; the user confirmed it on 2027-01-01. Evidence for today: `lets/src/go/records.ts`, `skills/lets-build/SKILL.md` |
| D24 | Where does `lets` keep the messages? | In the assignment record. It gets an event for each message and an event for its result, with the reason. The text of each message goes in a file of its own that the event names, because ADR-062 permits only short lines. `lets go assignments` prints the messages, also after the run ends, until a new run starts on the same goal. | Assumption; the user confirmed it on 2027-01-01 |
| D25 | How does a session continue? | T3 Code: `lets` takes the thread out of the archive, sends the message, and archives the thread again when the session reports `done`. Command-line tools: by the id of the session, in the later story of D28. Subagent: `lets-go` continues the same subagent, when its harness can. In every other case, and when the session refuses, D4 applies. | Assumption; the user confirmed it on 2027-01-01; the later story is #489, see D28 |
| D26 | How long does a session stay open for messages? | Until the run on the goal ends, which is when `lets` closes the assignment record, and only while the checkout of the session exists. There is no time limit. A new run that goes on from a stopped run can also continue its sessions. | Assumption; the user confirmed it on 2027-01-01 |
| D27 | Do the answers of the user continue the same session? | No. Answers start a new session, as today. One exception: when a report holds questions and a message, the same session gets the answers and the reply together, when it can continue. | Assumption; the user confirmed it on 2027-01-01 |
| D28 | Is #486 still one story, and how many tasks can it have? | Yes, one story, without the resume in the command-line tools. The user permits about 16 tasks for this story, in place of the usual limit of twelve. With one behavior for each task, the plan has 18. The resume by session id in `claude`, `codex` and `agy` stays in the story #489, which #486 blocks. Until then, a message to a session of these tools starts a new session with the message and the earlier report (D4). | User, on 2027-01-01: first the new story #489, and then, after the first plan review found joined tasks, one story with about 16 tasks |

## Changes from the story

- **The dispute round goes away, and a dispute can be about any work.** The
  packet asked only whether the dispute round becomes a message. The user
  widened it (D16).
- **A reviewer can answer a dispute about its own finding.** The packet says
  only that a second review always gets a new session. That rule stays (D5).
- **The resume in the command-line tools moves to a new story,**
  [#489 cli-session-resume](https://github.com/sidereal-io/lets-spec/issues/489),
  which #486 blocks (D28).
- **The story has more than twelve tasks.** The user permitted about 16, so
  that each task holds one behavior (D28).

On 2027-01-01 the user confirmed all the rows, in two parts: first the rows
that the packet and the first draft of this ledger held, and then the rows
that changed or came with the wider meaning of a dispute, D5, D8, D10, D17 to
D23 and D28. Later on the same day, after the first plan review, the user
decided the number of tasks in D28.

Confirmed by user: yes
