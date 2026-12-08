---
id: adr-041
date: 2026-12-08
status: accepted
title: 'ADR-041: A secret setting names an environment variable, which lets reads and never shows'
description: Architecture decision record (ADR) for how a backlog provider gets a secret, such as an API token, without the secret ever sitting in a lets config file or in lets output
---

# ADR-041: A secret setting names an environment variable, which lets reads and never shows

> Builds on [ADR-040](ADR-040-a-backlog-provider-declares-its-settings.md): a backlog provider declares typed settings, which the lets config sets under `backlog.<name>`.

## Context

A backlog outside GitHub usually needs a credential, such as a Jira personal access token. The lets config has two files. One of them, `.lets/config.yaml`, is committed to the repository, and a person may copy the other into a dotfiles repository. Both are read by every `lets backlog` command, and `lets backlog settings` prints the values in effect for a maintainer, or an agent, to read. A secret written in either file, or printed in that output, leaks to everyone who can read the repository or the agent's transcript. Once plugins and configs depend on how a secret arrives, changing it breaks them.

## Decision

A setting of type `secret` holds only the name of an environment variable, such as `token_env: JIRA_TOKEN`. The provider may declare a default name; a secret with no default is required, as any setting with no default is. lets reads the variable from its own environment and passes the variable's value to `create`, and to nothing else. lets never writes the value into text of its own. In the message of each failure a command prints from its call to `create` on, an error's or a failed result's, an error that `create` throws included, lets replaces each secret value, as written and as JSON escapes it, with the variable's name in angle brackets, such as `<JIRA_TOKEN>`. For a value that holds a line break, such as a PEM key, it also replaces each line on its own, because lets keeps only the first line of some errors. It finds every match in the message as given and replaces matches that overlap or touch as one, so two secrets that overlap leave no part of either. So a plugin's error message that quotes the token does not leak it through lets. lets changes no other field, so a key, a cursor or a result that a caller reads stays as the plugin gave it. From that call on, an error that is not one of lets backlog's own prints as `backend-failed`, with the secret removed from its message, so Node never prints its stack. `lets backlog settings` shows the variable's name and whether it is set. A value in the config that is not a variable's name, such as a pasted token, is a fault that names the key and the file and never quotes the value; `settings` shows it as null. A variable that is absent or empty is a fault too: every command that builds the adapter stops with `bad-backlog-settings` before any backend call, and `lets backlog settings --check` reports it.

## Consequences

- Easier: a committed `.lets/config.yaml` can name the variable for the whole team, and each person sets their own token in their shell, their secret manager or their CI.
- Easier: the settings output, and the message of every failure, are safe to paste into an issue or an agent's transcript, a plugin's error messages included, within four limits. A pasted token that looks like a variable's name, such as `ghp_abc123`, cannot be told apart from one, so `lets backlog settings` shows it; the variable it names is then unset, so the check fails and points at the key. lets removes a secret only from a failure's message, not from a field a plugin returns, as a later point says. And it finds a secret only as written, as JSON escapes it, and line by line: a plugin that puts it in a message in another form, such as percent-encoded in a URL (`abc+def` as `abc%2Bdef`), leaks it. The declaration file and the README tell a plugin to keep a secret out of its errors in every form. Last, Node's own diagnostics are not lets's output: with `NODE_DEBUG=child_process` set, Node prints on stderr the environment of each process lets starts, such as `git`, the variable included, so the output of a run with `NODE_DEBUG` set is not safe to paste.
- Easier: an unset token is reported before the backend is called, with the variable's name, not as a backend's authentication error.
- Harder: a person must export the variable in every environment that runs `lets`, agent sessions included. A missing variable stops every backlog command for that provider that builds the adapter, such as `ready` or `claim`, and `lets backlog settings --check` reports it. `key`, `--help` and `lets backlog settings` without `--check` still answer.
- Harder: lets cannot stop a plugin from printing or logging the value it receives on its own stdout, stderr or log files, or from returning it in a field lets prints as given, such as an item's title or a `several-backlogs` project. lets removes it only from the message of a failure. The declaration file and the README must say a plugin never puts it anywhere else.
- Harder: a very short secret would be replaced wherever its text appears in a failure's message, which garbles the message but no field a caller reads. Real tokens are long enough that this does not happen.
- Harder: a backend that can run without the secret cannot use a `secret` setting for an optional token. It declares a `string` setting and reads the environment itself.

## Alternatives Considered

### Alternative 1: The secret in the lets config
- **Pros**: one place for every setting, with nothing to export.
- **Cons**: the repository's file is committed, and the user's file is often shared. `lets backlog settings` would have to mask the value, and any mistake in the masking leaks it.
- **Why not**: a file that a team commits, and that agents read, must never hold a secret.

### Alternative 2: lets passes the variable's name, and the plugin reads the environment
- **Pros**: lets never touches the secret.
- **Cons**: lets cannot tell whether the variable is set, so the check cannot report it, and each plugin writes its own message for a missing token.
- **Why not**: the check exists to say whether the commands will work, and an unset token is the most likely reason they would not.

### Alternative 3: A secret store, such as the system keychain
- **Pros**: the secret stays encrypted at rest.
- **Cons**: each platform has its own store, a CI runner or an agent sandbox often has none, and lets would need a native dependency, which its single-file bundle cannot carry.
- **Why not**: an environment variable works everywhere `lets` runs, and a person who keeps the token in a store can export it from there.
