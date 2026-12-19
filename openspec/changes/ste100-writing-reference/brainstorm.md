<!-- Plain language: Write questions and answers so a reader without the conversation can understand each decision and its source. Keep the confirmation marker exactly as written. -->

## Story

#437 ste100-writing-reference — ASD-STE100 replaces plain language as the writing standard.
https://github.com/sidereal-io/lets-spec/issues/437

## Decisions

| # | Question | Answer | Source |
|---|---|---|---|
| D1 | Which ASD-STE100 rules make up the 80% that Let's Spec follows? (The #437 packet left this to the user.) | None is listed. The writing reference and the *Writing* rule name ASD-STE100 by name only, as the text names ISO 24495-1 today, and say to follow it for about 80% of its rules. The repository lists neither the rules that apply nor the rules left out, and points to no other document. | User |
| D2 | Does D1 overrule the packet's scope, which says the reference lists the rules with examples and the rules left out with reasons? | Yes. The plan records D1 as a user decision that overrules that part of the scope. The comment of 2026-12-19 on #437 records it. The rest of the packet stands. | User |
| D3 | What happens to the parts of the present method that ASD-STE100 has no rule for: the reader's needs, the structure of a text, the reader-task check and the review criteria? (The #437 packet left this to the user.) | Keep all four as Let's Spec rules beside the pointer to ASD-STE100, without the ISO 24495-1 citation. | User |
| D4 | How does a review treat text that breaks an ASD-STE100 rule but still works for its reader, such as a clear 30-word instruction? | A finding of the lowest rank, Suggestion, that names the rule. It never blocks acceptance by itself. | User |
| D5 | Does the `## Writing` section of each step prompt (`lets/src/go/step-prompt.ts`) name ASD-STE100? | No. It already names the reference file, which will name the standard. A change there adds `lets` code, tests and a `go-step-prompt` spec change outside the story's changed paths. | Assumption |
| D6 | What happens to the other places that repeat the plain-language pointer or method: the "Read [Plain language] ... before writing" line in 15 skills and in 11 step instructions of both schemas, the "Plain language:" label in 12 template comments, the method restated in `lets-review-pr` (near line 371) and its comment template, and the `collaborator-pr-review` spec line? | Remove the repeats. The *Writing* rule in `overlays/AGENTS.md` and the writing reference are the single source. This change deletes the "Read [Plain language]" line from the skills and the schema step instructions, drops the "Plain language:" label from template comments but keeps each comment's artifact-specific reminder, and cuts the method restated in `lets-review-pr` and its comment template. Pointers stay only in prompts that go to another session: the step prompts (D5) and the review skills' delegated prompts, which keep the criteria and the method path. The `plain-language` requirement "Supply guidance to fresh sessions and both flows" changes so the *Writing* rule, not each skill, carries the working link. The user accepts that an agent in a tool that does not load `AGENTS.md` sees no pointer in a skill. | User |
| D7 | Does the reference say that Let's Spec follows part of ASD-STE100, in its own words, claims no conformance, and copies no ASD-STE100 rule text or dictionary? | Yes. The packet asks for the project's own words, and a partial use of the standard cannot claim conformance. | Assumption |
| D8 | Does this change also rename `plain-language.md`, the `plain-language` spec folder and the `Plain-language method:` line of the step prompts and the review prompts? | Yes. This change renames all three to names that match the writing standard, and files no rename chore. This overrules the #437 packet, which puts the renames out of scope. It also overrules D5 as far as the rename needs: `lets/src/go/step-prompt.ts`, its tests and the `go-step-prompt` spec change for the new path and line. The new names, chosen by the user: the reference becomes `writing-standard.md`, the spec folder becomes `writing-standard`, and the line becomes `Writing standard: <path>.` | User |

## Changes from the story

- **Cut: the rule list.** The packet asked the reference to list the ASD-STE100 rules that apply, each with an example from a skill, and the rules left out, each with its reason. D1 and D2 remove both lists. The reference names the standard and the 80% share only.
- **Added: the review rank for a broken rule (D4).** A broken ASD-STE100 rule is a Suggestion that never blocks by itself. This replaces the present criterion that length or voice alone is not a defect.
- **Added: one source for the writing rule (D6).** The changed paths grow past the packet's list: the 15 skills and both schemas lose their repeated pointer to the writing reference, the 12 templates lose their "Plain language:" label, and `lets-review-pr`, its comment template and the `collaborator-pr-review` spec lose their restated method. The `plain-language` spec's guidance requirement changes to match. No rename chore is needed for these places.
- **Added: the rename (D8).** The packet puts a new name for the reference file, the `plain-language` spec folder and the `Plain-language method:` line out of scope. This change renames all three, so the changed paths grow again: `lets/src/go/step-prompt.ts`, `tests/go/step-prompt.test.ts`, the `go-step-prompt` spec and every link to the reference. No chore is split out.

Confirmed by user: yes
