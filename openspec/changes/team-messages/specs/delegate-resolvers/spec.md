## ADDED Requirements

### Requirement: The T3 resolver continues a thread
When `lets delegate step run` asks `t3` to continue a session, as *step run continues the session that did the work*, in *delegate-step*, says, `t3` SHALL send the text as a new message to the thread that the session's handle names, in the running T3 server. It SHALL first take the thread out of the archive when it is there. It SHALL NOT create a thread. The thread keeps its model, its mode and its checkout. `t3` SHALL wait for the run that the message starts, and SHALL read no message of an earlier run as the answer. The rules for a thread that it created SHALL hold for that run: a request that waits for a person, a proposed plan, awaited background work, the time limit and the stop.

The continued session SHALL end as follows:

- A `done` report, or the answer of a reviewer, SHALL put the thread in the archive again. A `needs-input` or `failed` report SHALL keep it out of the archive.
- T3 SHALL be taken to refuse when it has no such thread, when the thread is deleted, when it rejects one of the two requests, and when the new run fails before it gives an assistant message. `t3` SHALL then put the thread in the archive again when it was there before, and say why, so that `lets delegate step run` starts a new session.
- When T3 does not answer a request in time, the outcome is unknown: the command SHALL exit 4, name the thread on stderr, and start no other session.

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

#### Scenario: The new run passes the time limit
- **WHEN** the run that the message starts is still running at the time limit
- **THEN** T3 gets a request to stop the thread, the command exits 6, and no new session starts
