## RENAMED Requirements
- FROM: `### Requirement: waves reads an item's paths from its packet's Relevant code`
- TO: `### Requirement: waves reads an item's paths from its packet's Changed paths, or else its Relevant code`

## MODIFIED Requirements

### Requirement: waves reads an item's paths from its packet's Changed paths, or else its Relevant code
`lets backlog waves` SHALL read an item's paths from the `- **Changed paths**:` list item of its body when that list item names at least one path. Otherwise it SHALL read them from the `- **Relevant code**:` list item. A **Changed paths** list item that names no path SHALL count as no list item. In either list item, waves SHALL read the first such list item of the body: that line, and the indented lines that continue it. A path SHALL be a code span with no space in it that holds a `/`, or that ends in a file extension: a `.` followed by letters or digits, such as `README.md`. A leading `./` SHALL be dropped from a longer path, so `./README.md` and `README.md` are the same path. Every other code span, such as `ready --only` or `subIssues`, SHALL be ignored, and so SHALL all text outside code spans, such as section names in parentheses. When waves reads an item's **Changed paths**, it SHALL ignore that item's **Relevant code**. Two paths SHALL overlap when they are the same once a trailing `/` is dropped, or when one, with a `/` after it, starts the other: one is a folder that holds the other. The repository's root, `./` or `/`, SHALL hold every path. Two items SHALL overlap when any of their paths overlap. An item SHALL overlap every other item when it has no paths: its body has no **Changed paths** list item that names a path, and no **Relevant code** list item that names one, such as `new`.

#### Scenario: Section names and other code spans are ignored
- **WHEN** #279's body holds ``- **Relevant code**: `skills/lets-go/SKILL.md` (*Check the issue*), `lets/src/backlog/commands.ts` (`ready --only`, `subIssues`)``, and no **Changed paths** list item
- **THEN** waves reads the paths `skills/lets-go/SKILL.md` and `lets/src/backlog/commands.ts` for #279, and no other

#### Scenario: Changed paths take the place of Relevant code
- **WHEN** #328's body holds ``- **Relevant code**: `lets/src/main.ts`, `lets/src/delegate/step.ts` `` and ``- **Changed paths**: `lets/src/delegate/step.ts` ``
- **THEN** waves reads the path `lets/src/delegate/step.ts` for #328, and no other

#### Scenario: Two stories that only read the same file
- **WHEN** #321's **Relevant code** names `lets/src/main.ts` and its **Changed paths** names `lets/src/backlog/waves.ts`, and #328's **Relevant code** names `lets/src/main.ts` and its **Changed paths** names `lets/src/delegate/step.ts`
- **THEN** #321 and #328 do not overlap

#### Scenario: A changed path that another packet's Relevant code names
- **WHEN** #5's **Changed paths** names `lets/src/main.ts`, and #6 has no **Changed paths** list item and its **Relevant code** names `lets/src/main.ts`
- **THEN** #5 and #6 overlap

#### Scenario: A Changed paths line that names no path
- **WHEN** #5's body holds `- **Changed paths**: none` and its **Relevant code** names `README.md`, and #6's **Relevant code** names `README.md` too
- **THEN** waves reads the path `README.md` for #5, and #5 and #6 overlap

#### Scenario: New files under Changed paths
- **WHEN** #2's **Relevant code** is `new`, its **Changed paths** names `lets/src/report/`, and #3's **Changed paths** names `lets/src/backlog/waves.ts`
- **THEN** #2 and #3 do not overlap

#### Scenario: Two items name the same file
- **WHEN** #283's **Relevant code** holds ``- **Relevant code**: `skills/lets-go/references/shape.md` (*What shape runs*)``, and #287's holds ``- **Relevant code**: `skills/lets-go/references/shape.md` (*Pick the first ready story*)``, and neither has a **Changed paths** list item
- **THEN** #283 and #287 overlap

#### Scenario: A folder holds a file
- **WHEN** #5's **Relevant code** names `lets/src/backlog/`, and #6's names `lets/src/backlog/commands.ts`
- **THEN** #5 and #6 overlap

#### Scenario: A folder name that only starts another name
- **WHEN** #5's **Relevant code** names `skills/lets-go`, and #6's names `skills/lets-go-extra/SKILL.md`
- **THEN** #5 and #6 do not overlap

#### Scenario: The repository's root holds every path
- **WHEN** #5's **Relevant code** names `./`, and #6's names `lets/src/main.ts`
- **THEN** #5 and #6 overlap

#### Scenario: A file name with no folder
- **WHEN** #5's **Relevant code** names `README.md`, and #6's names `README.md` too
- **THEN** #5 and #6 overlap

#### Scenario: A packet that names no path
- **WHEN** #2's **Relevant code** is `new`, and #2 has no **Changed paths** list item
- **THEN** #2 overlaps every other named item
