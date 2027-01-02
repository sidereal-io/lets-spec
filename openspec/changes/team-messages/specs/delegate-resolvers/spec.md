## ADDED Requirements

### Requirement: The T3 resolver continues a thread
When `lets delegate step run` asks `t3` to continue a session, as *step run continues the session that did the work*, in *delegate-step*, says, `t3` SHALL send the text as a new message to the thread that the session's handle names, in the running T3 server. It SHALL first take the thread out of the archive when it is there. It SHALL NOT create a thread. The thread keeps its model, its mode and its checkout. `t3` SHALL wait for the run that the message starts, and SHALL read no message of an earlier run as the answer. It SHALL wait at most 2 minutes for that run to appear, and SHALL NOT count the time in which a different run of the thread is active, such as one that a person started. The rules for a thread that it created SHALL hold for that run: a request that waits for a person, a proposed plan, awaited background work, the time limit and the stop.

The continued session SHALL end as follows:

- A `done` report, or the answer of a reviewer, SHALL put the thread in the archive again. A `needs-input` or `failed` report SHALL keep it out of the archive.
- T3 SHALL be taken to refuse when it has no such thread, when the thread is deleted, when it rejects one of the two requests, and when the new run fails before it gives an assistant message. `t3` SHALL then put the thread in the archive again when it was there before, and say why, so that `lets delegate step run` starts a new session.
- When T3 does not answer a request in time, or the run that the message starts does not appear in those 2 minutes or before the time limit, the outcome is unknown, because T3 can still act on the message: the command SHALL exit 4, name the thread on stderr, say to check it before the message is passed on again, and start no other session. `t3` SHALL NOT stop the thread then: a run that is active in it is not the run of the message.

#### Scenario: A thread in the archive
- **WHEN** the thread `t-1` of the session `team-messages-test` is in the archive, and `lets delegate step run` continues that session
- **THEN** T3 gets a request to take `t-1` out of the archive, then one message for `t-1`, and no request to launch a thread

#### Scenario: A thread that is not in the archive
- **WHEN** the session `team-messages-build` ended with a `needs-input` report, and `lets delegate step run` continues it
- **THEN** T3 gets one message for its thread, and no request to take it out of the archive

#### Scenario: The answer is from the new run
- **WHEN** the last message of the thread before the request ends with a `done` report whose evidence is `commit 1a2b3c4`, and the run that the message starts ends with a `done` report whose evidence is `commit 5d6e7f8`
- **THEN** stdout holds `commit 5d6e7f8` and not `commit 1a2b3c4`, and the thread is in the archive

#### Scenario: A deleted thread
- **WHEN** the user deleted the thread of the session
- **THEN** `t3` refuses to continue, and `lets delegate step run` starts a new session

#### Scenario: The run never appears
- **WHEN** T3 accepts the message, no run of the thread names that message, no other run of the thread is active, and 2 minutes pass
- **THEN** the command exits 4, stderr names `t-1`, no new session starts, and the command did not wait for the time limit of the step

#### Scenario: A person's run is active
- **WHEN** a run that a person started in the thread is active for 10 minutes after T3 accepts the message, and the run of the message then starts and ends with a `done` report
- **THEN** the command exits 0 with that report

#### Scenario: A person's run is active at the time limit
- **WHEN** T3 accepts the message, and a run that a person started in the thread is still active at the time limit of the step
- **THEN** the command exits 4, stderr names `t-1`, T3 gets no request to stop the thread, and no new session starts

#### Scenario: The new run passes the time limit
- **WHEN** the run that the message starts is still running at the time limit
- **THEN** T3 gets a request to stop the thread, the command exits 6, and no new session starts
