<!-- Plain language: Write questions and answers so a reader without the conversation can understand each decision and its source. Keep the confirmation marker exactly as written. -->

## Story

#376 require-another-family — a setting makes another model family required for the test step, so the run stops instead of falling back
https://github.com/sidereal-io/lets-spec/issues/376

## Decisions

| # | Question | Answer | Source |
|---|---|---|---|
| D1 | Is there a setting that makes another family required, with a `require` value that stops the run? | No. There is no `require` value and no `delegate.test.family` setting. Models from the builder's family stay in the list, so no run stops for lack of another family. | User |
| D2 | Where does the preference for another family live? | In code: `lets delegate step instructions --for test` lists the models outside the builder's family first. `lets-go` already ranks the guidance first, then the order the options came in, so no skill gets longer. | User |
| D3 | Does the family order apply always, or only when the step has no guidance? | Always. Since `lets-go` ranks the guidance first, the order never overrides the guidance; it only decides between models the guidance leaves level. | User |
| D4 | Which build round must the test writer's family differ from? | Both rounds. `--for test` puts models outside the contracts round's family first. `--for build` puts models outside the test writer's family first. Nothing is left out. | User |
| D5 | Where does each family come from? | The `Co-Authored-By` trailer of the latest commit marked `Lets-Step: build-contracts` (for `--for test`) or `Lets-Step: test` (for `--for build`). | User |
| D6 | What if that commit or trailer is missing, or names no known family? | The options keep the resolver's order, as today. | Assumption |
| D7 | Does `--for build` also reorder for the review build step's own session? | Yes. It runs `--for build` too, and the command cannot tell the rounds apart. That session fixes the code, so keeping it off the test writer's family fits. | Assumption |
| D8 | How is a same-family fallback recorded? | Only by the commits' `Co-Authored-By` trailers. There is no new line or field. | Assumption |
| D9 | How does the glossary's *Test writer* entry read? | "The session that runs the test step. Its model is picked by the test step's guidance, `delegate.test.guidance`. Where the guidance leaves a choice, a model from a family other than the builder's comes first. It writes tests only, never the code they test, and the builder never edits its tests." Committed in 864cedfb. | User |
| D10 | What does the README change? | Its *Set up delegation* section documents the order, and the `delegate.test` row's "sensible value" changes, because the preference no longer needs guidance. | Evidence: #376 packet, *Scope* |
| D11 | What does `lets-go` change? | Only its sentence that says no rule ties the test step's models to the build model's family. The rewrite is no longer than the original. | Assumption |
| D12 | Do the reviews' own fallback rules change? | No. They stay out of this story. | Evidence: #376 packet, *Scope* (out) |

## Changes from the story

- **Cut:** the setting with `prefer` and `require` values, and the failed test step that names it (D1). The user does not want the skills to grow or a run to fail for lack of another family.
- **Added:** the code round, and the review build step's own session, put models outside the test writer's family first (D4, D7).
- **No longer holds:** #370's shared decision "A setting can make another family required."
- **To do after this step:** retitle #376, which names a required-family setting. Keep its `require-another-family — ` prefix.
- **Done during planning:** the *Test writer* entry (D9, commit 864cedfb) is committed on this branch as a `docs:` commit of its own.

Confirmed by user: yes
