## MODIFIED Requirements

### Requirement: One shared reference describes the thread read
The `lets-shape` skill SHALL ship a reference `references/issue-comments.md`. It SHALL hold the command that reads the thread, the labels, the list shown to the user, the read marker, the reply's shape and the command that posts the reply. A skill that reads comments SHALL link to that reference rather than restate it.

#### Scenario: The skill links the reference
- **WHEN** a reader reads `skills/lets-shape/SKILL.md`
- **THEN** the reader finds a link to `references/issue-comments.md`, and the link resolves inside the installed skills in each built flow

#### Scenario: The reference holds its fixed strings
- **WHEN** a reader reads `skills/lets-shape/references/issue-comments.md`
- **THEN** the reader finds the line `lets-shape read this thread.`, the labels `candidate`, `outside` and `read`, the command `lets backlog thread <i>` and the command `lets backlog comment <i> --body-file <file>`, and finds no `gh api graphql` and no `gh issue comment`

### Requirement: The thread query returns what the labels need
The thread read SHALL be one command, `lets backlog thread <i>`, which reads every page of the thread itself. For every comment, oldest first, it SHALL return the URL, the author's login, whether the author is a bot, the author association, the creation date, the last edit date and the body. It SHALL also return the issue's last body edit date and its creation date. The reference SHALL read these by the field names that `lets backlog --help` prints.

#### Scenario: A thread with a maintainer and a bot
- **WHEN** an issue holds one comment from a MEMBER and one from a GitHub App
- **THEN** `lets backlog thread <i>` returns both, the first with `"association": "MEMBER"` and `"bot": false`, the second with `"bot": true`

#### Scenario: An edited comment
- **WHEN** a comment was edited after it was posted
- **THEN** `lets backlog thread <i>` returns its last edit date, and a never-edited comment's `lastEditedAt` is null

#### Scenario: The query is checked by the test suite
- **WHEN** the Node fields check, `tests/contracts/fields.test.ts`, reads `skills/lets-shape/references/issue-comments.md`
- **THEN** each field span the reference reads from `lets backlog thread <i>` names a field that `lets backlog --help` prints

### Requirement: One reply records the fold
When the run judged at least one unread comment on an issue, `lets-shape` SHALL post exactly one comment on that issue after its confirm step completes. It SHALL post it with `lets backlog comment <i> --body-file <file>`. The confirm step completes when shaping writes the body or the parent issue, or when the user confirms that an existing packet stands unchanged. In Revision mode it completes when shaping writes the folded body, or when the user has answered the last question on that issue and nothing was folded. When the packet stands unchanged, shaping SHALL write no body and SHALL leave the Project fields as they are. The reply's first line SHALL be exactly `lets-shape read this thread.` It SHALL then list every comment judged this run. Each line SHALL start `Folded:` with what changed, `Taken into #<parent>:` with where it went, `Map updated:` with the stage and what changed, or `Dismissed:` with why. A comment that changed the body SHALL get `Folded:`, and that line SHALL also name any map change the same comment made. `Map updated:` SHALL be used only when the comment changed the map and not the body. Each line SHALL name the comment's author without `@`, and its date. A pass that stops before the confirm step completes SHALL post no reply.

#### Scenario: Two folded, one dismissed
- **WHEN** shaping read three unread comments, folded two and dismissed one, and wrote the body
- **THEN** the issue's newest comment starts `lets-shape read this thread.`, holds two `Folded:` lines and one `Dismissed:` line, and is newer than the body edit

#### Scenario: Everything dismissed on a shaped issue
- **WHEN** an already-shaped issue has one unread comment, the user dismisses it, and confirms the packet stands unchanged
- **THEN** shaping posts a reply with one `Dismissed:` line, writes no body, and the issue's Status is as it was

#### Scenario: The pass stops at size XL
- **WHEN** shaping asked about two comments and then stops because the story's size is XL
- **THEN** no body is written and no reply is posted

#### Scenario: A map change in Revision mode
- **WHEN** the user says yes to a comment that moved a stage's link to #140, and the story's body is unchanged
- **THEN** `discovery.md` links #140 at that stage before the reply is posted, and that story's reply holds one `Map updated:` line naming the stage and #140

#### Scenario: One reply per story in Revision mode
- **WHEN** Revision mode judged comments on #87 and on #102
- **THEN** #87 gets one reply and #102 gets one reply, each after its own confirm step

#### Scenario: The reference names the item
- **WHEN** a reader reads `skills/lets-shape/references/issue-comments.md`
- **THEN** the reader finds `Map updated:`

#### Scenario: The skill posts through lets backlog
- **WHEN** a reader reads `skills/lets-shape/SKILL.md`
- **THEN** the reader finds `lets backlog comment <i> --body-file <file>`, and finds no `gh issue comment`

