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

A setting of type `secret` holds only the name of an environment variable, such as `token_env: JIRA_TOKEN`. The provider may declare a default name; a secret with no default is required, as any setting with no default is. lets reads the variable from its own environment and passes the variable's value to `create`, and to nothing else. lets never prints the value. Before a command that passed secrets prints anything, errors included, lets replaces each secret value with the variable's name in angle brackets, such as `<JIRA_TOKEN>`, so a plugin's error message that quotes the token does not leak it through lets. `lets backlog settings` shows the variable's name and whether it is set. A value in the config that is not a variable's name, such as a pasted token, is a fault that names the key and the file and never quotes the value; `settings` shows it as null. A variable that is absent or empty is a fault too: every command that builds the adapter stops with `bad-backlog-settings` before any backend call, and `lets backlog settings --check` reports it.

## Consequences

- Easier: a committed `.lets/config.yaml` can name the variable for the whole team, and each person sets their own token in their shell, their secret manager or their CI.
- Easier: the settings output and every error are safe to paste into an issue or an agent's transcript, a plugin's error messages included.
- Harder: a pasted token that looks like a variable's name, such as `ghp_abc123`, cannot be told apart from one, so `lets backlog settings` shows it. The variable it names is then unset, so the check fails and points at the key.
- Easier: an unset token is reported before the backend is called, with the variable's name, not as a backend's authentication error.
- Harder: a person must export the variable in every environment that runs `lets`, agent sessions included. A missing variable stops every backlog command for that provider.
- Harder: lets cannot stop a plugin from printing or logging the value it receives on its own stdout, stderr or log files; it can only remove the value from what lets prints. The declaration file and the README must say a plugin never does.
- Harder: a very short secret would be replaced wherever its text appears in the output. Real tokens are long enough that this does not happen.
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
