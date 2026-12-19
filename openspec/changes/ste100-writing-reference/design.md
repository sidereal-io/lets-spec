<!-- Plain language: Help the next implementer find the approach, understand the choices and act on the plan. Explain necessary technical terms. Put each risk beside its mitigation and each open question beside the decision it affects. -->

## Context

- **The source is in `skills/`, `schemas/` and `overlays/`.** The copies
  in `.agents/skills/` and `openspec/schemas/` come from the pinned
  release and are ignored by git. Edit only the source. This repository's
  own copies change at the next release.
- **The *Writing* rule** is the `### Writing` section of
  `overlays/AGENTS.md`. `lets sync` writes it, between markers, into every
  project's `AGENTS.md`, for both flows. Never edit the block in this
  repository's root `AGENTS.md`.
- **The writing reference** is `skills/lets-shape/references/plain-language.md`.
  It cites ISO 24495-1, quotes the ISO definition of plain language, and
  ends with the criteria block that delegated reviews copy.
- **The repeats** (counted on this branch, 2026-12-19):
  - a "Read [Plain language](...) before writing." sentence, followed by
    a "Use it for ..." sentence, in 14 `SKILL.md` files and in
    `skills/lets-shape/templates/issue-template.md`;
  - the same four-line paragraph in 7 step instructions of
    `schemas/lets-standard/schema.yaml` and 4 of
    `schemas/lets-minimal/schema.yaml`;
  - a `<!-- Plain language: ... -->` comment on line 1 (line 9 in
    `adr-template.md`) of the 10 templates under `schemas/*/templates/`,
    and "Write in plain language." in the rules comment of
    `adr-template.md`;
  - in `lets-review-pr`: the restated method near line 371 of `SKILL.md`,
    "Fill this template in plain language." and the
    `<plain-language concern>` placeholder in
    `references/comment-template.md`.
- **Delegated review criteria** appear four times: the closing block of
  the reference, the "Plain language (ISO 24495-1)" check in
  `lets-review-plan` (near line 284), the text prompt in
  `lets-review-build` (near line 282), and the common block in
  `lets-review-pr/references/role-prompt.md`. Each says "Length, voice or a
  readability score alone is not a defect", which D4 replaces.
- **No test reads this wording.** #312 removed the phrase tests on
  purpose. `tests/contracts/links.test.ts` checks that every link in a
  skill or schema of the release resolves, so it catches a broken link
  after an edit but not a missing one.

## Goals / Non-Goals

**Goals:**

- One place states the standard: the reference, with the *Writing* rule
  as its one link (D6).
- Every delegated review prompt carries the same criteria, with D4's
  rank.
- Each skill and template keeps the reminder about its own output.

**Non-Goals:**

- No rewrite of skill text to follow ASD-STE100. The packet puts that
  out of scope; the coordinator stories write new text under the new rule.
- No new test. A check that enforces the rules is a Could in #432.
- No edit to `lets` code or the step prompt (D5), and no rename (D8).
- No edit to existing decision records in `docs/decisions/`. Some still
  hold the template's "Plain language:" comment; they are history.

## Test Seams

- **Primary test seam:** the contract tests that `pnpm test` runs,
  chiefly `tests/contracts/links.test.ts`, which builds the release and
  checks that every link in its skills and schemas resolves. With
  `nix flake check`, which builds every flow, it proves that no edit broke
  a link and that both flows still build.
