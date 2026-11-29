# issue-packets Specification

## Purpose
Says how a story or bug packet marks the paths its story changes, apart from the code it only reads, so that `lets backlog waves` can tell which stories of an epic must not run at the same time.

## Requirements

### Requirement: The story and bug templates hold a Changed paths line
In `skills/lets-shape/templates/issue-template.md`, the story template and the bug template SHALL each hold a `- **Changed paths**:` list item directly after their `- **Relevant code**:` list item. Its placeholder SHALL say that it lists the paths the story creates, edits or deletes, each in a code span of its own. The **Relevant code** placeholder SHALL say that it also lists the files the story only reads. The chore template, which has no list items, SHALL not change.

#### Scenario: The story template
- **WHEN** a reader reads the story template in `skills/lets-shape/templates/issue-template.md`
- **THEN** the line after `- **Relevant code**:` starts `- **Changed paths**:`, and its placeholder names the paths the story creates, edits or deletes

#### Scenario: The bug template
- **WHEN** a reader reads the bug template in `skills/lets-shape/templates/issue-template.md`
- **THEN** the line after `- **Relevant code**:` starts `- **Changed paths**:`, and the `- **Scope**:` line follows it

### Requirement: lets-shape writes Changed paths when it can name them
When `lets-shape` writes a new story or bug packet, and it can name a path the story creates, edits or deletes, it SHALL write the **Changed paths** list item, with each such path in a code span of its own. It SHALL name there no path the story only reads; that path SHALL go under **Relevant code** only. When it can name no such path, such as for a bug whose **Relevant code** is `unknown`, it SHALL leave the **Changed paths** list item out of the packet.

#### Scenario: A story that edits one file and reads another
- **WHEN** `lets-shape` shapes a story that edits `lets/src/delegate/step.ts` and only reads `lets/src/main.ts`
- **THEN** the packet's **Relevant code** names both paths, and its **Changed paths** names `lets/src/delegate/step.ts` and not `lets/src/main.ts`

#### Scenario: A story that builds new files
- **WHEN** `lets-shape` shapes a story whose **Relevant code** is `new` and that creates the folder `lets/src/report/`
- **THEN** the packet's **Changed paths** names `lets/src/report/`

#### Scenario: A bug whose fix location is unknown
- **WHEN** `lets-shape` shapes a bug whose **Relevant code** is `unknown`
- **THEN** the packet has no **Changed paths** list item

### Requirement: A packet without Changed paths is still complete
`lets-go`'s *Confirm the packet* SHALL not require the **Changed paths** list item. A story or bug packet that has every other line its Kind requires SHALL return `complete` with or without it.

#### Scenario: A packet filed before this change
- **WHEN** `lets-go` runs *Confirm the packet* on a bug packet that holds its one-line outcome, **Expected**, **Actual**, **How to reproduce**, **Relevant code** and **Scope**, and no **Changed paths**
- **THEN** no row of the required-lines table in *Confirm the packet*, in `skills/lets-go/SKILL.md`, names **Changed paths**, so *Confirm the packet* returns `complete` and no shape step runs for the bug
