<!-- Plain language: Each task must make sense to an agent and reviewer without the planning conversation. Name an observable outcome, its location when needed, and how to verify it. Preserve checkbox syntax and tags. -->

Design.md's Decisions 1 to 8 give the approach, and brainstorm.md's D9 to D16 the answers from the plan reviews; the specs under `specs/` give each behavior's scenarios. The black-box tests live in a new `tests/backlog/settings.test.ts`, which runs `lets backlog` through `runLets` with a plugin from `tests/backlog/plugin.ts` (`withModule`, or `withPlugin` with the fake plugin's settings read from its JSON, and the settings `create` received written to its log). What no plugin can reach is tested at `run`, in a new `tests/lets/backlog/settings.test.ts`, with a `providers` argument, as `tests/lets/backlog/claim.test.ts` does. Name each test after the scenario it checks. `runLets` starts from `process.env`, so each test whose plugin declares a `secret` sets, or removes with `undefined`, every variable its settings name, defaults included; `withPlugin`'s `as` takes an optional `EnvChanges` for this.

## 1. Shared contracts

- [x] 1.1 [medium] Declare the settings contract, with no behavior yet: in `lets/types/backlog-provider.d.ts`, add `SettingType`, `SettingDeclaration`, `Settings`, the optional `name` and `settings` on `Provider`, and `create`'s optional third parameter, with the comments the *backlog-provider-plugins* delta requires (a plugin with settings declares a `name`; refused names; `backlog.<name>`; no default means required; a `secret` holds a variable's name and a plugin never prints or logs its value, returns it in a result, or puts it in an error message in any form, encoded included; `parseKey` and `compareKeys` get no settings). In `lets/src/backlog/`, give `Provider` a `settings` field and a required third `create` parameter, declare `settings: {}` for `github`, let `createGithub` take and ignore it, make the plugin wrapper's `create` in `plugin.ts` take the settings and pass them to the plugin's `create`, pass `{}` from the `provider.create` call in `run` in `commands.ts` for now, give the typed fake provider in `tests/lets/backlog/fixtures/fake-provider.ts` `settings: {}`, and add `bad-backlog-settings` to `ErrorCode`. Add `tests/backlog/fixtures/two-parameter-plugin.ts`, a plugin written for the previous release whose `create` takes two parameters and whose code calls it with two arguments, so the type check shows it still type-checks (verify: pnpm check) (✓ pnpm check passed)

## 2. Settings behavior [depends-on: 1]