### Requirement: Build reads the thread before it claims
In *Confirm the packet*, `lets-go` SHALL read the issue's body edit date, its creation date, its comments and its read markers with `lets backlog thread <i>`, as the reference says. It SHALL link `../lets-shape/references/issue-comments.md` rather than restate the command, the labels or the marker. It SHALL run the check for `next` and for a named issue alike, after the required-lines check and before it claims the issue.

#### Scenario: The skill links the reference
- **WHEN** a reader reads `skills/lets-go/SKILL.md`
- **THEN** the reader finds the link `](../lets-shape/references/issue-comments.md)`, and the link resolves inside the installed skills in each built flow

#### Scenario: The same check for `next`
- **WHEN** `next` selects an issue whose thread has a comment newer than its watermark
- **THEN** the run stops the same way as for a named issue, and does not move on to another candidate

### Requirement: Brainstorm reads the thread and shows it
When `lets-brainstorm` reads the story packet, it SHALL read the issue's thread with the command the reference gives. It SHALL show the user the reference's list. It SHALL link `../lets-shape/references/issue-comments.md` rather than restate the command, the labels or the marker.

#### Scenario: The skill links the reference
- **WHEN** a reader reads `skills/lets-brainstorm/SKILL.md`
- **THEN** the reader finds the link `](../lets-shape/references/issue-comments.md)`, and the link resolves inside the installed skills in each built flow

#### Scenario: An issue with two comments
- **WHEN** the brainstorm starts on an issue with one `read` comment and one `candidate` comment
- **THEN** the user sees both in one list, oldest first, before any question

#### Scenario: An issue with no comments
- **WHEN** the brainstorm starts on an issue with no comments
- **THEN** the brainstorm asks nothing about comments and the ledger cites no comment

## ADDED Requirements

### Requirement: A backlog that keeps no comments reads as an issue with no comments
When `lets backlog thread <i>` returns `error: unsupported`, the backlog provider keeps no comments. `lets-shape`, `lets-go` and `lets-brainstorm` SHALL then go on as for an issue whose thread holds no comment: shaping SHALL show no list, ask no question about a comment and post no reply; `lets-go`'s packet check SHALL find no unread comment; the brainstorm SHALL ask nothing about comments. The reference SHALL say so beside the command that reads the thread. Any other error from `lets backlog thread <i>` SHALL stop the skill: it SHALL show the error's `message` and stop, and follow its own rule for backlog errors where it has one. The reference SHALL say so, so that a skill with no rule for backlog errors, such as `lets-brainstorm`, still stops.

#### Scenario: Shaping on a backlog without comments
- **WHEN** `lets-shape` shapes `ACME-12`, and `lets backlog thread ACME-12` returns `"error": "unsupported"`
- **THEN** shaping shows no comment list, asks no comment question, runs no `lets backlog comment`, and goes on to the interview

#### Scenario: Build on a backlog without comments
- **WHEN** every required line of `ACME-12`'s packet is filled in, and `lets backlog thread ACME-12` returns `"error": "unsupported"`
- **THEN** *Confirm the packet* returns `complete`

#### Scenario: The reference says it
- **WHEN** a reader reads `skills/lets-shape/references/issue-comments.md`
- **THEN** the reader finds `error: unsupported` in the section that reads the thread

#### Scenario: A thread read that fails
- **WHEN** `lets backlog thread 149` returns `"error": "backend-failed"`
- **THEN** `lets-shape` shows the error's `message` and stops, and shows no comment list

#### Scenario: A thread read that fails in the brainstorm
- **WHEN** the brainstorm fetches #149's thread before it asks the user to confirm the ledger, and `lets backlog thread 149` returns `"error": "backend-failed"`
- **THEN** the brainstorm shows the error's `message` and stops, and does not ask the user to confirm the ledger

### Requirement: A failed reply is reported, not retried
When `lets backlog comment <i> --body-file <file>` returns `result: failed`, `lets-shape` SHALL tell the user that the reply failed, show the `message` field, and say that the reply may have landed on the issue. It SHALL not run the command again, and SHALL stop. The body and Project fields it wrote before the reply SHALL stay as they are.

#### Scenario: The post times out
- **WHEN** `lets backlog comment 149 --body-file .workspace/reply.md` returns `"result": "failed"` with the message `timed out; the write may have happened`
- **THEN** `lets-shape` shows that message, says the reply may be on #149, runs no second `lets backlog comment`, and stops

#### Scenario: The post is refused
- **WHEN** `lets backlog comment 149 --body-file .workspace/reply.md` returns `"result": "failed"` with the message `HTTP 403`
- **THEN** `lets-shape` shows `HTTP 403` and stops, and the body it wrote to #149 is unchanged
