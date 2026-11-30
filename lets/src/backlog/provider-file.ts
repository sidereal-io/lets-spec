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
import { dirname } from 'node:path';
import { parse } from 'yaml';
import type { Io } from '../io.ts';
import type { Adapter, Claim } from './adapter.ts';
import { BacklogError, WriteFailed } from './adapter.ts';
import { TIMED_OUT_WRITE } from './github.ts';
import type { CompleteOutcome, Mapping, OutputPrimitive, ResultTypes } from './output-paths.ts';
import { checkMapping, isPath, MappingFault, OutputFault, readOutput, readPath, RESULT_SHAPES } from './output-paths.ts';
import type { Provider } from './providers.ts';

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

// The file's fault: unknown-backlog-provider, naming the file and the
// dotted key at fault.
function fault(path: string, key: string, problem: string): BacklogError {
  return new BacklogError('unknown-backlog-provider', `${path}: ${key} ${problem}.`);
}

function isMapping(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function show(value: unknown): string {
  return JSON.stringify(value) ?? String(value);
}

// One argument of a command, split into text and placeholders. {{ and }}
// are literal braces. Throws, saying what is wrong, at a brace that opens
// no placeholder, a placeholder that is not closed, or one that is not
// among takes.
export function parseArgument(text: string, takes: readonly Placeholder[]): Argument {
  const parts: Argument = [];
  let literal = '';
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if ((char === '{' || char === '}') && text[i + 1] === char) {
      literal += char;
      i++;
    } else if (char === '{') {
      const end = text.indexOf('}', i);
      if (end === -1) throw new Error(`holds a { that is not closed in ${show(text)}; write {{ for a literal {`);
      const name = text.slice(i + 1, end);
      if (!(PLACEHOLDERS as readonly string[]).includes(name)) throw new Error(`holds {${name}} in ${show(text)}, which is not a placeholder; the placeholders are ${PLACEHOLDERS.map((p) => `{${p}}`).join(', ')}, and {{ and }} are literal braces`);
      if (!takes.includes(name as Placeholder)) throw new Error(`holds {${name}} in ${show(text)}, which this primitive does not take; it takes ${takes.map((p) => `{${p}}`).join(', ')}`);
      if (literal !== '') parts.push(literal);
      literal = '';
      parts.push({ placeholder: name as Placeholder });
      i = end;
    } else if (char === '}') {
      throw new Error(`holds a } that closes nothing in ${show(text)}; write }} for a literal }`);
    } else {
      literal += char;
    }
  }
  if (literal !== '' || parts.length === 0) parts.push(literal);
  return parts;
}

// The regular expression a key matches as a whole.
function keyExpression(pattern: string): RegExp {
  return new RegExp(`^(?:${pattern})$`, 'u');
}

