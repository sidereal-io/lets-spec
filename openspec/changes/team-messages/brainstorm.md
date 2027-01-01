## Story

#486 team-messages — delegates send messages to each other through the coordinator, and a fix goes to the session that did the work
https://github.com/sidereal-io/lets-spec/issues/486

## Decisions

| # | Question | Answer | Source |
|---|---|---|---|
| D1 | What must the change deliver? | A delegate can send a message in its report, and the coordinator can write one. The coordinator reads each message before it goes on, and then passes it on, answers it, sends it to a different role, or decides that no work is needed. It prints what it did. A message about a fix goes to the session that did the work, when that session can continue. `lets` records each message and its result. | Evidence: #486 packet, **Scope** in 1 to 4 |
| D2 | What stays out? | Messages on GitHub (#452, #453), a message that goes to a delegate without the coordinator, and messages between the coordinators of two goals. | Evidence: #486 packet, **Scope** out |
| D3 | What does each message hold? | The role that it is for, what is wrong, and the evidence. | Evidence: #486 packet, **Scope** in 1 |
| D4 | What happens when the session that did the work cannot continue? | A new session gets the message and the earlier report. The same holds when the coordinator gives a reason for a new session. | Evidence: #486 packet, **Scope** in 3 |
| D5 | Can a message continue a reviewer's session? | No. A second review always gets a new session. | Evidence: #486 packet, **Scope** in 5 |
| D6 | What can a message to the test writer hold? | No code, and no text of the plan except the specs. The coordinator checks this before it passes the message on, because `lets` code cannot tell code from a quoted spec line. | Evidence: #486 packet, **Scope** in 5; the check by the coordinator is an assumption |
| D7 | How many messages can a run have? | No number limits them. When the work does not converge, the coordinator raises a flag to the user, as *Raise a flag* in `skills/lets-go/SKILL.md` says. | Evidence: #486 packet, **Scope** in 6 |
| D8 | Which roles can get a message? | `plan`, `test` and `build`: the roles whose sessions write the change. A reviewer gets none (D5). The shape step has ended before the change has a branch. | Assumption |
| D9 | Who is the coordinator of a message in an epic run? | The child session of each story run does this work for its own story, because it gives out the steps of that story. It passes a flag up, as it does today. | Assumption |
| D10 | What can the coordinator answer by itself? | Only what the specs, the records or an earlier answer of the user settle. What only the user can decide goes to the user, in both question modes. | Assumption |
| D11 | Which reports can hold a message? | `done` and `needs-input`. A delegate that cannot go on before a different delegate acts reports `needs-input`, and that report can hold messages and no question. A `failed` report stops the run as today, and holds no message. | Assumption |
| D12 | Does the limit of five `needs-input` reports for a step count a report that holds only messages? | No. That limit is on questions, and D7 sets no limit on messages. | Assumption |
| D13 | Does the **Missed work** section in the prompt of a repeated build stay? | No. #439 added it for the three facts that a message now holds: who found the work, what is missing and the evidence. One form replaces it. No release holds the section yet. | Assumption |

## Changes from the story

None yet.

Confirmed by user: no