- [x] 2.1 [medium] Check a plugin's `name` and `settings` export fields: a setting without a `name`, a refused or malformed `name` beside `settings`, an unknown `type`, a malformed key or a default of the wrong type is `unknown-backlog-provider` naming the module and the field or key. A secret with no default is accepted. A `name` of `github` or `provider` beside `settings` is refused. A plugin with neither field, and a plugin with `name: "Jira Server"` or `name: github` and no `settings`, still serve `ready` (verify: node --test tests/backlog/settings.test.ts) (✓ node --test tests/backlog/settings.test.ts passed, 11 tests)
- [x] 2.2 [complex] Pass the settings in effect to `create`: make `mergeDocuments` in `lets/src/delegate/config.ts` record each path the repository set as its parts encoded with `JSON.stringify`, not as a dotted string, and add `fileAt(path: string[])` to what it returns, with `fileOf(key)` as `fileAt(key.split('.'))`, so every current test of the lets config still passes; a pure `resolveSettings` in a new `lets/src/backlog/settings.ts` reads `backlog.<name>` from the merged lets config, takes a set, non-null value over the declared default, and gives `create` a frozen object with every declared key and no undeclared one. The repository's value wins, a null keeps the user's, an unknown key and another provider's section are ignored. A null `backlog.<name>`, or a null key under it, counts as unset and is no unknown key, with or without an empty `backlog` mapping in the user's file, so `mergeDocuments` keeping a repository null when it copies a mapping whole changes nothing. A test at `run` wraps `PROVIDERS.github` with a `create` that records its third argument and shows it is `{}` (verify: node --test tests/backlog/settings.test.ts tests/lets/backlog/settings.test.ts && deli -- node --test "tests/delegate/*.test.ts" "tests/lets/delegate/*.test.ts") (✓ settings tests passed, 21; delegate tests passed, 304)
- [x] 2.3 [medium] Fail each command that builds the adapter with `{ error: bad-backlog-settings, message, faults: [{ key, message }] }` and exit 1, before `create`, for a value of the wrong type, a required setting nobody set, and a `backlog.<name>` that is neither null nor a mapping when the provider declares settings, which gives that one fault and none for its settings, with faults in declaration order and each naming the file that set the value. A fault quotes a string, number or boolean value, and says "a mapping" or "a list" for the others without quoting them, so `page_size: &loop [*loop]` gives a fault, not a crash. A number that is not finite is a wrong type for every type, and its fault names it as `.inf`, `-.inf` or `.nan`, never `null`, except for a `secret`, whose fault quotes nothing. A `backlog.github` that is not a mapping stops no command. `key`, `--help`, a usage error and a plugin's `unmarked` still answer as before (verify: node --test tests/backlog/settings.test.ts) (✓ node --test tests/backlog/settings.test.ts passed, 38 tests)
- [x] 2.4 [medium] Resolve a `secret` setting from the environment, and give `withPlugin`'s `as` in `tests/backlog/plugin.ts` an optional `EnvChanges` it applies after its own, so each secret test sets or removes every variable it names: its value in the config must be a variable name, and a value that is not one, `.nan` included, is a fault that names the key and the file and never quotes the value; lets passes the variable's value to `create`; a secret with no default that no file sets is required; an absent or empty variable, or a name such as `constructor` that `process.env` answers only through inheritance, is a `bad-backlog-settings` fault that names the variable; and no stdout, stderr or `message` ever holds the value (verify: node --test tests/backlog/settings.test.ts) (✓ node --test tests/backlog/settings.test.ts passed, 46 tests)
- [x] 2.5 [complex] Remove secrets from the message of each failure lets prints: `redact(message, secrets)` in `lets/src/backlog/settings.ts` replaces each secret value, as written and as `JSON.stringify` escapes it, and for a value with a line break each line that is not empty, in both forms, with `<VARIABLE>`. It finds every match of every form in the message as given, merges matches that overlap or touch, and replaces each merged span once with the `<VARIABLE>` of each secret matched in it, in the order the matches start. Once settings are resolved, from before the call to `create`, `run` applies it to the `message` of every error it prints and of every `{ result: failed }` result, with or without `write`, and to no other field; and it catches every error that is not a `BacklogError` and prints it as `{ error: backend-failed, message }`, redacted before it is cut to its first line, with exit 1. Black-box tests: a plugin's `create` that throws `backend-failed` with a made-up token; a plugin's `listCandidates` that throws `backend-failed` with a made-up token; two secrets `xyz123` and `123abc` in the message `denied xyz123abc`, which prints `denied <JIRA_TOKEN><JIRA_USER>`; a plugin's `assignSelf` that throws one during `claim`; a plugin's `complete` that throws a plain `Error` with one, which prints `{ result: failed, message }` with no `write` and exits 0; an adapter whose `listCandidates` getter throws the made-up two-line secret `private-header` and `private-body`, neither of which reaches stdout or stderr; a plugin's `create` that returns a token holding a `"`; and a secret of `1` beside the ready key `ACME-1`, which stays `ACME-1`. A test at `run` gives a provider whose `listCandidates` throws a plain `Error` holding the token: stdout holds `backend-failed` and `<JIRA_TOKEN>`, stderr is empty, and `run` returns 1 without throwing (verify: node --test tests/backlog/settings.test.ts tests/lets/backlog/settings.test.ts) (✓ settings tests passed, 56 and 5; whole backlog suite passed, 529)
- [x] 2.6 [medium] Add `lets backlog settings`: it prints `{ provider, settings: [{ key, type, value, from, set? }] }` and exits 0, with each declared setting in declaration order, `from` as `default` or the file's path, a bad value shown as written, except a mapping, a list or a number that is not finite, shown as `value` null with `from` the file, and a `secret` that is not a variable's name, shown as `value` null and `set` `false`, `set` only on a `secret`, and no `create` or backend command. With GitHub and no linked Project, `settings` and `settings --check` run no `gh` command. A provider lets cannot use still returns `unknown-backlog-provider` (verify: node --test tests/backlog/settings.test.ts) (✓ node --test tests/backlog/settings.test.ts passed, 66 tests)
- [x] 2.7 [easy] Add `--check` to `lets backlog settings`: with no fault it prints what `settings` prints and exits 0. Otherwise it prints `bad-backlog-settings` with every fault, the declared settings' faults first in declaration order, then each unknown key under `backlog.<name>`, GitHub's included, and exits 1. An unknown-key fault names the key and the file and never quotes the value. A `backlog.github` that is not a mapping is one unknown-key fault. With `"legacy.flag"` set in the user's file and `legacy: { flag: false }` in `.lets/config.yaml`, the fault for `legacy.flag` names the user's file and the fault for `legacy` names `.lets/config.yaml` (verify: node --test tests/backlog/settings.test.ts) (✓ node --test tests/backlog/settings.test.ts passed, 77 tests)
- [x] 2.8 [easy] Document the command in `lets backlog --help`: the `settings` and `settings --check` lines with their output shapes, `bad-backlog-settings` in the error list, and a sentence in the provider paragraph that a provider's settings live under `backlog.<name>` and a secret holds a variable's name. In `tests/backlog/help.test.ts`, update the test that matches the error list ("names unsupported among the error values") to include `bad-backlog-settings`, and add a test that matches the `settings` line with `{ provider, settings: [{ key, type, value, from, set? }] }` and the `--check` line with `{ error: bad-backlog-settings, message, faults: [{ key, message }] }` (verify: node --test tests/backlog/help.test.ts tests/contracts/fields.test.ts) (✓ help and fields tests passed, 43)