// Reads the backlog provider file at path, an absolute path, and checks it
// whole. Runs none of its commands. Throws unknown-backlog-provider, with a
// message that names the file and the dotted key at fault, when the file is
// missing, cannot be read, is not YAML, or breaks any rule of the format.
export function loadProviderFile(io: Pick<Io, 'readFile'>, path: string): ProviderFile {
  const fail = (key: string, problem: string) => fault(path, key, problem);
  let text: string | null;
  try {
    text = io.readFile(path);
  } catch (error) {
    throw new BacklogError('unknown-backlog-provider', `${path}: the backlog provider file cannot be read: ${(error as Error).message}.`);
  }
  if (text === null) throw new BacklogError('unknown-backlog-provider', `${path}: there is no backlog provider file at this path.`);
  let value: unknown;
  try {
    value = parse(text);
  } catch (error) {
    throw new BacklogError('unknown-backlog-provider', `${path}: the backlog provider file is not YAML: ${(error as Error).message.split('\n')[0].replace(/:$/, '')}.`);
  }
  if (!isMapping(value)) throw new BacklogError('unknown-backlog-provider', `${path}: a backlog provider file must be a mapping with version, description, key and primitives, got ${show(value)}.`);
  for (const name of Object.keys(value)) {
    if (!['version', 'description', 'key', 'primitives'].includes(name)) throw fail(name, 'is not a key of a backlog provider file, which holds version, description, key and primitives');
  }
  if (value.version !== FORMAT_VERSION) throw fail('version', `must be ${FORMAT_VERSION}, got ${show(value.version)}`);
  const { description, key, primitives } = value;
  if (typeof description !== 'string' || description.trim() === '') throw fail('description', `must be text that says what the backlog is, got ${show(description)}`);

  if (!isMapping(key)) throw fail('key', `must be a mapping with pattern and label, got ${show(key)}`);
  for (const name of Object.keys(key)) {
    if (name !== 'pattern' && name !== 'label') throw fail(`key.${name}`, 'is not part of key, which holds pattern and label');
  }
  if (typeof key.pattern !== 'string' || key.pattern === '') throw fail('key.pattern', `must be a regular expression, got ${show(key.pattern)}`);
  try {
    keyExpression(key.pattern);
  } catch (error) {
    throw fail('key.pattern', `is not a regular expression: ${(error as Error).message}`);
  }
  if (typeof key.label !== 'string' || !key.label.includes('{key}')) throw fail('key.label', `must be text that holds {key}, got ${show(key.label)}`);

  if (!isMapping(primitives)) throw fail('primitives', `must be a mapping with an entry for each of the 12 primitives, got ${show(primitives)}`);
  const names = Object.keys(PRIMITIVES) as PrimitiveName[];
  for (const name of Object.keys(primitives)) {
    if (!(names as string[]).includes(name)) throw fail(`primitives.${name}`, `is not a primitive; the primitives are ${names.join(', ')}`);
  }
  const entries = {} as Record<PrimitiveName, PrimitiveEntry>;
  for (const name of names) {
    const at = `primitives.${name}`;
    if (!Object.hasOwn(primitives, name)) throw fail(at, 'is missing: a backlog provider file defines every primitive');
    entries[name] = checkEntry(primitives[name], name, at, fail);
  }
  return { path, dir: dirname(path), description, key: { pattern: key.pattern, label: key.label }, primitives: entries };
}

function checkEntry(entry: unknown, name: PrimitiveName, at: string, fail: (key: string, problem: string) => BacklogError): PrimitiveEntry {
  const spec: PrimitiveSpec = PRIMITIVES[name];
  const allowed = ['command', ...(spec.output ? ['output'] : []), ...(spec.found ? ['found'] : [])];
  if (!isMapping(entry)) throw fail(at, `must be a mapping with ${allowed.join(', ')}, got ${show(entry)}`);
  for (const key of Object.keys(entry)) {
    if (!allowed.includes(key)) throw fail(`${at}.${key}`, `is not part of this primitive, whose entry holds ${allowed.join(', ')}`);
  }
  for (const key of allowed) {
    if (!Object.hasOwn(entry, key) || entry[key] === null) throw fail(`${at}.${key}`, `is missing: this primitive's entry holds ${allowed.join(', ')}`);
  }
  const { command } = entry;
  if (!Array.isArray(command) || command.length === 0 || !command.every((arg) => typeof arg === 'string')) {
    throw fail(`${at}.command`, `must be a non-empty list of strings, the program and then its arguments, got ${show(command)}`);
  }
  let parsed: Argument[];
  try {
    parsed = command.map((arg: string) => parseArgument(arg, spec.placeholders));
  } catch (error) {
    throw fail(`${at}.command`, (error as Error).message);
  }
  const checked: PrimitiveEntry = { command: parsed };
  if (spec.found) {
    if (!isPath(entry.found)) throw fail(`${at}.found`, `must be a path to a boolean, such as found, got ${show(entry.found)}`);
    checked.found = entry.found;
  }
  if (spec.output) {
    try {
      checkMapping(RESULT_SHAPES[name as keyof typeof RESULT_SHAPES], entry.output, `${at}.output`);
    } catch (error) {
      if (!(error instanceof MappingFault)) throw error;
      throw fail(error.key, error.message);
    }
    checked.output = entry.output as Mapping;
  }
  return checked;
}

