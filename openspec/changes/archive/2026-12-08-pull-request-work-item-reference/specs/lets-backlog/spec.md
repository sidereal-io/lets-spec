## ADDED Requirements

### Requirement: item returns the work item reference
`lets backlog item <key>` SHALL return `reference`, the item's work item reference: the whole line a pull request's description holds to name the item, as the backlog provider writes it. Lets SHALL print it as the backlog provider gives it, and change no character of it. For the GitHub backlog provider, `reference` SHALL be `Closes ` followed by the item's `label`: `Closes #<n>` for an issue of this repository, and `Closes <owner>/<repo>#<n>` for an issue whose URL names another repository. The `item` line of `lets backlog --help` SHALL name `reference`.

#### Scenario: An issue of this repository
- **WHEN** the backlog provider is GitHub, and a user runs `lets backlog item 261` for issue #261 of this repository
- **THEN** it returns `"label": "#261"` and `"reference": "Closes #261"`, and the exit code is 0

#### Scenario: An issue whose URL names another repository
- **WHEN** the backlog provider is GitHub, and `gh` gives issue 12 the URL `https://github.com/acme/lib/issues/12`
- **THEN** `lets backlog item 12` returns `"label": "acme/lib#12"` and `"reference": "Closes acme/lib#12"`

#### Scenario: A plugin's reference
- **WHEN** a backlog provider plugin's `readItem` returns the item `ACME-12` with the reference `Refs ACME-12`, and a user runs `lets backlog item ACME-12`
- **THEN** it returns `"reference": "Refs ACME-12"`, and the exit code is 0

#### Scenario: The help names the field
- **WHEN** a user runs `lets backlog --help`
- **THEN** the shape on the `item <i>` line holds `reference`