## 3. Docs and integration [depends-on: 2]

- [x] 3.1 [easy] Describe settings in the README: in the lets config section, `backlog.<name>`, leaf-by-leaf layering, a Jira example that sets one setting and names a secret's variable, and `lets backlog settings --check`; in *Write a backlog provider plugin*, the `name` and `settings` fields, the refused names, the four types, required settings, and that `create` receives the settings and must never print or log a secret. A test in `tests/backlog/settings.test.ts` reads `README.md` and checks that the lets config section holds a `backlog.<name>` example, `lets backlog settings --check` and the sentence that a secret setting holds an environment variable's name (verify: node --test tests/backlog/settings.test.ts tests/contracts/links.test.ts tests/contracts/fields.test.ts) (✓ settings, links and fields tests passed, 106)
- [x] 3.2 [medium] Run every check and confirm coverage: list each scenario in the three spec deltas under `specs/` beside the name of the test that checks it, in the Deviations Ledger below, and add a test for any scenario with none. The shipped declaration file still has no `import` (verify: deli -- pnpm test && deli -- nix flake check && mise run check) (✓ pnpm test: 1508 tests passed and the type check passed; nix flake check passed; mise run check: 26 passed, 0 failed)

## Deviations Ledger

<!-- Dated notes on small departures from the plan, written during apply. Stop and ask the user about a large one. -->

### 2026-12-08: small departures

- `checkDeclared` takes a third argument, the names of the backlog providers this release ships, so it can refuse them; design Decision 1 gives it two. `checkPluginExport` takes the same list.
- `loadPlugin` returns `{ provider, section }`, so `selectProvider` learns the plugin's `name` without a `name` field on lets's own `Provider` type.
- When `backlog.<name>` is neither null nor a mapping and the provider declares settings, the section's one fault stands in for every fault of its settings, an unset secret variable included, not only for a required setting's. The spec's scenario asks for exactly one fault; this keeps that true when a secret's default variable is also unset.
- An error that is not lets backlog's own, once settings are resolved, prints its message as `The backlog provider <value of backlog.provider> failed: <first line>`.
- `tests/backlog/declaration.test.ts` is new. No test read the declaration file's comments before, so the scenarios in which a reader reads the file had none.

