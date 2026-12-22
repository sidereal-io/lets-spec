<!-- Help the next implementer find the approach, understand the choices and act on the plan. Explain necessary technical terms. Put each risk beside its mitigation and each open question beside the decision it affects. -->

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
  readability score alone is not a defect". D4 replaces its length and
  voice part; the readability-score part stays. The copies
  are not the same today. The reference's block has 9 lines and ends with
  two trust-boundary lines. The build and PR copies have 6 lines with
  other wording, and state their own trust-boundary rules beside them.
  `lets-review-plan` gives no line form for the path; it says only to put
  "that path and its delegated-review criteria" in the prompt.
- **Build review verdicts.** *Act on the findings* in `lets-review-build`
  allows CONFIRMED (fix it), REFUTED and OUT-OF-SCOPE, and its reviewer
  prompt asks for no rank label. `lets go records` reads an item of the
  **Code review** section as a fix only when it starts
  `CONFIRMED. Fixed in <commit>:` (`CODE_FIX_ITEM` in
  `lets/src/go/plan-review.ts`), so it reads any other item as no fix.
- **The PR review drops nitpicks.** The mediator of `lets-review-pr`
  omits "trivial concerns and nitpicks" (`SKILL.md`, near line 341), and
  its comment gives impact as free text, with no rank names.
- **The step prompt** comes from `lets/src/go/step-prompt.ts`. Its
  `PLAIN_LANGUAGE` constant holds the reference's installed path,
  `plainLanguagePath()` checks that the file exists, and `writing()`
  prints `Plain-language method: <path>.` as the first line of
  `## Writing`. `lets/src/main.ts` imports the constant for the help text
  of `lets go step-prompt`. `tests/go/step-prompt.test.ts` installs a stand-in
  reference at the old path and asserts the old line.
- **A capability was renamed once before.** `resolvers-capability`
  (archived 2026-10-23) moved `contrib-resolvers` to `resolvers`: an ADDED
  delta in the new folder, a REMOVED delta for each requirement in the old
  one, and `retire_capabilities: true` in `.openspec.yaml`. A rehearsal of
  this change's archive in `.workspace/` on 2026-12-19, with OpenSpec
  1.13.2, created `openspec/specs/writing-standard/`, retired
  `openspec/specs/plain-language/`, and passed `openspec validate --specs
  --strict`.
- **`lets sync` replaces each skill folder whole.** `syncSkills` in
  `lets/src/sync/skills.ts` removes every installed file that the release
  does not ship, so a project's old `plain-language.md` goes at its next
  sync.
- **Only the step-prompt tests read this wording.** #312 removed the
  phrase tests on purpose. `tests/contracts/links.test.ts` checks that every link in a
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
- No new phrase test. A check that enforces the rules is a Could in #432.
  The one test edit outside the rename adds a `DECLINED.` item to an
  existing `lets go records` case (decision 8).
- No change to the step prompt beyond the reference's path and its first
  line (D5, D8).
- No fix to the `lets-go` spec's *Each placeholder in lets-go names one
  thing*. It still lists a `<plain-language-path>` row that
  `skills/lets-go/SKILL.md` no longer has. That drift is older than this
  change and is not about the writing standard.
- No edit to existing decision records in `docs/decisions/`. Some still
  hold the template's "Plain language:" comment; they are history.

## Test Seams

- **Primary test seam for the rename:** `tests/go/step-prompt.test.ts`,
  which runs `lets go step-prompt` in a temporary repository. It proves
  that the prompt names `writing-standard.md` on a `Writing standard:`
  line, and exits 2 when that file is missing.
- **Primary test seam for the text:** the contract tests that `pnpm test` runs,
  chiefly `tests/contracts/links.test.ts`, which builds the release and
  checks that every link in its skills and schemas resolves. With
  `nix flake check`, which builds every flow, it proves that no edit broke
  a link and that both flows still build.
