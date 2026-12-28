**Why:** Each fix to a skill adds more text, and the follow-ups to epic #370 (#425, #426, #427 and #429) wait for a rule that makes their plans look first for a fix that removes text or moves a rule into `lets` code.

## Story

#430 skill-changes-remove-text-first — AGENTS.md tells each agent to look first for a fix that removes skill text or moves a rule into lets code.
https://github.com/sidereal-io/lets-spec/issues/430

## Decisions

| # | Question | Answer | Source |
|---|---|---|---|
| D1 | Where does the new section go? | In `AGENTS.md`, as `## Changes to a skill`, after *Fields a text reads* and before the `<!-- BEGIN lets-spec rules` marker, so `lets sync` leaves it alone. | Evidence: #430 packet, *Where*; `AGENTS.md` |
| D2 | What does the section say? | The packet's text, word for word. | Evidence: #430 packet, *The text* |
| D3 | Does a shipped text change, such as a skill in `skills/` or `overlays/AGENTS.md`? | No. A project that only uses Let's Spec has no reason to hold this rule. | Evidence: #430 packet, *Not in a shipped skill* |
| D4 | Does `CLAUDE.md` change? | No. It is a symbolic link to `AGENTS.md`. | Evidence: `ls -l CLAUDE.md` |
| D5 | Does a contract test read the root `AGENTS.md`, so that its code spans must follow *Fields a text reads*? | No. `textPaths` reads `overlays/AGENTS.md`, not the root file. | Evidence: `tests/contracts/texts.ts` `textPaths` |
| D6 | Does this change need a spec delta? | No: set `skip_specs: true`. Only a rule for this repository's agents changes; no requirement of `lets` or of a shipped skill changes. | Assumption |
| D7 | The text's last sentence does not say where a change says why no smaller fix works. Keep it, or name a place such as the brainstorm ledger and the pull request? | Keep the packet's text as written. It is the user's text, it adds the fewest lines, and an agent records the reason where its plan records decisions. | Assumption |

## Changes from the story

None.

Confirmed by user: yes
