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
| D6 | What happens to the other places that still say plain language: link labels in about 20 skills and schemas, comments in 12 templates, "Write in plain language" in `lets-review-pr` and its comment template, and "It SHALL use plain language" in the `collaborator-pr-review` spec? | This change updates all of them to name the writing standard, so no text calls plain language the standard any more. The user said "D6: clean this up"; lets-go read that as these places, and the user named none. | User |
| D7 | Does the reference say that Let's Spec follows part of ASD-STE100, in its own words, claims no conformance, and copies no ASD-STE100 rule text or dictionary? | Yes. The packet asks for the project's own words, and a partial use of the standard cannot claim conformance. | Assumption |
| D8 | Does this change also rename `plain-language.md`, the `plain-language` spec folder and the `Plain-language method:` line of a step prompt and of the `lets-review-pr` role prompt? | No. They keep their names, and a rename chore takes them. | Evidence: #437 packet, Scope (out) |

## Changes from the story

- **Cut: the rule list.** The packet asked the reference to list the ASD-STE100 rules that apply, each with an example from a skill, and the rules left out, each with its reason. D1 and D2 remove both lists. The reference names the standard and the 80% share only.
- **Added: the review rank for a broken rule (D4).** A broken ASD-STE100 rule is a Suggestion that never blocks by itself. This replaces the present criterion that length or voice alone is not a defect.
- **Added: the wording cleanup (D6).** The changed paths grow past the packet's list: the link labels in skills and schemas, the template comments, the `lets-review-pr` skill and its comment template, and the `collaborator-pr-review` spec.
- **Split out: a rename chore (D8).** It renames `plain-language.md`, the `plain-language` spec folder and the `Plain-language method:` line, which the packet puts out of scope. File it with `lets-shape` once this ledger is confirmed, with #432 as its parent.

Confirmed by user: no
