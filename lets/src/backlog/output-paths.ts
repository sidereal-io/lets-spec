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

// A fault in an output mapping: the dotted key at fault, under the key the
// check began at, and what is wrong.
export class MappingFault extends Error {
  readonly key: string;
  constructor(key: string, message: string) {
    super(message);
    this.key = key;
  }
}

// Whether text is a path: '.', or names joined by single dots.
export function isPath(text: unknown): text is string {
  return typeof text === 'string' && (text === '.' || (text !== '' && text.split('.').every((segment) => segment !== '')));
}

const PATH_RULE = "a path, such as fields.priority.name, or '.' for the value itself";

function isMapping(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

// A value, for a message. A YAML alias can make a value hold itself, which
// JSON cannot show.
export function show(value: unknown): string {
  try {
    return JSON.stringify(value) ?? String(value);
  } catch {
    return 'a value that holds itself through a YAML alias';
  }
}

// The keys a mapping must hold, and no other, each checked by its own rule.
function exactly(value: Record<string, unknown>, key: string, rules: Record<string, (held: unknown, at: string) => void>, form: string) {
  for (const name of Object.keys(value)) {
    if (!Object.hasOwn(rules, name)) throw new MappingFault(`${key}.${name}`, `is not part of ${form}`);
  }
  for (const [name, rule] of Object.entries(rules)) {
    if (!Object.hasOwn(value, name) || value[name] === null) throw new MappingFault(`${key}.${name}`, `is missing: ${form} holds ${Object.keys(rules).join(', ')}`);
    rule(value[name], `${key}.${name}`);
  }
}

function checkPath(value: unknown, key: string) {
  if (!isPath(value)) throw new MappingFault(key, `must be ${PATH_RULE}, got ${show(value)}`);
}

function checkFields(fields: ObjectShape, value: unknown, key: string) {
  if (!isMapping(value)) throw new MappingFault(key, `must be a mapping of the fields ${Object.keys(fields).join(', ')}, got ${show(value)}`);
  const rules = Object.fromEntries(Object.entries(fields).map(([name, field]) => [name, (held: unknown, at: string) => checkMapping(field, held, at)]));
  exactly(value, key, rules, 'this mapping');
}

// Checks that mapping gives field in the form its shape needs. Throws
// MappingFault naming the dotted key at fault, under key: a field missing,
// a field that is not in the shape, a form the shape does not take, or a
// path that is not one.
export function checkMapping(field: Field, mapping: unknown, key: string): void {
  switch (field.type) {
    case 'string':
    case 'boolean':
    case 'integer':
    case 'one-of':
      return checkPath(mapping, key);
    case 'strings':
      if (typeof mapping === 'string') return checkPath(mapping, key);
      if (!isMapping(mapping)) throw new MappingFault(key, `must be a path to a list of strings, or { list, each } with each a path, got ${show(mapping)}`);
      return exactly(mapping, key, { list: checkPath, each: checkPath }, 'a list of strings');
    case 'list':
      if (!isMapping(mapping)) throw new MappingFault(key, `must be { list, each }, with list a path and each a mapping of the fields ${Object.keys(field.each).join(', ')}, got ${show(mapping)}`);
      return exactly(mapping, key, { list: checkPath, each: (held, at) => checkFields(field.each, held, at) }, 'a list of objects');
    case 'object':
      if (!field.nullable) return checkFields(field.fields, mapping, key);
      if (!isMapping(mapping)) throw new MappingFault(key, `must be { at, as }, with at a path and as a mapping of the fields ${Object.keys(field.fields).join(', ')}, got ${show(mapping)}`);
      return exactly(mapping, key, { at: checkPath, as: (held, at) => checkFields(field.fields, held, at) }, 'an object that may be null');
  }
}

// What is at a path: a value, or nothing.
export type AtPath = { found: true; value: unknown } | { found: false };

// The value at path in value. A digit segment picks a list entry; any
// other segment, an object's key. A path that leads through a missing key,
// a null or a value that is neither gives nothing.
export function readPath(value: unknown, path: string): AtPath {
  if (path === '.') return { found: true, value };
  let node = value;
  for (const segment of path.split('.')) {
    if (Array.isArray(node)) {
      if (!/^[0-9]+$/.test(segment) || Number(segment) >= node.length) return { found: false };
      node = node[Number(segment)];
    } else if (isMapping(node) && Object.hasOwn(node, segment)) {
      node = node[segment];
    } else {
      return { found: false };
    }
  }
  return node === undefined ? { found: false } : { found: true, value: node };
}

// A field lets cannot read from a command's output. field names it in the
// result, such as title, [2].title or blockedBy[0].key, or is '' for the
// whole result; path is where the mapping sent lets.
export class OutputFault extends Error {
  readonly field: string;
  readonly path: string;
  constructor(field: string, path: string, problem: string) {
    super(`${field === '' ? 'the result' : `the field ${field}`}, at the path ${path}, ${problem}`);
    this.field = field;
    this.path = path;
  }
}

const join = (name: string, field: string) => (name === '' ? field : `${name}.${field}`);

const TYPE_RULES = {
  string: { holds: (value: unknown) => typeof value === 'string', must: 'a string' },
  boolean: { holds: (value: unknown) => typeof value === 'boolean', must: 'true or false' },
  integer: { holds: (value: unknown) => Number.isSafeInteger(value), must: 'a safe integer, one that JSON carries exactly' },
} as const;

// The list at path, or null when the field may be null and nothing or null
// is there. Throws OutputFault for anything else.
function listAt(from: unknown, path: string, name: string, nullable: boolean): unknown[] | null {
  const at = readPath(from, path);
  if (!at.found || at.value === null) {
    if (nullable) return null;
    throw new OutputFault(name, path, at.found ? 'is null, and must be a list; print [] for an empty list' : 'is missing, and must be a list; print [] for an empty list');
  }
  if (!Array.isArray(at.value)) throw new OutputFault(name, path, `must be a list, got ${show(at.value)}`);
  return at.value;
}

function readField(field: Field, mapping: Mapping, from: unknown, name: string): unknown {
  switch (field.type) {
    case 'string':
    case 'boolean':
    case 'integer':
    case 'one-of': {
      const path = mapping as string;
      const at = readPath(from, path);
      const nullable = field.type === 'string' && field.nullable === true;
      if (!at.found) {
        if (nullable) return null;
        throw new OutputFault(name, path, 'is missing');
      }
      if (at.value === null && nullable) return null;
      if (field.type === 'one-of') {
        if (typeof at.value === 'string' && field.values.includes(at.value)) return at.value;
        throw new OutputFault(name, path, `must be one of ${field.values.join(', ')}, got ${show(at.value)}`);
      }
      const rule = TYPE_RULES[field.type];
      if (!rule.holds(at.value)) throw new OutputFault(name, path, `must be ${rule.must}${nullable ? ' or null' : ''}, got ${show(at.value)}`);
      return at.value;
    }
    case 'strings': {
      const { list, each } = typeof mapping === 'string' ? { list: mapping, each: '.' } : (mapping as { list: string; each: string });
      const entries = listAt(from, list, name, field.nullable === true);
      if (entries === null) return null;
      return entries.map((entry, i) => readField({ type: 'string' }, each, entry, `${name}[${i}]`));
    }
    case 'list': {
      const { list, each } = mapping as { list: string; each: Record<string, Mapping> };
      return listAt(from, list, name, false)!.map((entry, i) => readFields(field.each, each, entry, `${name}[${i}]`));
    }
    case 'object': {
      if (!field.nullable) return readFields(field.fields, mapping as Record<string, Mapping>, from, name);
      const { at: path, as } = mapping as { at: string; as: Record<string, Mapping> };
      const at = readPath(from, path);
      if (!at.found || at.value === null) return null;
      return readFields(field.fields, as, at.value, name);
    }
  }
}

function readFields(fields: ObjectShape, mapping: Record<string, Mapping>, from: unknown, name: string): Record<string, unknown> {
  return Object.fromEntries(Object.entries(fields).map(([field, shape]) => [field, readField(shape, mapping[field], from, join(name, field))]));
}

// The result a primitive's output mapping reads from json, the JSON its
// command printed, with mapping as checkMapping passed it. A path with
// nothing at it gives null for a field that may be null. Throws
// OutputFault, naming the field and the path, for a field that is missing
// or has the wrong type, a list included.
export function readOutput<P extends OutputPrimitive>(primitive: P, mapping: Mapping, json: unknown): ResultTypes[P] {
  return readField(RESULT_SHAPES[primitive], mapping, json, '') as ResultTypes[P];
}
