## MODIFIED Requirements

### Requirement: Build reads the thread before it claims
Before `lets-go` claims an issue, `lets go request` SHALL read the issue's body edit date, its creation date, its comments and its read markers as `lets backlog thread <i>` does, and give the unread comments in its `packet` key, as the `go-request` capability says. `lets-go` SHALL run no `lets backlog thread <i>`, and SHALL not restate the labels, the marker or the watermark. It SHALL link `../lets-shape/references/issue-comments.md` once, where it says that it shows nothing of what a comment says. It SHALL act on the `packet` key for `next` and for a named issue alike, before it claims the issue.

#### Scenario: The skill links the reference
- **WHEN** a reader reads `skills/lets-go/SKILL.md`
- **THEN** the reader finds the link `](../lets-shape/references/issue-comments.md)`, and the link resolves inside the installed skills in each built flow

#### Scenario: The skill reads no thread
- **WHEN** a reader reads `skills/lets-go/SKILL.md` and every file in `skills/lets-go/references/`
- **THEN** the reader finds no `lets backlog thread` and no `lets-shape read this thread.`

#### Scenario: The same check for `next`
- **WHEN** `next` checks the candidates #150 and #151 in rank order, #150's thread has a comment newer than its watermark, and #151's packet is complete
- **THEN** the run skips #150, claims nothing on it, and picks #151

### Requirement: The watermark is the later of the body's last edit and the newest read marker
`lets go request` SHALL take the watermark as the later of the issue's `lastEditedAt` and the newest read marker's `createdAt`. A read marker counts only as the reference defines it: the fixed first line from a `candidate` author. When the body was never edited and there is no marker, every comment SHALL count as newer than the watermark.

#### Scenario: A body edit after the marker
- **WHEN** a MEMBER edited the body on day 3, the newest read marker is from day 2, and a comment from day 2 is the newest comment
- **THEN** `lets go request` finds no unread comment, because the watermark is day 3

#### Scenario: A marker after the body edit
- **WHEN** the body was last edited on day 2, a COLLABORATOR's read marker is from day 3, and the newest other comment is from day 4
- **THEN** the `packet` is `needs-shape`, and its unread comments name only the day 4 comment

#### Scenario: An outsider's marker line
- **WHEN** the newest comment with the marker's first line is from an author with association NONE, posted on day 4, and the body was last edited on day 2
- **THEN** the `packet` is `needs-shape`, and its unread comments name that comment

#### Scenario: Never edited, never read
- **WHEN** the issue's `lastEditedAt` is null, no comment is a read marker, and the issue has one comment
- **THEN** the `packet` is `needs-shape`, and its unread comments name that comment

### Requirement: A comment newer than the watermark stops the run
When any comment's `createdAt`, or its `lastEditedAt` when it has one, is after the watermark, `lets go request` SHALL print the `packet` as `needs-shape`, and `lets-go` SHALL claim nothing. Who wrote the comment SHALL make no difference. A read marker SHALL never make the packet need shaping. When no comment is newer, and every required line is complete, the run SHALL go on to *Route*. For an issue the user named, on the default branch, before any shape step has run, `lets-go` runs the shape step for the issue instead of stopping, as its own spec says. For a candidate of `next`, `lets-go` skips the issue and checks the next candidate.

#### Scenario: A new comment from a bot
- **WHEN** the newest comment is from a GitHub App and is after the watermark
- **THEN** the `packet` is `needs-shape`, and `lets-go` does not claim the issue

#### Scenario: A comment edited after the watermark
- **WHEN** a comment was posted before the watermark and edited after it
- **THEN** the `packet` is `needs-shape`, and `lets-go` does not claim the issue

#### Scenario: Shaping read the thread
- **WHEN** every comment is older than the newest read marker and none was edited after it
- **THEN** the run goes on to Route

#### Scenario: No comments
- **WHEN** the issue has no comments
- **THEN** the run goes on to Route

### Requirement: The stop sends the thread to shaping
When it stops on a packet that needs shaping, `lets-go` SHALL show the `packet`'s `message`, which says how many comments shaping has not read, and names each one's author without `@`, as `ghost` when the account is deleted, and the date that put it past the watermark: its edit date when it has one, else its creation date. It SHALL say to run the `lets-shape` skill on #<i>. It SHALL show nothing of what a comment says.

#### Scenario: Two unread comments
- **WHEN** two comments are newer than the watermark, one from a MEMBER and one from a deleted account
- **THEN** the message names the member's login and date, then `ghost` and its date
- **AND** it says to run the `lets-shape` skill on #<i>, and quotes neither comment
