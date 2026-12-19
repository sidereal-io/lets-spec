<!-- Plain language: Each task must make sense to an agent and reviewer without the planning conversation. Name an observable outcome, its location when needed, and how to verify it. Preserve checkbox syntax and tags. -->

<!-- Text-only change: edit the source in skills/, schemas/ and overlays/, never .agents/skills/, openspec/schemas/ or the lets block of the root AGENTS.md. design.md says what each edit keeps. -->

## 1. The writing reference

- [ ] 1.1 [medium] `skills/lets-shape/references/plain-language.md` names ASD-STE100, Simplified Technical English, as the standard for about 80% of its rules, without a link, a rule list or copied ASD-STE100 text; says Let's Spec follows part of it in its own words and claims no conformance; opens with a note that it used to describe plain language and keeps its file name for now; drops the ISO definition quote and the ISO 24495-1 link; keeps the four method sections; and in *Make the meaning clear* replaces the length-and-voice sentence with the Suggestion rank of design decision 1 (verify: `grep -q 'ASD-STE100' skills/lets-shape/references/plain-language.md && ! grep -qiE '24495|iso\.org|voice alone' skills/lets-shape/references/plain-language.md`)
- [ ] 1.2 [medium] The criteria block that closes the reference keeps its `Plain-language method:` first line and its trust-boundary lines, names ASD-STE100 and the reader-task rules, and says a broken ASD-STE100 rule in text its readers can still use is reported only at the review's lowest rank, naming the rule, and never blocks by itself (design decision 2) (verify: `sed -n '/^## Include the method/,$p' skills/lets-shape/references/plain-language.md | grep -q 'ASD-STE100'`)

## 2. Review criteria [depends-on: 1]

- [ ] 2.1 [parallel] [easy] The text prompt in `skills/lets-review-build/SKILL.md` and the common block in `skills/lets-review-pr/references/role-prompt.md` carry the reference's new criteria block word for word, and the link in `lets-review-build`'s prompt section is labelled as the writing reference (verify: `grep -q 'ASD-STE100' skills/lets-review-build/SKILL.md && grep -q 'ASD-STE100' skills/lets-review-pr/references/role-prompt.md && ! grep -qi 'voice alone' skills/lets-review-build/SKILL.md skills/lets-review-pr/references/role-prompt.md`)
- [ ] 2.2 [parallel] [easy] In `skills/lets-review-plan/SKILL.md`, the reviewer check titled "Plain language (ISO 24495-1)" becomes "Writing (ASD-STE100)", with the reader-task check and the Suggestion rank in place of "Length, voice or a readability score alone is not a defect"; the link in its prompt section is labelled as the writing reference (verify: `grep -q 'Writing (ASD-STE100)' skills/lets-review-plan/SKILL.md && ! grep -qiE '24495|voice or a readability' skills/lets-review-plan/SKILL.md`)
- [ ] 2.3 [parallel] [easy] `lets-review-pr` no longer restates the method for its comment: near line 371 of `skills/lets-review-pr/SKILL.md` only "lead with the useful result, and keep role exchanges and process jargon out of the findings" stays; `references/comment-template.md` says "Fill this template." and uses `<concern>`; the link in the role-prompt section of `SKILL.md` is labelled as the writing reference (verify: `! grep -qi 'in plain language\|plain-language concern' skills/lets-review-pr/SKILL.md skills/lets-review-pr/references/comment-template.md`)

## 3. Skill pointers [depends-on: 2]

- [ ] 3.1 [medium] No `SKILL.md` and not `skills/lets-shape/templates/issue-template.md` holds the "Read [Plain language](...) before writing" sentence; each keeps its own reminder, reworded to stand without "it", and `lets-choose-model`'s pointer-only paragraph is gone (design decision 3) (verify: `! grep -rn 'Read \[Plain language\]' skills`)

## 4. Schemas and the Writing rule

- [ ] 4.1 [parallel] [easy] The 11 schema step instructions in `schemas/lets-standard/schema.yaml` and `schemas/lets-minimal/schema.yaml` lose the "Read [Plain language] ... Apply it to ..." sentences and keep "Preserve the exact headings, markers and formats this schema requires." (verify: `! grep -n 'Plain language' schemas/lets-standard/schema.yaml schemas/lets-minimal/schema.yaml && grep -c 'Preserve the exact' schemas/lets-standard/schema.yaml schemas/lets-minimal/schema.yaml`)
- [ ] 4.2 [parallel] [easy] The 10 templates under `schemas/*/templates/` keep their first comment without the "Plain language:" label, and the rules comment of `adr-template.md` ends with "- Delete this comment from the new ADR." (design decision 4) (verify: `! grep -rn 'Plain language\|plain language' schemas/lets-standard/templates schemas/lets-minimal/templates`)
- [ ] 4.3 [parallel] [easy] The first bullet of `### Writing` in `overlays/AGENTS.md` names ASD-STE100 for about 80% of its rules in place of "plain language (ISO 24495-1)", keeps the texts it covers, and keeps the one link to the reference under a label that names it as the writing reference (design decision 5) (verify: `grep -q 'ASD-STE100' overlays/AGENTS.md && grep -q 'lets-shape/references/plain-language.md' overlays/AGENTS.md && ! grep -q '24495' overlays/AGENTS.md`)

## 5. Integration [depends-on: 3, 4]

- [ ] 5.1 [easy] Only the *Writing* rule and the three review skills link to the writing reference, and no source text cites ISO 24495-1 or uses the "Plain language:" label (verify: `test "$(grep -rlE '\]\([^)]*plain-language\.md' skills schemas overlays | sort | tr '\n' ' ')" = "overlays/AGENTS.md skills/lets-review-build/SKILL.md skills/lets-review-plan/SKILL.md skills/lets-review-pr/SKILL.md " && ! grep -rnE '24495|Plain language:' skills schemas overlays`)
- [ ] 5.2 [easy] Every link in the release still resolves, both flows build, and the change validates; each spec scenario of the change is covered by a verify command above or by these checks (verify: `pnpm test && nix flake check && mise run check`)

## Deviations Ledger

<!-- Dated notes on small departures from the plan, written during apply. Stop and ask the user about a large one. -->
