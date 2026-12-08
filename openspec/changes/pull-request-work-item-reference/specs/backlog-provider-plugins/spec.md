## ADDED Requirements

### Requirement: A plugin gives each item's work item reference
Under `apiVersion` 1, the item a plugin's `readItem` returns SHALL hold `reference`: the item's work item reference, the whole line a pull request's description holds to name the item, written as the plugin's backend expects to find it there. Lets SHALL check that `reference` is a string that is not empty, has no white space at either end and holds no line break. When `reference` is missing or fails that check, every command that reads an item through `readItem` SHALL return `backend-failed` and exit 1, with a `message` that names the module, `readItem` and `reference`. Lets SHALL write no reference of its own for a plugin's item. The declaration file SHALL declare `reference: string` on the `Item` type, with no `?`. Its comment SHALL say that the plugin writes the whole line, with the closing word when its backend uses one, that lets copies the line unchanged into the pull request, and which checks lets makes. The README's *Write a backlog provider plugin* section SHALL say the same, and the `readItem` of its example plugin SHALL return a `reference`, so a plugin copied from the example passes the check.

#### Scenario: A plugin written before the reference
- **WHEN** a plugin's `readItem` returns an item that is valid in every other field and has no `reference`, and a user runs `lets backlog item ACME-12`
- **THEN** stdout holds `"error": "backend-failed"` with a `message` that names the module, `readItem` and `reference`, and the exit code is 1

#### Scenario: Another command that reads the item
- **WHEN** a plugin's `readItem` returns an item with no `reference`, and a user runs `lets backlog waves --only ACME-12`
- **THEN** stdout holds `"error": "backend-failed"` with a `message` that names `readItem` and `reference`, and the exit code is 1

#### Scenario: A reference with a line break
- **WHEN** a plugin's `readItem` returns an item whose `reference` is `"Refs ACME-12\nmore"`, and a user runs `lets backlog item ACME-12`
- **THEN** stdout holds `"error": "backend-failed"` with a `message` that names `reference`, and the exit code is 1

#### Scenario: An empty reference
- **WHEN** a plugin's `readItem` returns an item whose `reference` is `""`, and a user runs `lets backlog item ACME-12`
- **THEN** stdout holds `"error": "backend-failed"` with a `message` that names `reference`, and the exit code is 1

#### Scenario: The file declares the reference
- **WHEN** a reader reads `types/backlog-provider.d.ts`
- **THEN** the `Item` type declares `reference: string` with no `?`, and its comment says that lets copies the line unchanged into the pull request

#### Scenario: The README's example gives a reference
- **WHEN** a reader reads the example plugin in the README's *Write a backlog provider plugin* section
- **THEN** the line that defines `readItem` names `reference`