### Coverage: each scenario and its test

Files: `settings` is `tests/backlog/settings.test.ts`, `run settings` is `tests/lets/backlog/settings.test.ts`, `declaration` is `tests/backlog/declaration.test.ts`, `plugin` is `tests/backlog/plugin.test.ts`, `help` is `tests/backlog/help.test.ts`, `shared` is `tests/backlog/shared.test.ts`.

*backlog-provider-plugins*

| Scenario | Test |
|---|---|
| A plugin that throws while it loads | plugin: "a plugin that throws while it loads is unknown-backlog-provider, …" |
| No default export | plugin: "a plugin that has no default export is unknown-backlog-provider, …" |
| An unsupported apiVersion | plugin: "a plugin's unsupported apiVersion names the value found and the one this release supports" |
| A missing or wrong field | plugin: "a plugin that has no create / has apiVersion "1" / has an empty description is unknown-backlog-provider, …" |
| No compareKeys | plugin: "a plugin that has no compareKeys is unknown-backlog-provider, …" |
| Settings without a name | settings: "Settings without a name: …" |
| A shipped provider's name | settings: "A shipped provider's name: github or provider beside settings …" |
| A bad setting declaration | settings: "A bad setting declaration: a type of number, or an integer default of "50", …" |
| A name without settings | settings: "A name without settings: "Jira Server" or github, …" |
| A plugin with neither field | settings: "A plugin with neither field serves ready" |
| A plugin finds several backlogs | plugin: "a plugin that finds several backlogs keeps the projects, …" |
| A several-backlogs error with no projects | plugin: "a several-backlogs error with no projects is backend-failed, …" |
| A read reports not-found | plugin: "a read that throws not-found keeps its code and message" |
| A read throws a plain error | plugin: "a read that throws a plain error is backend-failed, …" |
| A write throws a plain error | plugin: "a write that throws a plain error is a failed write" |
| A write throws an error with a code after the claim is posted | plugin: "a write that throws an error with a code after the claim is posted …" |
| complete cannot read whether the item is done | plugin: "complete that cannot read whether the item is done is that error" |
| complete cannot close the item | plugin: "complete that cannot close the item is a failed write" |
| complete's close times out | plugin: "complete whose close times out through lets's execFile …" |
| The tarball holds the file | `nix flake check`, the release folder check in `flake.nix`; declaration: "The file has no import and no reference line, …" |
| A plugin written against the file | plugin: "a plugin path in the repository's lets config is found from .lets/, …", with the fake plugin typed against the file |
| The file marks the comment methods optional | declaration: "The file marks the comment methods optional, …" |
| The file declares the discovery methods | declaration: "The file declares the discovery methods, with no ?" |
| The file declares compareKeys | declaration: "The file declares compareKeys, …" |
| The file says which association to give | declaration: "The file says which association to give" |
| The file declares settings | declaration: "The file declares settings: name?, settings?, …" |
| An existing plugin still type-checks | `tsc --noEmit` over `tests/backlog/fixtures/two-parameter-plugin.ts` |

*backlog-provider-settings*

