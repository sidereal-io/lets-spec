---
id: adr-035
date: 2026-12-02
status: accepted
title: 'ADR-035: A backlog provider plugin is a module lets imports'
description: Architecture decision record (ADR) for how lets runs a backlog provider it does not ship, as a JavaScript module it imports and calls in its own process, against a versioned typed interface
---

# ADR-035: A backlog provider plugin is a module lets imports

> Builds on [ADR-021](ADR-021-where-an-outside-command-runs.md), which left open how lets loads an adapter from outside lets.

## Context

`lets backlog` reads, ranks, claims and shapes work through a backlog provider: a small interface with a `description`, a `parseKey` and a `create` that returns an adapter. The adapter holds only what differs between backends. The rules on what is ready, how work ranks and how a claim checks for another owner live in lets, outside every adapter. Lets ships one backlog provider, GitHub. A team whose backlog is elsewhere, such as Jira Data Center, needs a provider that lets does not ship, and should not have to wait for a lets release to get one. Whatever form an outside provider takes, lets must still be the one that runs its commands, with no agent between them.

Lets ships as a single JavaScript bundle that Node runs, with no `node_modules` beside it. The adapter contract has rules that are easy to get wrong: claim IDs that sort, keys in a fixed form, and a `blockers` field whose meaning depends on the other fields.

## Decision

A backlog provider that lets does not ship is a JavaScript module, a backlog provider plugin. The lets config names it by a file path or an npm package. Lets loads it with Node's dynamic `import()` and calls it in its own process, as it calls a shipped provider. The module's default export is the same `Provider` interface the shipped providers implement, plus a whole-number `apiVersion`, which lets checks before it uses the module. The release ships a TypeScript declaration file of that interface, so an author can type-check a plugin outside this repository. Lets still checks the plugin and what it returns at run time.

## Consequences

- Easier: a team adds a backlog without a lets release, by writing one module and naming it in the lets config.
- Easier: a plugin implements the interface the shipped providers implement. The shared rules in lets apply to it unchanged, and the type check catches most contract mistakes before it runs.
- Easier: a plugin can run its backend's commands through lets, which bounds each one with a deadline and stops it with every process it started.
- Harder: the interface is now public. A change that breaks a plugin needs a new `apiVersion`, and lets must say which versions it supports.
- Harder: lets runs plugin code with the rights of whoever runs `lets backlog`, including a plugin that a repository's committed lets config names. Lets cannot sandbox it. The documentation must say so.
- Harder: a plugin that calls a web API itself, rather than through lets, owns its own timeouts. Lets cannot stop a call it does not make.
- Harder: lets loads the plugin for every `lets backlog` command, help included, so it can name the provider in the help. A plugin's load and its `parseKey` must do no backend work and write nothing to stdout, and lets can only document that.
- Harder: Node finds a package from the lets config's folder only through a resolve hook, because `import.meta.resolve` ignores its parent argument without a flag. A change to Node's hooks would break package plugins, so a release check must find one.
- Harder: lets must check what a plugin returns at run time, because a plugin written in JavaScript skips the type check, and lets's rules depend on the contract.

## Alternatives Considered

### Alternative 1: A file of command templates
- **Pros**: no code to write. An author describes each adapter method as a command to run and a way to read its output.
- **Cons**: the author must get every rule of the contract right by hand, with no type check: claim IDs that are unique safe integers, keys with no white space at either end, and the meaning of `blockers`. The template language grows toward a programming language for each backend's quirks.
- **Why not**: a plan review of this design found how much of the contract fell on the file author. A typed module gets most of it from the type check.

### Alternative 2: A separate program that speaks a JSON protocol
- **Pros**: authors can write a provider in any language and release it on their own schedule.
- **Cons**: it needs a versioned wire protocol, process supervision, packaging and a conformance kit, all kept in step across releases.
- **Why not**: the project has dropped this design twice, for delegation resolvers and for backlogs, over these costs. Lets already runs on Node, so a module costs an author no extra runtime.

### Alternative 3: An agent runs a provider definition
- **Pros**: a provider is a document on how to use the backend's tool, which anyone can write.
- **Cons**: with an agent between lets and the command, lets knows only what it was told, not what happened. Routine writes such as a claim would need proof that no host offers today.
- **Why not**: lets must run every backend command itself, so that a failed or timed-out write is reported as it happened.

### Alternative 4: Ship every provider in lets
- **Pros**: one release to test, and no public interface to keep stable.
- **Cons**: a team on any backend that lets does not ship waits for a release, and the project must keep adapters for backends it cannot test against.
- **Why not**: the teams that need a new backend can build and test it themselves against their own backlog.
