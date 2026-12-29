## Story

#434 request-lookup — one lets command finds the issue a request names, with its blockers and its branch.
https://github.com/sidereal-io/lets-spec/issues/434

## Decisions

| # | Question | Answer | Source |
|---|---|---|---|
| D1 | What input does the command take? | An issue key, the current branch, or no input. An idea in words is not an input: it still goes to the shape step. | Evidence: #434 packet, **Scope** |
| D2 | Which parts of the start of a run are out of scope? | The packet check and the route (#443), and the claim and the branch entry (#435). They stay in `lets-go` as they are. | Evidence: #434 packet, **Scope** out |
| D3 | Does *Check the prerequisite* of a glossary handoff move into the command? | No. It reads the **Glossary handoff** prose of the story and its owner issues, which needs judgment. It stays in `skills/lets-go/references/glossary-handoff.md`. | Evidence: `skills/lets-go/references/glossary-handoff.md`, *Check the prerequisite*; #432 **Scope** (the skill keeps the work that needs judgment) |
| D4 | Does the question-mode word move into the command? | No. When the word sits beside an idea, the run asks the user which reading is meant. That needs a person, so it stays in *Read the request*. | Evidence: `skills/lets-go/SKILL.md`, *Read the request* |
| D5 | How does a test run the command? | Black-box, with a stand-in `gh` on `PATH`, as `tests/support/lets.ts` gives. | Evidence: #434 packet, **Scope** in 4; `tests/support/lets.ts` |
| D6 | With no input, at the default branch, what does the command give back? | The checkout facts and the ranked ready candidates from `lets backlog ready`, with `--exclude` for claims lost in this run. The skill still runs the glossary-handoff check and *Confirm the packet* on each candidate, until #443 lets the command pick. | Assumption |
| D7 | Does the command read the change's pull request, and stop on a merged or closed one before the claim? | Yes. It reports the pull request's number, URL and state, and stops on `MERGED` or `CLOSED` with today's messages, before anything is claimed. The `lets go records` stop stays for the reads after each step. | Assumption |
| D8 | How does the command tell a rejected change from a story shaped again after its pull request closed (#429)? | By date. If the issue body was last edited after the pull request closed, the stop names the closed pull request and says to give the story a new change name. Otherwise the reason is rejected, with today's message. Both cases stop. Whether `lets-shape` renames the change stays open in #429. | Assumption |
| D9 | Does the command take the one word left of the request and run the key check itself? | Yes. The skill passes the word as one argument after `--`. A key goes to the lookup. Any other word comes back as an idea, with the stop that an idea needs the default branch when the checkout is not at it. The skill keeps the question-mode word (D4). | Assumption |

## Changes from the story

- The command's output also holds the change's pull request: its number, URL and state (D7).
- The command takes over the key check of *Read the request* (D9), so the skill loses the `lets backlog` key text there too.

Confirmed by user: yes