| Scenario | Test |
|---|---|
| The repository overrides one setting | settings: "The repository overrides one setting: …"; the `from` of each in "Defaults and overrides: …" |
| The repository's value wins | settings: "The repository's value wins" |
| A null in the repository's lets config keeps the user's value | settings: "A null in the repository's lets config keeps the user's value" |
| No file sets a setting | settings: "No file sets a setting: create receives the default" |
| A null section in the repository's lets config | settings: "A null section in the repository's lets config: settings --check prints …"; "A null section, or a null key, counts as unset, …" |
| A null unknown key in the repository's lets config | settings: "A null unknown key in the repository's lets config: settings --check reports no fault, …" |
| Another provider's settings are ignored | settings: "Another provider's settings are ignored"; "Another provider's settings are ignored by settings --check, and GitHub still reads its Project" |
| A string for an integer | settings: "A string for an integer: …" |
| A string for a boolean | settings: "A string for a boolean: …" |
| A secret that is not a variable name | settings: "A secret that is not a variable name: …" |
| A list that holds itself | settings: "A list that holds itself: one fault …" |
| A number that is not finite | settings: "A number that is not finite: a fault naming integer and .nan, …" |
| A number that is not finite for a secret | settings: "A number that is not finite for a secret: settings --check …" |
| The provider's section is not a mapping | settings: "The provider's section is not a mapping: exactly one fault, …" |
| A required setting nobody set | settings: "A required setting nobody set: …" |
| A required setting that is set | settings: "A required setting that is set: ready calls create with its url" |
| The default variable is set | settings: "The default variable is set: …" |
| The config names another variable | settings: "The config names another variable: …" |
| The variable is unset | settings: "The variable is unset: claim fails with a fault naming JIRA_TOKEN, …" |
| A variable name the environment only inherits | settings: "A variable name the environment only inherits: settings --check names constructor …" |
| A plugin's error holds the secret | settings: "A plugin's error holds the secret: …" |
| create throws the secret | settings: "create throws the secret: …" |
| Two secrets that overlap | settings: "Two secrets that overlap: …"; run settings: "redact replaces every form of every secret, …" and "redact leaves no form of any secret in what it returns" |
| A failed write holds the secret | settings: "A failed write holds the secret: …" |
| A failed close holds the secret | settings: "A failed close holds the secret: …" |
| A secret with a line break | settings: "A secret with a line break: …" |
| An escaped secret | settings: "An escaped secret: …" |
| An error that is not lets backlog's own | run settings: "An error that is not lets backlog's own: …" |
| A short secret leaves a key alone | settings: "A short secret leaves a key alone: …" |
| A secret with no default | settings: "A secret with no default: a fault that says it is required" |
| create receives every declared setting | settings: "create receives every declared setting, as a frozen object" |
| A plugin without settings | settings: "A plugin without settings: create receives an empty object, …" |
| Several faults | settings: "Several faults: url, then page_size, …" |
| key still answers | settings: "key still answers" |
| The help still answers | settings: "The help still answers" |
| A usage error stays a usage error | settings: "A usage error stays a usage error" |
| An unknown key does not stop a command | settings: "An unknown key does not stop a command: …" |
| The check reports an unknown key | settings: "The check reports an unknown key: …" |
| Defaults and overrides | settings: "Defaults and overrides: …" |
| A bad value is shown, not refused | settings: "A bad value is shown, not refused: …" |
| A list is shown as null | settings: "A list is shown as null: …" |
| A number that is not finite is shown as null | settings: "A number that is not finite is shown as null, …" |
| A pasted token is not shown | settings: "A pasted token is not shown: …" |
| GitHub | settings: "GitHub: settings prints {"provider":"github","settings":[]} …" |
| A provider lets cannot use | settings: "A provider lets cannot use: …" |
| Every fault at once | settings: "Every fault at once: …" |
| An unknown key that holds a dot | settings: "An unknown key that holds a dot: …" |
| No fault | settings: "No fault: settings --check prints the same object settings prints" |
| A key under backlog.github | settings: "A key under backlog.github, or a backlog.github that is not a mapping, stops no GitHub command"; run settings: "The GitHub provider declares no settings: …" |
| The check reports it | settings: "The GitHub check reports a key under backlog.github as its one fault" |
| A section that is not a mapping | settings: "A key under backlog.github, or a backlog.github that is not a mapping, …"; "The GitHub check reports a backlog.github that is not a mapping …" |
| A maintainer looks up a plugin's settings | settings: "A maintainer looks up a plugin's settings: …"; help: "lets backlog --help lists settings and settings --check and their output" |

*lets-backlog*

| Scenario | Test |
|---|---|
| A user-owned Project that links back | shared: "the Project lookup runs first, as the skills ran it" |
| No Project | shared: "no Project is no-backlog, names lets-setup-backlog, and exits 1" |
| Two Projects | shared: "two Projects are several-backlogs, with each title and URL, and nothing else runs" |
| settings reads no Project | settings: "GitHub: settings prints … and runs no gh command, with no linked Project"; "A null section in the repository's lets config: settings --check …" |