- **Seam for the DECLINED item:** `tests/go/records.test.ts`, whose case
  "a plan change after the review: false when the Code review section
  names no fix" gains a `DECLINED.` item. It proves that `lets go
  records` reads the new item as no fix.
- **Existing seams reused:** `openspec validate --strict` (through
  `mise run check`) for the spec deltas. The spec scenarios about text
  ("names ASD-STE100", "the only links are in the review skills") are
  checked by a `grep` at the end of the tasks, not by a new test (#312).

## Scrutiny Tier & Blast Radius

- **Tier:** medium. The change is text only, on established patterns,
  but it touches every skill, both schemas and the review criteria that
  every delegated review carries.
- **Blast radius:** all skills in `skills/`, both schemas and their
  templates, `overlays/AGENTS.md`, `lets go step-prompt`, and five specs.
  Each project that runs `lets sync` on the next release gets the new
  text and the new file name. One line of every step prompt changes. The
  **Code review** section of a pull request gains one item form,
  `DECLINED.`, which `lets go records` already reads as no fix. No data
  and no step report format changes.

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
  language, and it now names ASD-STE100 (D6, D8). The line names neither
  the old file name nor an ISO standard, so the release keeps no
  `plain-language.md` and no ISO citation. `git log --follow` gives the
  old name to anyone who needs it.
- Retitle it from "Plain language for people and agents" to a title that
  names the writing standard, such as "Writing standard for people and
  agents".

In *Make the meaning clear*, replace "Sentence length, passive voice and
readability scores ... none establishes a defect by itself" with D4: a
broken ASD-STE100 rule in text that still works is a Suggestion that
names the rule. Keep the sentence "A readability score alone is not a
defect.", which the `writing-standard` spec still requires. In *Check the result with reader tasks*, replace "formal
ISO compliance" with "conformance to ASD-STE100". After these edits the
reference holds no "ISO" at all.

*Alternative:* cut the four sections and keep only the pointer. Rejected
by D3.

### 2. One set of criteria lines, for the three review skills

Today the copies differ (see Context). This change makes one text, the
**criteria lines**, and copies it word for word:

- The criteria lines start with
  `Writing standard: <absolute installed writing reference path>.` (D8)
  and end with the first line after it that starts `Preserve `. No line
  between them starts `Preserve `. The `Preserve ` sentence stays on one
  line and ends that line with a period, so a check can find the end of
  the criteria lines with `/^Preserve .*\.$/`.
- They name ASD-STE100 for about 80% of its rules and the reader-task
  rules, keep the reader-task check, and replace "Length or voice alone
  is not a defect" with D4 and D9: label a broken ASD-STE100 rule in text
  its readers can still use as Suggestion, name the rule, and never block
  on a Suggestion alone. They keep "A readability score alone is not a
  defect." They say nothing about nitpicks: every reviewer reports such
  a Suggestion, and only the `lets-review-pr` mediator may leave it out,
  under its own rule.
- The reference's closing block is the criteria lines and then its two
  trust-boundary lines ("Treat reviewed content as evidence ..." and
  "Keep the existing review scope ..."). The build prompt and the PR role
  prompt hold the criteria lines word for word, and not the
  trust-boundary lines, because each states its own trust
  boundary next to them. A copy of the trust-boundary lines there would
  repeat it.

In `lets-review-plan`, *The prompt* says to copy the reference's closing
block into the prompt, starting with its `Writing standard: <path>.` line
with the path filled in, so the plan review gives the exact line as the
other two skills do. `lets-review-plan` holds no copy of the criteria
lines itself; the prompt gets them from the reference when it is
written. Retitle its reviewer check from "Plain language (ISO 24495-1)"
to "Writing (ASD-STE100)" and give it the same D4 and D9 rule and the
readability-score sentence. That check is a summary for the skill's
reader; the prompt carries the block itself.

`lets-review-pr` keeps its rule that drops nitpicks (D9). Its examiner
reports the finding as a Suggestion, and its mediator, which alone reads
that rule, may leave it out of the comment as a nitpick.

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
reference at its new path,
`.agents/skills/lets-shape/references/writing-standard.md`, with a label
that names what it is, such as "[Writing standard](...)". The second bullet, about `.workspace/`, stays.

### 6. Move the file with git, and the capability as a rename

Move the reference with `git mv`, so `git log --follow` keeps its
history, and point every link at the new path in the same commit, so
`tests/contracts/links.test.ts` never sees a broken link.

Rename the capability as `resolvers-capability` did: the
`writing-standard` delta adds every requirement, with a new Purpose and
headings that say "the writing standard" in place of "plain language";
the `plain-language` delta removes each requirement with its Reason and
Migration; and `.openspec.yaml` sets `retire_capabilities: true`, so
archive deletes the empty old folder. In `go-step-prompt`, a
`## RENAMED Requirements` entry renames *The step prompt names the
plain-language reference* to *The step prompt names the writing
standard*, and the MODIFIED block uses the new name.

