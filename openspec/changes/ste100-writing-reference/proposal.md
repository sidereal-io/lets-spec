<!-- Plain language: Lead with the problem and resulting behavior. Give a reader enough context to decide whether the scope solves that problem. Keep the required headings. -->

## Why

On 2026-12-19 the user decided that ASD-STE100, Simplified Technical
English, replaces plain language (ISO 24495-1) as the writing standard for
Let's Spec, followed for about 80% of its rules. Today the writing
reference, the *Writing* rule and the review criteria all cite
ISO 24495-1, and 15 skills and 11 schema step instructions repeat the same
pointer to the reference. The coming coordinator stories (#432) write new
skill text, so the standard must be stated once, in one place, first.

## What Changes

- The writing reference (`skills/lets-shape/references/plain-language.md`)
  names ASD-STE100 as the standard and says to follow it for about 80% of
  its rules. It lists no rules and copies no ASD-STE100 text (D1, D2). It
  says that Let's Spec follows part of the standard, in its own words, and
  claims no conformance (D7). It says at its top that it now names
  ASD-STE100.
- The reference keeps the reader's needs, the structure of a text, the
  reader-task check and the review criteria as Let's Spec rules, without
  the ISO 24495-1 citation (D3).
- A review reports a broken ASD-STE100 rule in text that still works for
  its reader as a Suggestion that names the rule. Such a finding never
  blocks by itself (D4). This replaces the rule that length or voice alone
  is not a defect.
- The *Writing* rule in `overlays/AGENTS.md` names ASD-STE100 and stays the
  one place that links to the reference (D6).
- The repeated pointers go (D6):
  - the "Read [Plain language] ... before writing" line in 14 skills and in
    the issue template of `lets-shape`;
  - the same paragraph in 11 step instructions of the two schemas;
  - the "Plain language:" label in the 10 template comments of the two
    schemas, and "Write in plain language" in the ADR template. Each
    comment keeps its reminder about its own artifact;
  - the method that `lets-review-pr` restates for its comment, and the
    "in plain language" of its comment template.
- The delegated review prompts of `lets-review-plan`, `lets-review-build`
  and `lets-review-pr` keep the method path and the criteria, and their
  criteria name ASD-STE100 and the Suggestion rank (D4, D6).
- No change to the `## Writing` section of the step prompts (D5), and no
  rename of the reference file, the `plain-language` spec folder or the
  `Plain-language method:` line (D8). A chore under #432 takes the renames.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `plain-language`: the writing standard is ASD-STE100 for about 80% of
  its rules; the reader-task rules stay; a broken STE rule in text that
  works is a non-blocking Suggestion; the *Writing* rule, not each skill
  and schema step, carries the working link to the reference.
- `collaborator-pr-review`: the published comment no longer has to "use
  plain language"; it follows the project's writing standard like any
  other text.

## Impact

- **Reference and rule:** `skills/lets-shape/references/plain-language.md`,
  `overlays/AGENTS.md` (the *Writing* rule that `lets sync` writes into
  each project's `AGENTS.md`).
- **Review skills:** `skills/lets-review-plan/SKILL.md`,
  `skills/lets-review-build/SKILL.md`, `skills/lets-review-pr/SKILL.md`,
  `skills/lets-review-pr/references/role-prompt.md`,
  `skills/lets-review-pr/references/comment-template.md`.
- **Other skills:** the pointer line in `lets-brainstorm`, `lets-build`,
  `lets-choose-model`, `lets-go`, `lets-plan`, `lets-setup-backlog`,
  `lets-shape` (and its `templates/issue-template.md`), `lets-test`,
  `lets-write-adrs`, `lets-write-specs` and `lets-write-tasks`.
- **Schemas:** `schemas/lets-standard/schema.yaml`,
  `schemas/lets-minimal/schema.yaml`, and the templates in
  `schemas/*/templates/`.
- **Specs:** `openspec/specs/plain-language/spec.md`,
  `openspec/specs/collaborator-pr-review/spec.md`.
- **Unchanged:** `lets` code, `lets/src/go/step-prompt.ts` and the
  `go-step-prompt` spec (D5); the file and folder names (D8); decision
  records already in `docs/decisions/`, which are history.
- **Reaches this repository** at the next release: the copies in
  `.agents/skills/` and `openspec/schemas/` come from the pinned release.
- **Accepted cost (D6):** an agent in a tool that does not load
  `AGENTS.md` sees no pointer to the writing reference in a skill.