// The key and label text names, by the file's key.pattern and key.label,
// or null when the pattern does not match the whole text. With a capture
// group, group 1 is the key, and text whose group 1 takes no part is not a
// key.
export function fileKeyParser(file: Pick<ProviderFile, 'key'>): Provider['parseKey'] {
  const expression = keyExpression(file.key.pattern);
  const groups = new RegExp(`(?:${file.key.pattern})|`, 'u').exec('')!.length - 1;
  return (text) => {
    const match = expression.exec(text);
    if (match === null) return null;
    const key = groups > 0 ? match[1] : match[0];
    if (key === undefined) return null;
    // A function, so a $ in the key is never read as a replacement pattern.
    return { key, label: file.key.label.replaceAll('{key}', () => key) };
  };
}

// The backlog provider a checked file defines.
export function fileProvider(file: ProviderFile): Provider {
  return {
    description: `the backlog provider file ${file.path}: ${file.description}`,
    parseKey: fileKeyParser(file),
    create: async (io, cwd) => createFileAdapter(file, io, cwd),
  };
}

// Each command the file names has the 60 seconds a gh call has.
export const COMMAND_TIMEOUT_MS = 60_000;

// The value of each placeholder a command holds.
type Values = Partial<Record<Placeholder, string>>;

type Ran = { ok: true; stdout: string } | { ok: false; message: string; timedOut: boolean };

// Runs the command of the primitive name, with each placeholder replaced
// inside its one argument: no shell, lets's own environment, cwd, the time
// limit, and its own process group. Exit 0 is ok. For any other outcome,
// message is standard error, or else what happened to the program.
async function runCommand(file: ProviderFile, name: PrimitiveName, values: Values, io: Pick<Io, 'execFile'>, cwd: string): Promise<Ran> {
  const all: Values = { ...values, dir: file.dir };
  const [program, ...args] = file.primitives[name].command.map((arg) => arg.map((part) => (typeof part === 'string' ? part : all[part.placeholder] ?? '')).join(''));
  const result = await io.execFile(program, args, { cwd, timeoutMs: COMMAND_TIMEOUT_MS, group: true });
  if (result.timedOut) return { ok: false, message: `${program} timed out after ${COMMAND_TIMEOUT_MS / 1000} seconds`, timedOut: true };
  if (result.code === 0 && !result.outputLimitExceeded) return { ok: true, stdout: result.stdout };
  const stderr = result.stderr.trim();
  if (result.code === null) return { ok: false, message: `${program} could not start${stderr === '' ? '' : `: ${stderr}`}`, timedOut: false };
  if (result.outputLimitExceeded) return { ok: false, message: `${program} printed more output than lets accepts`, timedOut: false };
  return { ok: false, message: stderr || `${program} exited ${result.code}`, timedOut: false };
}

