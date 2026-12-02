## MODIFIED Requirements

### Requirement: lets-shape skips a title search that already ran

When `lets-shape` shapes one issue and its input says that open issues were already searched for this idea and none is the same work, it SHALL skip its own title search and create the issue at its write. Without that note, it SHALL search open issue titles first, with `lets backlog find`, as before.

#### Scenario: The search already ran
- **WHEN** the input is an idea, with the note that open issues were searched and none is the same work
- **THEN** `lets-shape` runs no `lets backlog find` title search, and asks no question about a matching issue

#### Scenario: No note
- **WHEN** a user brings the idea `add a --quiet flag to lets sync` with no note
- **THEN** `lets-shape` searches open issue titles for its words with `lets backlog find` before it creates an issue

### Requirement: An empty epic becomes discovery's parent

When `lets-shape` runs discovery for an empty epic, the epic SHALL be the parent issue. Ingest SHALL write the parent template into the epic's own body, with `lets backlog edit <epic> --body-file <file>`, after the user confirms the new text, and SHALL create no second parent. The epic SHALL keep its title, its Kind and its other Project fields. The new body SHALL end with a section `## Original description` that holds the epic's body from before Ingest, word for word. When that body was empty, the section SHALL be left out. **Scope** SHALL restate the original text in discovery's own words. The original body is the discovery's input: this is the one write `lets-shape` makes to its input, and the section keeps every word of it. Every later phase SHALL treat the epic as it treats any parent: its stories become the epic's sub-issues, and when the whole run fits one story, the epic SHALL become that story, as Phase 5 says for any parent. The user confirms that in the Phase 5 story table. The story's new body SHALL keep the `## Original description` section at its end.

#### Scenario: Ingest writes the epic's body
- **WHEN** the user confirms Ingest for the empty epic #300, titled `Plugin backlog`, whose body is `Let teams plug in their own backlog.`
- **THEN** #300's body holds the status line, `Input: #300`, the `Map:` line and **Scope**, and ends with `## Original description` followed by `Let teams plug in their own backlog.`; its title is still `Plugin backlog`; and no issue is created

#### Scenario: An epic with an empty body
- **WHEN** Ingest writes the body of the empty epic #300, whose body was empty
- **THEN** #300's new body has no `## Original description` section

#### Scenario: The epic's stories are its sub-issues
- **WHEN** the user confirms a Phase 5 story table of three stories for #300
- **THEN** each story is created by `lets backlog create` with `--parent 300`, and no other parent issue exists for `Input: #300`

#### Scenario: The epic fits one story
- **WHEN** Phase 5 finds that the whole of #300 fits one story, and the user confirms the story table
- **THEN** #300 is retitled `<kebab-story-name> — <one-line outcome>`, its Kind becomes Story, it has no sub-issues, and its body still ends with `## Original description`