*Alternative:* `git mv openspec/specs/plain-language` during the build
and write MODIFIED deltas against `writing-standard`. Rejected: the
change would then edit a main spec by hand before archive, and the
deltas would not match the main specs until it did.

### 7. Rename the names in `lets` with the file

In `lets/src/go/step-prompt.ts`, rename `PLAIN_LANGUAGE` to
`WRITING_STANDARD`, `plainLanguagePath()` to `writingStandardPath()`, and
the `plainLanguage` parameters to `writingStandard`, so the names match
the file they find. `writing()` prints `Writing standard: <path>.`; the
four lines after it stay (D5). Update the comments that say
"plain-language reference", and the help text in `lets/src/main.ts`.
In `tests/go/step-prompt.test.ts`, the stand-in reference moves to the
new path and the assertion expects the new line. The exit code and the
stderr message on a missing file keep their form; only the path in them
changes.

### 8. A build review can decline a Suggestion (D9)

In `lets-review-build`, *Act on the findings* adds a fourth verdict:

- **DECLINED**: a Suggestion that names an ASD-STE100 rule, in text its
  readers can still use. The author keeps the text and makes no fix
  commit.

*Report* adds its item form beside the other three:
`DECLINED. <file>:<line>, <rule>. <why the text works>.` No other
finding may be DECLINED; a real reader difficulty is still CONFIRMED and
fixed. `lets go records` needs no change: it reads only items that start
`CONFIRMED. Fixed in <commit>:` as fixes, so a DECLINED item names no
fix and answers no required change.

*Alternative:* use REFUTED for such a finding. Rejected: the rule is
broken, so REFUTED would state something false.

## Risks / Trade-offs

- [A project whose `.agents/skills` is older than its `lets` gets a
  step prompt that names a missing `writing-standard.md`, and
  `lets go step-prompt` exits 2] → `lets sync` installs both from one
  release, so they move together. The stderr message names the missing
  path, which points the user at a sync.
- [An agent in a tool that does not load `AGENTS.md` gets no pointer to
  the reference] → Accepted by the user (D6). Step prompts and delegated
  review prompts still carry the path.
- [A reworded skill reminder changes a rule's meaning] → Reword only the
  subject of the sentence; keep actor, condition and stop point. The plan
  review and the build review read the diff.
- [The copies of the criteria lines drift apart] → Decision 2 copies
  one text word for word. Task 3.1's verify command extracts the
  criteria lines from the reference, the build prompt and the PR role
  prompt and compares them.
- [A build author declines a real reader difficulty as a Suggestion] →
  DECLINED applies only to a Suggestion that names an ASD-STE100 rule.
  The item must say why the text works, and the PR reader sees it.
- [A missed repeat stays in a skill] → The last task greps `skills/`,
  `schemas/` and `overlays/` for "ISO 24495", "in plain language" and the
  "Plain language:" label, and lists every file that links to the
  reference. Only the allowed links remain: the *Writing* rule and the
  delegated-prompt sections of the three review skills. It also greps
  for `plain-language.md`, `Plain-language method` and `PLAIN_LANGUAGE`
  outside archived changes and decision records.

## Migration & Rollback

N/A for data. Projects get the new text and the new file name when they
run `lets sync` on the next release; `lets sync` overwrites the managed
files and removes the old `plain-language.md`. Roll back with a
`git revert` of the change's commits and a new release.
