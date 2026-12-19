<!-- Lead with the problem and resulting behavior. Give a reader enough context to decide whether the scope solves that problem. Keep the required headings. -->

## Why

On 2026-12-19 the user decided that ASD-STE100, Simplified Technical
English, replaces plain language (ISO 24495-1) as the writing standard for
Let's Spec, followed for about 80% of its rules. Today the writing
reference, the *Writing* rule and the review criteria all cite
ISO 24495-1, and 14 skills, one skill template and 11 schema step
instructions repeat the same pointer to the reference. The coming coordinator stories (#432) write new
skill text, so the standard must be stated once, in one place, first.

## What Changes

- The writing reference moves from
  `skills/lets-shape/references/plain-language.md` to
  `skills/lets-shape/references/writing-standard.md` (D8). It names
  ASD-STE100 as the standard and says to follow it for about 80% of its
  rules. It lists no rules and copies no ASD-STE100 text (D1, D2). It says
  that Let's Spec follows part of the standard, in its own words, and
  claims no conformance (D7). A note at its top says that it used to
  describe plain language and now names ASD-STE100. The note does not
  name the old file.
- The reference keeps the reader's needs, the structure of a text, the
  reader-task check and the review criteria as Let's Spec rules, without
  the ISO 24495-1 citation (D3).
- A review reports a broken ASD-STE100 rule in text that still works for
  its reader as a Suggestion that names the rule. Such a finding never
  blocks by itself (D4). This replaces the rule that length or voice alone
  is not a defect. A review whose rules leave out nitpicks, such as
  `lets-review-pr`, may leave such a finding out (D9).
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
  `lets-review-build` and `lets-review-pr` hold the same criteria lines
  word for word. `lets-review-plan` copies the reference's closing block
  into each prompt it writes, starting with the exact
  `Writing standard: <path>.` line, and summarizes the criteria in its
  reviewer check.
- `lets-review-build` lets the author decline such a Suggestion without a
  fix commit, with an item `DECLINED. <file>:<line>, <rule>. <why the text
  works>.` in the **Code review** section (D9). `lets go records` counts
  no such item as a fix, as today it counts no REFUTED item.
- The line that gives a fresh session the reference's path changes from
  `Plain-language method: <path>.` to `Writing standard: <path>.`, in the
  step prompts that `lets go step-prompt` prints and in the delegated
  review prompts (D8). The rest of the step prompts' `## Writing` section
  stays (D5).
- The `plain-language` capability becomes `writing-standard` (D8). Its
  requirements move to the new spec folder, revised as below, and the old
  folder is retired at archive.

## Capabilities

### New Capabilities

- `writing-standard`: takes over every requirement of `plain-language`
  (D8). The writing standard is ASD-STE100 for about 80% of its rules,
  named and not copied; the reader-task rules stay; a broken STE rule in
  text that works is a non-blocking Suggestion; the *Writing* rule, not
  each skill and schema step, carries the working link to
  `writing-standard.md`.

### Modified Capabilities

- `plain-language`: retired. Each requirement is removed and moves to
  `writing-standard`.
- `go-step-prompt`: the step prompt names the writing standard, as
  `Writing standard: <path>.`, with the path of `writing-standard.md`;
  the requirement is renamed to match.
- `lets-go`: one scenario of the step-prompt requirement says "writing
  reference" in place of "plain-language reference". The skill's
  step-prompt procedure does not change; only its pointer line goes (D6).
- `collaborator-pr-review`: the published comment no longer has to "use
  plain language"; it follows the project's writing standard like any
  other text.

## Impact

- **Reference and rule:** `skills/lets-shape/references/plain-language.md`,
  renamed to `writing-standard.md`, and `overlays/AGENTS.md` (the *Writing* rule that `lets sync` writes into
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
- **`lets` code (D8):** `lets/src/go/step-prompt.ts` (the reference's
  path and the `Writing standard:` line), the help text in
  `lets/src/main.ts`, and `tests/go/step-prompt.test.ts`.
- **Specs:** `openspec/specs/plain-language/` is retired and
  `openspec/specs/writing-standard/` takes its place;
  `openspec/specs/go-step-prompt/spec.md`, `openspec/specs/lets-go/spec.md`
  and `openspec/specs/collaborator-pr-review/spec.md` change.
- **Unchanged:** the rest of the step prompt (D5); decision records
  already in `docs/decisions/` and archived changes, which are history.
- **Installed projects:** `lets sync` replaces each skill folder whole, so
  the next sync removes the old `plain-language.md` and writes
  `writing-standard.md`.
- **Reaches this repository** at the next release: the copies in
  `.agents/skills/` and `openspec/schemas/` come from the pinned release.
- **Accepted cost (D6):** an agent in a tool that does not load
  `AGENTS.md` sees no pointer to the writing reference in a skill.