// The adapter that runs the file's commands in cwd, through io.
export function createFileAdapter(file: ProviderFile, io: Pick<Io, 'execFile'>, cwd: string): Adapter {
  const failed = (name: PrimitiveName, message: string) => new BacklogError('backend-failed', `${file.path}: ${name}: ${message}`);

  // A read: the result its output mapping gives, or backend-failed. A
  // found that is false is not-found, and lets reads nothing else.
  const read = async <P extends Exclude<OutputPrimitive, 'complete'>>(name: P, values: Values): Promise<ResultTypes[P]> => {
    const ran = await runCommand(file, name, values, io, cwd);
    if (!ran.ok) throw failed(name, ran.message);
    let json: unknown;
    try {
      json = JSON.parse(ran.stdout);
    } catch {
      throw failed(name, `the command printed something other than JSON: ${JSON.stringify(ran.stdout.slice(0, 200))}`);
    }
    const { found, output } = file.primitives[name];
    if (found !== undefined) {
      const at = readPath(json, found);
      if (!at.found || typeof at.value !== 'boolean') {
        throw failed(name, `found, at the path ${found}, must be true or false, got ${at.found ? show(at.value) : 'nothing'}`);
      }
      if (!at.value) throw new BacklogError('not-found', `${file.path}: ${name}: no item has the key ${values.key}.`);
    }
    try {
      return readOutput(name, output!, json);
    } catch (error) {
      if (!(error instanceof OutputFault)) throw error;
      throw failed(name, error.message);
    }
  };

  // Each key a read prints must be one a user can pass back to item,
  // claim, release, complete and waves --only unchanged. The check is of
  // form only.
  const parseKey = fileKeyParser(file);
  const checkKeys = (name: PrimitiveName, keys: string[]) => {
    for (const key of keys) {
      const problem = key === '' ? 'is empty'
        : /^\s|\s$/u.test(key) ? 'starts or ends with white space'
          : key.includes(',') ? 'holds a comma'
            : parseKey(key)?.key !== key ? 'does not parse to itself by key.pattern' : null;
      if (problem !== null) throw failed(name, `the key ${JSON.stringify(key)} ${problem}; each key a read prints must be one a user can pass back`);
    }
  };

  // A write: nothing, or WriteFailed. Exit 0 succeeds, whatever it printed.
  const write = async (name: PrimitiveName, values: Values): Promise<unknown> => {
    const ran = await runCommand(file, name, values, io, cwd);
    if (!ran.ok) throw new WriteFailed(ran.timedOut ? TIMED_OUT_WRITE : ran.message);
    return ran.stdout;
  };

  return {
    async listCandidates({ blocked = false, started = false } = {}) {
      const candidates = await read('list-candidates', { blocked: String(blocked), started: String(started) });
      checkKeys('list-candidates', candidates.flatMap(({ key, blockers }) => [key, ...(blockers ?? [])]));
      return candidates;
    },
    async readItem(key) {
      const item = await read('read-item', { key });
      checkKeys('read-item', [item.key, ...[...item.blockedBy, ...(item.parent === null ? [] : [item.parent]), ...item.subIssues].map((related) => related.key)]);
      return item;
    },
    async searchTitles(words) {
      const found = await read('search-titles', { words });
      checkKeys('search-titles', found.map(({ key }) => key));
      return found;
    },
    assignees: (key) => read('assignees', { key }),
    signedInLogin: () => read('signed-in-login', {}),
    async claims(key) {
      const claims: Claim[] = await read('claims', { key });
      // The election compares IDs, so two claims with one ID could both win.
      const ids = new Set<number>();
      for (const { id } of claims) {
        if (ids.has(id)) throw failed('claims', `two claims have the id ${id}; each claim's id must differ`);
        ids.add(id);
      }
      return claims.sort((a, b) => a.id - b.id);
    },
    postClaim: async (key, token) => void await write('post-claim', { key, token }),
    deleteClaim: async (key, id) => void await write('delete-claim', { key, id: String(id) }),
    assignSelf: async (key) => void await write('assign-self', { key }),
    unassignSelf: async (key) => void await write('unassign-self', { key }),
    setStatus: async (key, status) => void await write('set-status', { key, status }),

    // complete checks itself whether the item is done, and reports its
    // outcome in its output. Output lets cannot read is a failed write: the
    // command may have written.
    async complete(key) {
      const stdout = await write('complete', { key }) as string;
      let outcome: CompleteOutcome;
      try {
        outcome = readOutput('complete', file.primitives.complete.output!, JSON.parse(stdout));
      } catch (error) {
        if (error instanceof OutputFault) throw new WriteFailed(`${file.path}: complete: ${error.message}`);
        if (error instanceof SyntaxError) throw new WriteFailed(`${file.path}: complete: the command printed something other than JSON: ${JSON.stringify(stdout.slice(0, 200))}`);
        throw error;
      }
      const { result, message } = outcome;
      if (result === 'not-found') throw new BacklogError('not-found', message ?? `${file.path}: complete: no item has the key ${key}.`);
      if (result === 'backend-failed') throw new BacklogError('backend-failed', message ?? `${file.path}: complete could not read whether ${key} is done, and wrote nothing.`);
    },
  };
}