- **Existing seams reused:** `openspec validate --strict` (through
  `mise run check`) for the spec deltas. The spec scenarios about text
  ("names ASD-STE100", "the only links are in the review skills") are
  checked by a `grep` at the end of the tasks, not by a new test (#312).

## Scrutiny Tier & Blast Radius

- **Tier:** medium. The change is text only, on established patterns,
  but it touches every skill, both schemas and the review criteria that
  every delegated review carries.
- **Blast radius:** all skills in `skills/`, both schemas and their
  templates, `overlays/AGENTS.md`, and two specs. Each project that runs
  `lets sync` on the next release gets the new text. No data, no
  command output and no report format changes.

## Decisions

### 1. The reference keeps its four method sections and drops the ISO text

Keep *Give readers what they need*, *Make the information easy to find*,
*Make the information usable* and *Check the result with reader tasks*
(D3). Replace the opening:

- Remove the quoted ISO definition and the ISO 24495-1 link. Say in
  Let's Spec's own words that a text works when its readers can find what
  they need, understand it and use it.
- Add a short section, *The standard*: Let's Spec follows ASD-STE100,
  Simplified Technical English, for about 80% of its rules. It uses its
  own words, lists no rule, copies no rule text or dictionary entry, and
  claims no conformance (D1, D7). Name the standard without a link (D1).
- Add one line at the top: this reference used to describe plain
  language and now names ASD-STE100; the file keeps its name for now
  (D6, D8). The line names no ISO standard, so no ISO citation is left.

In *Make the meaning clear*, replace "Sentence length, passive voice and
readability scores ... none establishes a defect by itself" with D4: a
broken ASD-STE100 rule in text that still works is a Suggestion that
names the rule. In *Check the result with reader tasks*, replace "formal
ISO compliance" with "conformance to ASD-STE100".

*Alternative:* cut the four sections and keep only the pointer. Rejected
by D3.

### 2. One criteria block, copied into the three review skills

Rewrite the closing block of the reference, then copy it word for word
into the `lets-review-build` text prompt and the `lets-review-pr` role
prompt, as today. The block keeps its first line,
`Plain-language method: <absolute installed plain-language reference path>.`
(D8). It names ASD-STE100 and the reader-task rules, keeps the reader-task
check, and replaces "Length or voice alone is not a defect" with the D4
rank. In `lets-review-plan`, retitle the check from "Plain language
(ISO 24495-1)" to "Writing (ASD-STE100)" and make the same change.

For `lets-review-pr`, which ranks by perceived criticality and has no
Suggestion label, the block says "the lowest rank the review uses". The
spec allows this: it names Suggestion only for plan and build reviews.

*Alternative:* have the review skills point to the block instead of
copying it. Rejected: a delegated reviewer has no access to the caller's
files unless the prompt holds the text, and the skills already copy it.

### 3. Remove the pointer, keep the skill's own reminder

D6 removes the "Read [Plain language] ... before writing." sentence. In
each skill, the next sentence ("Use it for questions and the decision
ledger: ...") holds a reminder about that skill's own output. Treat it as
D6 treats the template comments: keep the reminder and reword it so it
does not depend on "it". For example, in `lets-plan`:

> In planning status, say which change is ready or what decision or
> artifact is still needed.

Where a reminder only repeats the method, as in `lets-choose-model`
(the pointer alone), delete the paragraph. In `lets-review-pr`,
`lets-review-plan` and `lets-review-build`, the reminder to include the
criteria in the delegated prompt stays; the link in their prompt section
stays too (D6).

In each schema step instruction, delete the first two sentences of the
paragraph and keep "Preserve the exact headings, markers and formats this
schema requires." It is a rule about the schema's output.

*Alternative:* delete each "Use it for" sentence too. Rejected: the
templates keep theirs under D6, and the skills' reminders are short and
specific.

### 4. Template comments lose only their label

Change `<!-- Plain language: <reminder> -->` to `<!-- <reminder> -->` in
the 10 schema templates. In `adr-template.md`, change "- Write in plain
language. Delete this comment from the new ADR." to "- Delete this comment
from the new ADR." In `lets-review-pr`'s comment template, change "Fill
this template in plain language." to "Fill this template." and
`<plain-language concern>` to `<concern>`.

### 5. The *Writing* rule names the standard and keeps the link

Rewrite the first bullet of `### Writing` in `overlays/AGENTS.md` to name
ASD-STE100 for about 80% of its rules, keep the find–understand–use
sentence and the list of texts it covers, and keep the link to the
reference, with a label that names what it is, such as
"[Writing reference](...)". The second bullet, about `.workspace/`, stays.

### 6. The spec requirement headings keep their names

The three modified requirements of `plain-language` keep their headings,
which say "plain language", so archive can match them. The rename chore
(D8) can rename them with the spec folder.

## Risks / Trade-offs

- [An agent in a tool that does not load `AGENTS.md` gets no pointer to
  the reference] → Accepted by the user (D6). Step prompts and delegated
  review prompts still carry the path.
- [A reworded skill reminder changes a rule's meaning] → Reword only the
  subject of the sentence; keep actor, condition and stop point. The plan
  review and the build review read the diff.
- [The four copies of the criteria block drift apart] → Decision 2 copies
  one text word for word. The last task compares them.
- [A missed repeat stays in a skill] → The last task greps `skills/`,
  `schemas/` and `overlays/` for "ISO 24495", "in plain language" and the
  "Plain language:" label, and lists every file that links to the
  reference. Only the allowed links remain: the *Writing* rule and the
  delegated-prompt sections of the three review skills.

## Migration & Rollback

N/A for data. Projects get the new text when they run `lets sync` on the
next release; `lets sync` overwrites the managed files. Roll back with a
`git revert` of the change's commits and a new release.
