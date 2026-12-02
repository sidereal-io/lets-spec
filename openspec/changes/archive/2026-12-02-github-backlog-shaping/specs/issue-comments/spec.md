## MODIFIED Requirements

### Requirement: A fold rewrites the packet line
In Shape one issue and Revision mode, a yes SHALL fold the comment by rewriting the packet lines it affects to say what is now true, without pasting the comment's text. In Shape one issue the folds SHALL ride the body write at the pass's existing confirm step, so the user sees the folded body whole before shaping writes it. In Revision mode, shaping SHALL show the folded body, get a yes, and write it with `lets backlog edit <i> --body-file <file>`, once per issue. It SHALL write the body only, and SHALL leave the issue's title and its Kind, Priority, Size and Status as they are. In Ingest, a yes SHALL take the comment into the parent issue's Scope or Open questions, and shaping SHALL leave the input issue's body unedited.

#### Scenario: A fold in Shape one issue
- **WHEN** the user says yes to a comment that moves the story's specs to a new path
- **THEN** the confirm step shows a body whose **Relevant code** line names the new path, and shaping writes the body once

#### Scenario: A comment taken in during Ingest
- **WHEN** the user says yes to a comment on the input issue during Ingest
- **THEN** the parent issue's Scope or Open questions carries the point, and the input issue's body is unchanged

#### Scenario: A fold in Revision mode on a story in progress
- **WHEN** the user says yes to a comment that moves a linked story's paths, and that story's Status is In Progress
- **THEN** shaping shows the folded body, writes it once with `lets backlog edit` and `--body-file` alone, and the Status is still In Progress

#### Scenario: A yes that changes only a stage
- **WHEN** the user says yes to a comment that changes a journey stage and not the packet
- **THEN** shaping does not edit the story's body, and `discovery.md` holds the stage change before shaping posts the reply

### Requirement: Shaping fetches the thread again after the confirm step
`lets-shape` SHALL fetch the thread again after the confirm step in Shape one issue, and after the parent issue's creation in Ingest, whether or not the earlier fetch found an unread comment. In Revision mode it SHALL fetch again after an issue's confirm step only when it asked at least one question on that issue. A comment the earlier fetch did not return, or whose last edit date changed, SHALL be shown and asked about like the others. In Shape one issue and Revision mode, when a yes changes the body, shaping SHALL confirm the updated body with the user and write it with `lets backlog edit <i> --body-file <file>`. A dismissed comment, or one that changes only the map, SHALL write no body. In Ingest, when a point goes into the parent, shaping SHALL confirm the updated parent body and write it with `lets backlog edit <parent> --body-file <file>`. Shaping SHALL repeat the fetch until it returns nothing new.

#### Scenario: A comment arrives during the interview
- **WHEN** a collaborator comments after shaping's first fetch and before the confirm step
- **THEN** shaping shows that comment and asks about it before it posts the reply, and the reply lists it

#### Scenario: A comment arrives on a thread that was empty
- **WHEN** the first fetch found no comment, and a collaborator comments during the interview
- **THEN** the second fetch returns it, and shaping shows it and asks about it

#### Scenario: A comment arrives while Revision mode judges a story
- **WHEN** a collaborator comments on a linked story after its first fetch and before its reply
- **THEN** shaping shows that comment, asks about it, and lists it in that story's reply

#### Scenario: A story with nothing to ask in Revision mode
- **WHEN** a linked story's comments are all labelled `read`
- **THEN** shaping fetches its thread once, asks nothing, and posts no reply

#### Scenario: A second-fetch comment the user dismisses
- **WHEN** the second fetch in Revision mode returns one new comment and the user dismisses it
- **THEN** shaping writes no body, and the reply lists it as `Dismissed:`
