<!-- Plain language: Write questions and answers so a reader without the conversation can understand each decision and its source. Keep the confirmation marker exactly as written. -->

## Story

#236 backlog-provider-plugin — lets loads a backlog provider from a module the lets config names, https://github.com/sidereal-io/lets-spec/issues/236

## Decisions

| # | Question | Answer | Source |
|---|---|---|---|
| D1 | What does a plugin module export? | A default export that is a `Provider` (`description`, `parseKey`, `create`) with an `apiVersion` that lets checks before it uses the module. | Evidence: #236 packet, Scope |
| D2 | Does adding a plugin need a lets release? | No. ADR-021 left loading an adapter from a local module open, as long as lets runs it; `PROVIDERS` in `lets/src/backlog/providers.ts` is already the registry this opens. | Evidence: `docs/decisions/ADR-021-where-an-outside-command-runs.md`, #236 packet |
| D3 | What does lets check in a plugin adapter's results before policy uses them? | Claim IDs are unique safe integers; keys are not empty and have no white space at either end; `blockers` keeps the meaning `lets/src/backlog/adapter.ts` gives it. | Evidence: #236 packet, Scope; PR #369 plan review findings 1, 4, 5 |
| D4 | Which `lets/src/io.ts` changes come from PR #369? | The process-group stop (aefbf523) and the spawn-refusal fix (48852ebb), with their `tests/lets/io.test.ts` cases; not the provider-file tests. `io.ts` has not changed on `main` since. | Evidence: #236 packet; `git log` of `lets/src/io.ts` |
| D5 | What does the release add for plugin authors? | A TypeScript declaration file for `Provider`, `Adapter` and the shapes they return, matching the `apiVersion`; a fake plugin in `tests/` is written against it. | Evidence: #236 packet, Scope |
| D6 | What does the README add? | How to write a plugin, including that a plugin which calls a web API itself owns its own timeouts. | Evidence: #236 packet, Scope |
| D7 | What is out of scope? | Provider settings and their overrides (#384), the Jira Data Center plugin, and mirroring one backlog into another. | Evidence: #236 packet, Scope; #384 |
| D8 | What does the glossary call a backlog provider that lets loads from outside its release? | Backlog provider plugin: a module outside the lets release whose default export describes one backlog provider; `backlog.provider` names it by a file path, relative to the lets config file that names it, or by an npm package. Added to `openspec/glossary.md`. | User |
| D9 | How does lets tell a shipped name, a path and a package apart in `backlog.provider`? | Shipped names are checked first and always win, so a plugin cannot replace one. Otherwise a value starting with `./` or `../` is a path, and anything else is an npm package name, `@scope/name` included. | User |
| D10 | What is a plugin path relative to, and where does lets look for a package? | The folder of the lets config file that names it: the repository's `.lets/` or the user's `~/.config/lets/`. Lets looks for a package as Node would for a file in that folder, and never installs one. | User |
| D11 | Does a plugin named in the repository's committed lets config need an opt-in? | No. The README warns that lets runs the module with your rights, like any script in the repository. | User |
| D12 | What form does `apiVersion` take? | A whole number starting at 1. Lets accepts only the numbers it supports, 1 for now, and the error names them. | User |
| D13 | Which error does `lets backlog` print for a plugin it cannot use? | `unknown-backlog-provider` when the module cannot be found or loaded, has no valid `Provider` export, or has an unsupported `apiVersion`; `backend-failed` when its adapter returns results that fail the D3 checks. Both exit 1, and the message names the module and the fault. | User |
| D14 | How does a plugin author outside this repository get the declaration file? | The release tarball holds it at a fixed path, such as `types/backlog-provider.d.ts`, and the README says to copy it into the plugin's repository. | User |
| D15 | How does lets find a package from the config's folder, when `import.meta.resolve(name, parent)` ignores `parent` without a Node flag? | A one-off `module.registerHooks` resolve hook that passes the config file as `parentURL`. Tests use an import-only package found only from the config's folder, in the black-box suite and the dist check. Package plugins stay, beside paths. | User (plan review round 1, finding 1) |
| D16 | What must a plugin's `claims` return, so two sessions never both win? | Every active claim on the item, by any user, including one posted a moment before; IDs rise in the order the backend accepted the posts; a read that cannot show it saw every claim throws `code: 'backend-failed'`. Stated as doc comments on `claims` in the declaration file and in the README. A two-session test and an incomplete-read test. No skill changes. | User (plan review round 1, finding 2) |
| D17 | What does lets make of an error a plugin's write throws? | Always a failed write, with a code or without, as the GitHub adapter does. The one exception is `complete`, where a coded error means its read of whether the item is done failed. | User (plan review round 1, finding 3) |
| D18 | Which values may a `state` take? | `OPEN` or `CLOSED`, declared so for an item, its blockers and its sub-issues, and checked at the plugin boundary. | User (plan review round 1, finding 4) |
| D19 | What does lets do with fields a plugin returns beyond the declared ones? | It rebuilds each result from the declared fields only, nested objects included, and drops the rest. | User (plan review round 1, finding 5) |
| D20 | Which commands load the plugin, and what may it do then? | Every `lets backlog` command, help included. Loading the module and `parseKey` do no backend work and write nothing to stdout; diagnostics go to stderr. The declaration file and README say so. | User (plan review round 1, finding 6) |
| D21 | What deadline does a plugin's command get, and on which platforms? | The plugin's `timeoutMs` when it is a safe integer from 1 to 2147483647, and 60 seconds otherwise. The guarantee covers Linux and macOS only, the platforms lets ships for. | User (plan review round 1, finding 7) |
| D22 | How do the tests and authors run a typed plugin, and what does type-checking promise? | The tests type-check `fake-plugin.ts` and copy it as JavaScript, stripping the types at copy time. The spec names the run-time checks types cannot express, starting with a non-empty `description`. The README gives a minimal example from the copied declaration file to the JavaScript entry Node imports, and says a path plugin may be a `.ts` file, which Node 26 runs directly, while a package plugin publishes JavaScript. | User (plan review round 1, finding 8) |

## Changes from the story

None. Provider settings had already moved to #384 when the story was reshaped.

Confirmed by user: yes
