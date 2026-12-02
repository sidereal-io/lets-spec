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
