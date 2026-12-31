## ADDED Requirements

### Requirement: Shape one issue gives an issue a new change name when its pull request closed or merged
In Shape one issue, for an existing open issue, `lets-shape` SHALL run `lets go change-name --issue <i>` after it reads the issue, also when the user later confirms that the packet stands unchanged. Shape one issue SHALL also take an open issue that has a packet when `lets go request` stopped on it with the reason `reshaped`. When the line's `rename` is true, `lets-shape` SHALL propose a new change name before it shows the packet: lower-case kebab-case, saying the issue's new scope, and not the old name with a number added. It SHALL check each proposed name with `lets go change-name --name <name>`, and show the user only a name whose `usable` is true. The new title SHALL be the new name, ` — `, and the rest of the old title or of the new packet's title. The new title SHALL be part of what step 7 shows, under the same one yes. When the packet changes, the title SHALL go in the same `lets backlog edit <i>` as the body. When the user confirms that the packet stands unchanged, `lets-shape` SHALL write only the title, with `lets backlog edit <i> --title '<title>'`, and leave the body and the Project fields as they are. When `rename` is false, the title SHALL keep its change name. When `lets go change-name` exits with a code other than 0, `lets-shape` SHALL stop and write nothing: it SHALL show the `message` field when stdout holds one, and the command's stderr otherwise. Revision mode SHALL not run `lets go change-name`.

#### Scenario: A reshaped issue gets a new name
- **WHEN** the user shapes again open issue #374, titled `test-step — the test writer writes the failing tests`, whose pull request `test-step` was closed, and `lets go change-name --name test-writer-step` prints `usable` true
- **THEN** step 7 shows the title `test-writer-step — the test writer writes the failing tests`, and after the user's yes `lets-shape` runs one `lets backlog edit 374` with `--title 'test-writer-step — the test writer writes the failing tests'` and the packet's other options

#### Scenario: The packet stands unchanged
- **WHEN** the user comes back to #374 after `lets go request` stopped with `reshaped`, the packet was already rewritten, and the user confirms that it stands unchanged
- **THEN** after the user's yes to the new title, `lets-shape` runs `lets backlog edit 374 --title '<title>'` with no other option

#### Scenario: A proposed name is in use
- **WHEN** `lets go change-name --name test-writer-step` prints `usable` false
- **THEN** `lets-shape` does not show that name to the user, and proposes and checks another

#### Scenario: The pull request is open
- **WHEN** the issue's change name has an open pull request, and `lets go change-name --issue <i>` prints `rename` false
- **THEN** `lets-shape` keeps the title's change name

#### Scenario: The check fails
- **WHEN** `lets go change-name --issue 374` exits 4
- **THEN** `lets-shape` shows its stderr, stops, and writes nothing
