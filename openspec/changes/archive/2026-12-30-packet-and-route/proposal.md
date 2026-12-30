## Why

`lets-go` checks each packet and selects each route by hand, from about
100 lines of prose in *Confirm the packet*, *Route* and *The step lines*.
Both are fixed checks, so an agent can get them wrong and no test can
catch it. Epic #432 makes `lets-go` short by moving each fixed sequence
into a `lets` command. This story moves these two checks into
`lets go request`, the command of #434 (D1).

## What Changes

- `lets go request` prints two new keys, `packet` and `route`, whenever
  it reads the run's issue (D1):
  - `packet` says whether the packet is `complete`, `needs-shape` or an
    `epic`. For `needs-shape`, it gives every reason (D12): no Kind, each
    missing required line, each required line with a placeholder (D11),
    and the unread comments, with their count, authors and dates (D5).
    For `complete`, it gives the `Skipped shape` line, with the date the
    command takes from the thread (D6).
  - `route` gives the schema and the route line for a complete packet. It
    applies the *Route* table in code, with fixed rules for the
    **Relevant code** row (D10) and the **Shared decisions** row (D9).
    The flow's schema comes from `openspec/config.yaml` (D7).
- `lets-go` reads these keys. Most of *Confirm the packet*, the table of
  *Route*, and the date rules of `Skipped shape` in *The step lines* are
  removed from `skills/lets-go/SKILL.md`. The skill still decides what to
  do on `needs-shape` (D3), and still runs *Check the prerequisite* (D4).
- For `next`, and for an epic run's pick, the skill runs
  `lets go request` for each candidate, in rank order, and reads its
  `packet` (D13). The epic run uses that result in *Check the issue*,
  with no second call.
- A `next` candidate with unread comments is skipped, and the run checks
  the next candidate (D14). The issue-comments scenario *The same check
  for `next`* changes to agree with what the skill and the epic run do
  now.
- **BREAKING** for a reader of `lets go request` that expects exactly
  twelve keys: the line now has fourteen. `lets-go` is the only reader.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `go-request`: the line gains the keys `packet` and `route`, with the
  rules for a complete packet, its reasons, the shape line's date and the
  route; the help names them.
- `lets-go`: *Confirm the packet*, *Route* and the `Skipped shape` line
  read the command's output instead of the prose rules; `next` and the
  epic run's pick check each candidate with `lets go request`.
- `issue-comments`: `lets go request` reads the thread for the packet
  check, not the skill; a `next` candidate with unread comments is
  skipped, not a stop of the run.
- `issue-packets`: a packet without **Changed paths** is still complete
  by the command's required lines, not by a table in the skill.

## Impact

- Code: `lets/src/go/request.ts` and a new module beside it for the
  packet check and the route; `lets/src/main.ts` for the help of
  `lets go request`.
- Tests: `tests/go/request.test.ts` gains cases for each packet result
  and each route row (D8); the contract tests in `tests/contracts/` that
  read the text of *Confirm the packet*, *Route* or the `Skipped shape`
  line change with the text.
- Skills: `skills/lets-go/SKILL.md` (*Read the request*, *Check the
  issue*, *Route*, *Find the source of demand*, *Confirm the packet*,
  *The step lines*) and `skills/lets-go/references/epic-run.md` (*Pick
  the next story*). The change removes more lines from `skills/` than it
  adds.
- Specs: `openspec/specs/go-request`, `lets-go`, `issue-comments` and
  `issue-packets`.
- Backlog cost: one thread read for each `lets go request` that reads a
  non-epic issue. A `next` run reads the thread only for the candidates
  it checks, as now. Each candidate's `lets go request` also runs
  `gh repo view`, `git ls-remote` and `gh pr view`, which today run only
  for the picked issue.
