<!-- Plain language: Name the actor, condition and observable result. Explain necessary domain terms using the agreed glossary. Keep requirement and scenario headings and WHEN/THEN syntax exactly as required. -->

## MODIFIED Requirements

### Requirement: A second product moves the map with the user's yes
When a run's idea belongs to a new product, and the repository has one product, `lets-shape` SHALL propose kebab-case names for both products. It SHALL take them from the map's title and the idea. It SHALL show the user the move: the existing map's new path, `openspec/discovery/<first-product>.md`, and the root's table of contents. The move question SHALL be a confirmation question, with no recommendation. On a no, the run SHALL keep using `openspec/discovery.md`, and SHALL move nothing.

On a yes, `lets-shape` SHALL write the files first. It SHALL move the map to `openspec/discovery/<first-product>.md`, and write `openspec/discovery.md` from the table-of-contents template. It SHALL create `openspec/discovery/<new-product>.md` from the discovery template. Then it SHALL retarget each open parent issue whose map is the root. It SHALL find the parents with `lets backlog parents`, and keep each whose `body` field has no `Map:` line or says `Map: openspec/discovery.md`. When that command returns an `error` field, `lets-shape` SHALL show its `message` field, stop, and retarget no parent; the files already written stay. Each gets `Map: openspec/discovery/<first-product>.md`. When an issue update fails, `lets-shape` SHALL stop, and name each parent it has not retargeted.

#### Scenario: The user says yes
- **WHEN** `openspec/discovery.md` is titled `Discovery: Web shop`, the idea is a warehouse app for staff, and the user says yes to the names `web-shop` and `warehouse`
- **THEN** the old map's content is at `openspec/discovery/web-shop.md`, `openspec/discovery.md` lists `web-shop` and `warehouse`, `openspec/discovery/warehouse.md` exists, and the run writes its phases to it

#### Scenario: The new product's discovery resumes at Personas
- **WHEN** the move was made at Ingest, the run stopped, and Resume mode picks up its parent, which says `Map: openspec/discovery/warehouse.md` and `next phase: personas`
- **THEN** `openspec/discovery/warehouse.md` exists, and Resume mode writes the Personas section to it and does not stop

#### Scenario: The move at auto
- **WHEN** the user ran `lets-go auto` with a warehouse idea, and the shape step asks the move question
- **THEN** the question carries no recommendation, `lets-go` puts it to the user, and no file moves before the user answers

#### Scenario: An open parent with no Map line
- **WHEN** the user says yes to the move, and the open parent `Epic: checkout` has `Input:` and no `Map:` line
- **THEN** `Epic: checkout` then holds `Map: openspec/discovery/web-shop.md`

#### Scenario: An open parent that names the root
- **WHEN** the user says yes to the move, and the open parent `Epic: returns` says `Discovery status: in-progress` and `Map: openspec/discovery.md`
- **THEN** `Epic: returns` then holds `Map: openspec/discovery/web-shop.md`, and no longer holds `Map: openspec/discovery.md`

#### Scenario: The parent list fails
- **WHEN** the files are written, and `lets backlog parents` returns `"error": "backend-failed"`
- **THEN** `lets-shape` shows the error's message, stops, and edits no parent issue

#### Scenario: An issue update fails
- **WHEN** the files are written, `Epic: checkout` is retargeted, and the update of `Epic: returns` fails
- **THEN** `lets-shape` stops, and says that `Epic: returns` still points at the root

#### Scenario: The user says no
- **WHEN** the user says no to the move
- **THEN** no file moves, no `openspec/discovery/` folder exists, and the run writes its phases to `openspec/discovery.md`
