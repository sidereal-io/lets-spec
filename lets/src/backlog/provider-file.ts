// A backlog provider file: a YAML file that names, for each adapter
// primitive, the command lets runs and how lets reads its output. lets runs
// each command itself, with no shell and no agent in between. The lets
// config selects one with backlog.provider: config and backlog.file.
//
//   version: 1
//   description: <what the help says the backlog is>
//   key: { pattern: <regular expression>, label: <text with {key}> }
//   primitives:
//     <name>: { command: [program, arg...], output: <mapping>, found: <path> }
//
// docs/backlog-provider-file.md describes the format for someone writing one.
import type { Adapter } from './adapter.ts';
import type { Mapping } from './output-paths.ts';

// The format version this lets reads.
export const FORMAT_VERSION = 1;

// The values lets puts in a command's arguments, by placeholder.
//   dir: the folder that holds the backlog provider file.
//   key: the item's key. words: the search words, joined by single spaces.
//   blocked, started: true or false. token: the claim's token.
//   id: the claim's ID. status: Todo or In Progress.
export const PLACEHOLDERS = ['dir', 'key', 'words', 'blocked', 'started', 'token', 'id', 'status'] as const;
export type Placeholder = (typeof PLACEHOLDERS)[number];

// One primitive: the Adapter method it serves, whether it reads or writes,
// the placeholders its command may hold, and whether its entry holds an
// output mapping and a found path.
export type PrimitiveSpec = {
  method: keyof Adapter;
  kind: 'read' | 'write';
  placeholders: readonly Placeholder[];
  output: boolean;
  found: boolean;
};

// The 12 primitives, by their names in a backlog provider file: the Adapter
// methods in kebab case.
export const PRIMITIVES = {
  'list-candidates': { method: 'listCandidates', kind: 'read', placeholders: ['dir', 'blocked', 'started'], output: true, found: false },
  'read-item': { method: 'readItem', kind: 'read', placeholders: ['dir', 'key'], output: true, found: true },
  'search-titles': { method: 'searchTitles', kind: 'read', placeholders: ['dir', 'words'], output: true, found: false },
  assignees: { method: 'assignees', kind: 'read', placeholders: ['dir', 'key'], output: true, found: true },
  'signed-in-login': { method: 'signedInLogin', kind: 'read', placeholders: ['dir'], output: true, found: false },
  claims: { method: 'claims', kind: 'read', placeholders: ['dir', 'key'], output: true, found: true },
  'post-claim': { method: 'postClaim', kind: 'write', placeholders: ['dir', 'key', 'token'], output: false, found: false },
  'delete-claim': { method: 'deleteClaim', kind: 'write', placeholders: ['dir', 'key', 'id'], output: false, found: false },
  'assign-self': { method: 'assignSelf', kind: 'write', placeholders: ['dir', 'key'], output: false, found: false },
  'unassign-self': { method: 'unassignSelf', kind: 'write', placeholders: ['dir', 'key'], output: false, found: false },
  'set-status': { method: 'setStatus', kind: 'write', placeholders: ['dir', 'key', 'status'], output: false, found: false },
  complete: { method: 'complete', kind: 'write', placeholders: ['dir', 'key'], output: true, found: false },
} as const satisfies Record<string, PrimitiveSpec>;

export type PrimitiveName = keyof typeof PRIMITIVES;

// One argument of a command: literal text and placeholders, in order.
export type Argument = (string | { placeholder: Placeholder })[];

// One primitive's entry, as loadProviderFile checked it. output is the
// mapping as the file holds it; found is a path.
export type PrimitiveEntry = { command: Argument[]; output?: Mapping; found?: string };

// A backlog provider file, checked whole. path is absolute, and dir is the
// folder that holds it.
export type ProviderFile = {
  path: string;
  dir: string;
  description: string;
  key: { pattern: string; label: string };
  primitives: Record<PrimitiveName, PrimitiveEntry>;
};
