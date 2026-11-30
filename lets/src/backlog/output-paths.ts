// How lets reads a backlog provider file's command output. A path is names
// joined by dots: a segment of only digits picks a list entry, and '.'
// alone is the value itself. An output mapping names, by paths, where lets
// finds each field of a primitive's result in the JSON the command prints.
// The result of each primitive has a shape fixed here, so lets never
// guesses which form a mapping uses:
//
//   a string, number or boolean   a path
//   a list of strings             a path, or { list, each } with each a path
//   a list of objects             { list, each } with each a mapping
//   an object                     a mapping, field by field
//   an object that may be null    { at, as }
import type { Candidate, Claim, Item, Ref } from './adapter.ts';

// One field of a result, by the value it must hold.
//   string, boolean: that JSON type. integer: a safe integer.
//   strings: a list of strings. one-of: a string among values.
//   list: a list of objects of the shape each.
//   object: an object of the shape fields.
// nullable: the field may be null, and is null when nothing is at its path.
export type Field =
  | { type: 'string'; nullable?: boolean }
  | { type: 'boolean' }
  | { type: 'integer' }
  | { type: 'strings'; nullable?: boolean }
  | { type: 'one-of'; values: readonly string[] }
  | { type: 'list'; each: ObjectShape }
  | { type: 'object'; fields: ObjectShape; nullable?: boolean };

// An object's fields, by name.
export type ObjectShape = Readonly<Record<string, Field>>;

const string: Field = { type: 'string' };
const maybeString: Field = { type: 'string', nullable: true };

const RELATED = { key: string, label: string, title: string, url: string } as const;

// One candidate: Candidate in adapter.ts.
export const CANDIDATE: ObjectShape = {
  key: string,
  label: string,
  title: string,
  url: string,
  kind: maybeString,
  priority: maybeString,
  size: maybeString,
  status: maybeString,
  free: { type: 'boolean' },
  mine: { type: 'boolean' },
  blockers: { type: 'strings', nullable: true },
  created: string,
};

// One item: Item in adapter.ts.
export const ITEM: ObjectShape = {
  key: string,
  label: string,
  title: string,
  body: string,
  url: string,
  state: string,
  kind: maybeString,
  priority: maybeString,
  size: maybeString,
  status: maybeString,
  assignees: { type: 'strings' },
  blockedBy: { type: 'list', each: { ...RELATED, state: string } },
  parent: { type: 'object', nullable: true, fields: { ...RELATED, body: string } },
  subIssues: { type: 'list', each: { ...RELATED, state: string } },
};

// One search result: Ref in adapter.ts.
export const REF: ObjectShape = { key: string, label: string, title: string };

// One claim: Claim in adapter.ts. Its id is a safe integer.
export const CLAIM: ObjectShape = { id: { type: 'integer' }, login: string, token: string };

// The results complete may report, and what lets does with each: completed
// and already-done return, not-found and backend-failed are errors.
export const COMPLETE_RESULTS = ['completed', 'already-done', 'not-found', 'backend-failed'] as const;
export type CompleteResult = (typeof COMPLETE_RESULTS)[number];
export type CompleteOutcome = { result: CompleteResult; message: string | null };
export const COMPLETE: ObjectShape = {
  result: { type: 'one-of', values: COMPLETE_RESULTS },
  message: maybeString,
};

// The shape of each primitive's result, by the primitive's name in a
// backlog provider file, and the TypeScript type readOutput gives for it.
export const RESULT_SHAPES = {
  'list-candidates': { type: 'list', each: CANDIDATE },
  'read-item': { type: 'object', fields: ITEM },
  'search-titles': { type: 'list', each: REF },
  assignees: { type: 'strings' },
  'signed-in-login': { type: 'string' },
  claims: { type: 'list', each: CLAIM },
  complete: { type: 'object', fields: COMPLETE },
} as const satisfies Record<string, Field>;

export type ResultTypes = {
  'list-candidates': Candidate[];
  'read-item': Item;
  'search-titles': Ref[];
  assignees: string[];
  'signed-in-login': string;
  claims: Claim[];
  complete: CompleteOutcome;
};

export type OutputPrimitive = keyof typeof RESULT_SHAPES;

// An output mapping as the file holds it, checked against its shape:
// a path, a mapping of field names, { list, each } or { at, as }.
export type Mapping = string | { [field: string]: Mapping };
