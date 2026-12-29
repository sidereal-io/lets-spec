// Backlog provider plugins: a module outside the lets release whose default
// export describes one backlog provider. backlog.provider names it by a
// path that starts with ./ or ../, from the folder of the lets config file
// that set it, or by an npm package name, found as an import from that
// folder finds it. Everything a plugin adds lives here: naming, finding and
// loading it, and wrapping it as a Provider that policy.ts can trust.
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { ExecFile, Provider as PluginProvider } from '../../types/backlog-provider.d.ts';
import type { Io } from '../io.ts';
import type { Adapter, Backlog, Candidate, Claim, CreatePart, Item, ListedIssue, Named, Parent, Ref, Related, Thread, ThreadComment } from './adapter.ts';
import { BacklogError, WriteFailed } from './adapter.ts';
import type { Provider } from './providers.ts';
import type { PluginSettings } from './settings.ts';
import { checkDeclared } from './settings.ts';

// npm's rule for a package name, @scope/name included.
const PACKAGE_NAME = /^(?:@[a-z0-9-~][a-z0-9-._~]*\/)?[a-z0-9-~][a-z0-9-._~]*$/;
const PACKAGE_NAME_MAX = 214;

// The apiVersion values this release supports.
export const SUPPORTED_API_VERSIONS: readonly unknown[] = [1];

// A value as a message shows it.
export function show(value: unknown): string {
  if (value === undefined) return 'nothing';
  if (typeof value === 'bigint') return `${value}n`;
  try {
    return JSON.stringify(value) ?? String(value);
  } catch {
    return String(value);
  }
}

// The first line of what was thrown, for a message.
export function firstLine(error: unknown): string {
  return messageOf(error).split('\n')[0];
}

// The plugin backlog.provider names, loaded: value is the value as
// written, configFile the lets config file that set it, and shipped the
// names of the backlog providers this release ships. section is the name
// under backlog that holds its settings, or null when it declares no name.
// Throws unknown-backlog-provider, before any backend command, when the
// value is neither a path nor a package name, names no file or package,
// the module cannot load, or its default export fails a check.
export async function loadPlugin(value: string, configFile: string, io: Pick<Io, 'exists' | 'resolveModule' | 'importModule'>, shipped: string[]): Promise<{ provider: Provider; section: string | null }> {
  const folder = dirname(configFile);
  const ships = `The backlog providers this release ships: ${shipped.join(', ')}.`;
  const fail = (message: string) => new BacklogError('unknown-backlog-provider', message);
  let url: string;
  if (value.startsWith('./') || value.startsWith('../')) {
    const path = resolve(folder, value);
    if (!io.exists(path)) throw fail(`${configFile} sets backlog.provider to '${value}', and no file is at ${path}. ${ships}`);
    url = pathToFileURL(path).href;
  } else if (value.length <= PACKAGE_NAME_MAX && PACKAGE_NAME.test(value)) {
    let found: string | null;
    try {
      found = io.resolveModule(value, configFile);
    } catch (error) {
      throw fail(`${configFile} sets backlog.provider to '${value}', and the package '${value}' cannot be found from ${folder}: ${firstLine(error)}`);
    }
    if (found === null) throw fail(`${configFile} sets backlog.provider to '${value}'. No backlog provider ships with that name, and no package '${value}' can be found from ${folder}. ${ships}`);
    url = found;
  } else {
    throw fail(`${configFile} sets backlog.provider to '${value}', which is neither a backlog provider this release ships, nor a plugin: name a plugin by a path that starts with ./ or ../, from the folder of that file, or by an npm package name. ${ships}`);
  }
  let module: unknown;
  try {
    module = await io.importModule(url);
  } catch (error) {
    throw fail(`${value}: the backlog provider plugin cannot be loaded from ${url}: ${firstLine(error)}`);
  }
  const { plugin, section, settings: declared } = checkPluginExport(module, value, shipped);
  const provider: Provider = {
    description: plugin.description,
    parseKey(text) {
      let parsed: unknown;
      try {
        parsed = plugin.parseKey(text);
      } catch (error) {
        throw new BacklogError('backend-failed', `${value}: parseKey: ${firstLine(error)}`);
      }
      return checkResult(value, 'parseKey', parsed, PARSED);
    },
    // A finite number, and zero only for the same key: the cursor of lets
    // backlog list would skip a key that compares level with another.
    compareKeys(a, b) {
      let order: unknown;
      try {
        order = plugin.compareKeys(a, b);
      } catch (error) {
        throw new BacklogError('backend-failed', `${value}: compareKeys: ${firstLine(error)}`);
      }
      if (typeof order !== 'number' || !Number.isFinite(order)) {
        throw new BacklogError('backend-failed', `${value}: compareKeys must return a finite number, got ${show(order)} for ${show(a)} and ${show(b)}.`);
      }
      if (order === 0 && a !== b) {
        throw new BacklogError('backend-failed', `${value}: compareKeys puts ${show(a)} and ${show(b)} level, and it must give zero only for the same key.`);
      }
      return order;
    },
    settings: declared,
    async create(io, cwd, settings) {
      let adapter: unknown;
      try {
        adapter = await plugin.create({ execFile: pluginExec(io) }, cwd, settings);
      } catch (error) {
        throw readError(error, value, 'create');
      }
      try {
        return checkedAdapter(adapter, value);
      } catch (error) {
        if (error instanceof BacklogError) throw error;
        throw new BacklogError('backend-failed', `${value}: create returned an adapter lets cannot read: ${firstLine(error)}`);
      }
    },
  };
  return { provider, section };
}

// The deadline of a plugin's command when it gives none lets can use, as
// lets gives each gh read. Node sets a timer above MAX_TIMER_MS to 1 ms.
export const PLUGIN_TIMEOUT_MS = 60_000;
const MAX_TIMER_MS = 2_147_483_647;

// The execFile a plugin's create gets. Every command runs in a process
// group of its own, which lets stops whole at the deadline or the output
// limit, and once the command exits. The deadline is the plugin's
// timeoutMs when it is a safe integer from 1 to MAX_TIMER_MS, and
// PLUGIN_TIMEOUT_MS otherwise. Only cwd, env, input and maxBytes pass on.
export function pluginExec(io: Pick<Io, 'execFile'>): ExecFile {
  return (cmd, args, options) => {
    const { cwd, env, input, maxBytes, timeoutMs } = options ?? {};
    const deadline = Number.isSafeInteger(timeoutMs) && timeoutMs! >= 1 && timeoutMs! <= MAX_TIMER_MS ? timeoutMs! : PLUGIN_TIMEOUT_MS;
    return io.execFile(cmd, args, {
      ...(cwd === undefined ? {} : { cwd }),
      ...(env === undefined ? {} : { env }),
      ...(input === undefined ? {} : { input }),
      ...(maxBytes === undefined ? {} : { maxBytes }),
      timeoutMs: deadline,
      group: true,
    });
  };
}

// The plugin module's default export, once it is an object with an
// apiVersion this release supports, a description that is a string that is
// not empty, and a parseKey, a compareKeys and a create that are functions,
// with its settings declaration, which checkDeclared checks against the
// names in shipped. Throws unknown-backlog-provider, naming the module
// (label) and the first fault.
export function checkPluginExport(module: unknown, label: string, shipped: readonly string[]): PluginSettings & { plugin: PluginProvider } {
  const fail = (fault: string) => new BacklogError('unknown-backlog-provider', `${label}: ${fault}.`);
  try {
    if (typeof module !== 'object' || module === null || !('default' in module)) throw fail('the module has no default export, so it is no backlog provider plugin');
    const plugin = module.default as Record<string, unknown>;
    if (typeof plugin !== 'object' || plugin === null || Array.isArray(plugin)) throw fail(`the default export must be an object, got ${show(plugin)}`);
    if (!SUPPORTED_API_VERSIONS.includes(plugin.apiVersion)) {
      throw fail(`apiVersion is ${show(plugin.apiVersion)}, and this release supports apiVersion ${SUPPORTED_API_VERSIONS.map(show).join(', ')}`);
    }
    if (typeof plugin.description !== 'string' || plugin.description === '') throw fail(`description must be a string that is not empty, got ${show(plugin.description)}`);
    for (const method of ['parseKey', 'compareKeys', 'create']) {
      if (typeof plugin[method] !== 'function') throw fail(`${method} must be a function, got ${show(plugin[method])}`);
    }
    return { plugin: plugin as unknown as PluginProvider, ...checkDeclared(plugin, label, shipped) };
  } catch (error) {
    if (error instanceof BacklogError) throw error;
    throw fail(`its default export cannot be read: ${firstLine(error)}`);
  }
}

// A value that has not the shape the declaration file gives it. Its
// message names the field, such as blockedBy[0].state, and the rule.
class Fault extends Error {}

// Checks a value, at the field named, and builds it anew from the declared
// fields only, nested objects included. Throws a Fault.
type Check<T> = (value: unknown, at: string) => T;

const fault = (at: string, rule: string, value: unknown) => new Fault(`${at === '' ? 'the result' : at} must be ${rule}, got ${show(value)}`);

const string: Check<string> = (value, at) => {
  if (typeof value !== 'string') throw fault(at, 'a string', value);
  return value;
};
const boolean: Check<boolean> = (value, at) => {
  if (typeof value !== 'boolean') throw fault(at, 'true or false', value);
  return value;
};
const safeInteger: Check<number> = (value, at) => {
  if (!Number.isSafeInteger(value)) throw fault(at, 'a safe integer', value);
  return value as number;
};
const oneOf = <T extends string>(...values: T[]): Check<T> => (value, at) => {
  if (!values.includes(value as T)) throw fault(at, `one of ${values.join(', ')}`, value);
  return value as T;
};
const nullable = <T>(check: Check<T>): Check<T | null> => (value, at) => (value === null ? null : check(value, at));
const list = <T>(check: Check<T>): Check<T[]> => (value, at) => {
  if (!Array.isArray(value)) throw fault(at, 'a list', value);
  return Array.from({ length: value.length }, (_, i) => check(value[i], `${at}[${i}]`));
};
const object = <T>(shape: { [K in keyof T]: Check<T[K]> }): Check<T> => (value, at) => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw fault(at, 'an object', value);
  const built = {} as T;
  for (const name of Object.keys(shape) as (keyof T & string)[]) {
    built[name] = shape[name]((value as Record<string, unknown>)[name], at === '' ? name : `${at}.${name}`);
  }
  return built;
};

// A key lets can use: not empty, with no white space at either end, and
// with no comma, so a list of keys can hold it, and no NUL character, so a
// process argument can. Each is checked where the declaration file gives one.
const key: Check<string> = (value, at) => {
  const text = string(value, at);
  if (text === '') throw fault(at, 'a key that is not empty', value);
  if (text !== text.trim()) throw fault(at, 'a key with no white space at either end', value);
  if (text.includes(',')) throw fault(at, 'a key that holds no comma', value);
  if (text.includes('\0')) throw fault(at, 'a key that holds no NUL character', value);
  return text;
};
const state = oneOf('OPEN', 'CLOSED');
// A work item reference lets can copy into a pull request's description as
// one line: not empty, with no white space at either end, and with no line
// break.
const reference: Check<string> = (value, at) => {
  const text = string(value, at);
  if (text === '') throw fault(at, 'a reference that is not empty', value);
  if (text !== text.trim()) throw fault(at, 'a reference with no white space at either end', value);
  if (/[\n\r]/.test(text)) throw fault(at, 'a reference that holds no line break', value);
  return text;
};
const CREATE_PARTS: CreatePart[] = ['add', 'kind', 'priority', 'size', 'parent', 'blocked-by'];

const refShape = { key, label: string, title: string };
const relatedShape = { ...refShape, url: string };
const REF = object<Ref>(refShape);
const RELATED = object<Related>(relatedShape);
// The candidates of one listCandidates call, each keeping the meaning the
// declaration file gives free, mine and blockers for the options asked.
const candidatesFor = ({ blocked = false, started = false }: { blocked?: boolean; started?: boolean } = {}): Check<Candidate[]> => (value, at) => {
  const candidates = list(CANDIDATE)(value, at);
  for (const c of candidates) {
    const bad = (rule: string) => new Fault(`the candidate ${c.key} ${rule}`);
    const given = `has blockers ${show(c.blockers)}`;
    if (c.free && c.mine) throw bad('is both free and mine');
    if (c.mine && !started) throw bad('is mine, but the started items were not asked for');
    if (c.blockers !== null && !blocked && !started) throw bad(`${given}, but neither the blocked nor the started items were asked for, so its blockers must be null`);
    if (c.blockers !== null && c.free) throw bad(`${given}, but it is free, so its blockers must be null`);
    if (c.blockers !== null && !c.mine) {
      if (c.blockers.length === 0) throw bad(`${given}, but it is not mine, so its blockers must name at least one blocker, or be null`);
      if (!blocked) throw bad(`${given}, but it is not mine, and the blocked items were not asked for`);
    }
  }
  return candidates;
};

const CANDIDATE = object<Candidate>({
  key, label: string, title: string, url: string,
  kind: nullable(string), priority: nullable(string), size: nullable(string), status: nullable(string),
  free: boolean, mine: boolean, blockers: nullable(list(key)), created: string,
});
const ITEM = object<Item>({
  key, label: string, title: string, body: string, url: string, state,
  kind: nullable(string), priority: nullable(string), size: nullable(string), status: nullable(string),
  assignees: list(string),
  blockedBy: list(object<Related & { state: 'OPEN' | 'CLOSED' }>({ ...relatedShape, state })),
  parent: nullable(object<Related & { body: string }>({ ...relatedShape, body: string })),
  subIssues: list(object<Related & { state: 'OPEN' | 'CLOSED' }>({ ...relatedShape, state })),
  reference,
});
const CLAIM = object<Claim>({ id: safeInteger, login: string, token: string });
// The claims of one answer, no two with the same id.
const CLAIMS: Check<Claim[]> = (value, at) => {
  const claims = list(CLAIM)(value, at);
  const seen = new Set<number>();
  for (const { id } of claims) {
    if (seen.has(id)) throw new Fault(`two claims have the id ${id}, and each claim's id must be its own`);
    seen.add(id);
  }
  return claims;
};
const PARSED = nullable(object<{ key: string; label: string }>({ key, label: string }));
const BACKLOG = object<Backlog>({ title: string, url: string, issuesUrl: string });
// An ISO 8601 date and time with a time zone, such as 2026-11-03T10:00:00Z
// or 2026-11-03T11:00:00+01:00, that names a real moment. Not empty.
// Date.parse alone is not enough: it rolls 2026-02-30 over to March 2 and
// 24:00 over to the next day, so each part is checked against its range.
const TIMESTAMP = /^([0-9]{4})-([0-9]{2})-([0-9]{2})T([0-9]{2}):([0-9]{2})(?::([0-9]{2})(?:\.[0-9]+)?)?(?:Z|[+-]([0-9]{2}):([0-9]{2}))$/;
export function realMoment(text: string): boolean {
  const parts = TIMESTAMP.exec(text);
  if (parts === null) return false;
  // A part the text leaves out, the seconds or the offset after Z, is 0.
  const [year, month, day, hour, minute, second, zoneHour, zoneMinute] = parts.slice(1).map((part) => Number(part ?? '0'));
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
    && hour <= 23 && minute <= 59 && second <= 59 && zoneHour <= 23 && zoneMinute <= 59;
}
const timestamp: Check<string> = (value, at) => {
  const text = string(value, at);
  if (!realMoment(text)) throw fault(at, 'an ISO 8601 date and time with a time zone, such as 2026-11-03T10:00:00Z', value);
  return text;
};
// The thread, its comments in the order the plugin gave them.
const THREAD = object<Thread>({
  createdAt: timestamp,
  lastEditedAt: nullable(timestamp),
  comments: list(object<ThreadComment>({
    url: string, author: nullable(string), bot: boolean, association: string,
    createdAt: timestamp, lastEditedAt: nullable(timestamp), body: string,
  })),
});
const CREATED = object<Named & { set: CreatePart[] }>({ key, label: string, url: string, set: list(oneOf(...CREATE_PARTS)) });
const parentShape = { key, label: string, title: string, url: string, body: string };
const PARENT = object<Parent>(parentShape);
// One issue listIssues lists, whose closedAs agrees with its state: null
// when it is open, completed or not-planned when it is closed.
const LISTED: Check<ListedIssue> = (value, at) => {
  const issue = object<ListedIssue>({
    ...parentShape, state,
    closedAs: nullable(oneOf('completed', 'not-planned')),
    assignees: list(string),
    parent: nullable(object<{ key: string; label: string }>({ key, label: string })),
  })(value, at);
  const where = at === '' ? 'closedAs' : `${at}.closedAs`;
  if (issue.state === 'OPEN' && issue.closedAs !== null) throw fault(where, 'null when state is OPEN', issue.closedAs);
  if (issue.state === 'CLOSED' && issue.closedAs === null) throw fault(where, 'completed or not-planned when state is CLOSED', issue.closedAs);
  return issue;
};

// The issues of one listIssues answer, no two with the same key: list's
// cursor needs each key once.
const LISTED_ISSUES: Check<ListedIssue[]> = (value, at) => {
  const issues = list(LISTED)(value, at);
  const seen = new Set<string>();
  for (const { key: issueKey } of issues) {
    if (seen.has(issueKey)) throw new Fault(`two issues have the key ${show(issueKey)}, and each issue's key must be its own`);
    seen.add(issueKey);
  }
  return issues;
};

// What a plugin's method returned, checked and built anew. Throws
// backend-failed, naming the module (label), the method and the fault.
function checkResult<T>(label: string, method: string, value: unknown, check: Check<T>): T {
  try {
    return check(value, '');
  } catch (error) {
    if (error instanceof Fault) throw new BacklogError('backend-failed', `${label}: ${method}: ${error.message}.`);
    throw new BacklogError('backend-failed', `${label}: ${method}: its result cannot be read: ${firstLine(error)}`);
  }
}

// The codes a plugin's error may carry, as the declaration file gives them.
const PLUGIN_CODES = ['no-backlog', 'several-backlogs', 'backend-failed', 'not-found'] as const;
type PluginCode = (typeof PLUGIN_CODES)[number];

// The plugin code a thrown value carries, or null.
function codeOf(error: unknown): PluginCode | null {
  try {
    const code = (error as { code?: unknown } | null)?.code;
    return PLUGIN_CODES.includes(code as PluginCode) ? code as PluginCode : null;
  } catch {
    return null;
  }
}

// The message of a thrown value, as it is. Always a string: a value that
// cannot be read, such as one with no prototype, gives a message that says so.
export function messageOf(error: unknown): string {
  try {
    const message = error instanceof Error ? error.message : (error as { message?: unknown } | null)?.message;
    return typeof message === 'string' ? message : String(error);
  } catch {
    return 'the error cannot be read';
  }
}

const PROJECTS = list(object<{ title: string; url: string }>({ title: string, url: string }));

// What a plugin's read, or its create, threw, as lets backlog's own error.
// An error with a plugin code keeps it and its message, and a
// several-backlogs error keeps its projects, each built anew from its title
// and url. Any other error is backend-failed, naming the module (label) and
// the method.
function readError(error: unknown, label: string, method: string): BacklogError {
  const code = codeOf(error);
  if (code === null) return new BacklogError('backend-failed', `${label}: ${method}: ${messageOf(error)}`);
  if (code !== 'several-backlogs') return new BacklogError(code, messageOf(error));
  try {
    const projects = PROJECTS((error as { projects?: unknown }).projects, 'projects');
    return new BacklogError(code, messageOf(error), { projects });
  } catch (fault) {
    const why = fault instanceof Fault ? fault.message : `projects cannot be read: ${firstLine(fault)}`;
    return new BacklogError('backend-failed', `${label}: ${method} threw several-backlogs, which must carry projects, a list of { title, url }: ${why}.`);
  }
}

// The adapter methods, as the declaration file gives them.
const READS = ['listCandidates', 'readItem', 'searchTitles', 'assignees', 'signedInLogin', 'claims', 'describe', 'findTitle', 'listParents', 'listIssues'] as const;
const WRITES = ['postClaim', 'deleteClaim', 'assignSelf', 'unassignSelf', 'setStatus', 'complete', 'createIssue', 'editIssue', 'addToBacklog', 'setField', 'setParent', 'addBlockers', 'markDiscoveryParent', 'closeNotPlanned'] as const;
// The writes whose error with a plugin code means their read failed: of
// whether the item is done, or closed.
const READ_FIRST: readonly string[] = ['complete', 'closeNotPlanned'];
// The comment methods, which a plugin gives both of, or neither.
const COMMENTS = ['readThread', 'postComment'] as const;

// The adapter a plugin's create returned, as an Adapter policy.ts can
// trust: each method calls the plugin's, then checks what it returned and
// builds it anew from the declared fields only. Throws backend-failed,
// naming the module (label), when create returned no object, one with a
// method missing, or one with only one of the comment methods, or one that
// is not a function; each method throws backend-failed, naming the module,
// the method and the field, when its result fails a check. The adapter has
// the comment methods only when the plugin gave them.
export function checkedAdapter(adapter: unknown, label: string): Adapter {
  const failed = (message: string) => new BacklogError('backend-failed', `${label}: ${message}`);
  if (typeof adapter !== 'object' || adapter === null) throw failed(`create must return an adapter, an object, got ${show(adapter)}.`);
  const plugin = adapter as Record<string, unknown>;
  for (const method of [...READS, ...WRITES]) {
    if (typeof plugin[method] !== 'function') throw failed(`create returned an adapter with no ${method} method.`);
  }
  const comments = COMMENTS.filter((method) => plugin[method] !== undefined);
  for (const method of comments) {
    if (typeof plugin[method] !== 'function') throw failed(`create returned an adapter whose ${method} must be a function, got ${show(plugin[method])}.`);
  }
  if (comments.length === 1) {
    const missing = COMMENTS.find((method) => !comments.includes(method));
    throw failed(`create returned an adapter with ${comments[0]} and no ${missing} method: a plugin gives both comment methods, or neither.`);
  }
  const call = (method: string, args: unknown[]) => (plugin[method] as (...args: unknown[]) => unknown).apply(plugin, args);
  const checked = <T>(method: string, value: unknown, check: Check<T>): T => checkResult(label, method, value, check);
  // A write that returns nothing: whatever the plugin returned is dropped.
  const done = async (written: Promise<unknown>): Promise<void> => {
    await written;
  };
  // A read: what it throws is lets backlog's own error.
  const read = async <T>(method: string, args: unknown[], check: Check<T>): Promise<T> => {
    let value: unknown;
    try {
      value = await call(method, args);
    } catch (error) {
      throw readError(error, label, method);
    }
    return checked(method, value, check);
  };
  // A write: whatever it throws, with a code or without, is a failed write,
  // with the error's message. complete and closeNotPlanned are the
  // exceptions: an error with a plugin code means their read of whether the
  // item is done, or closed, failed.
  const write = async (method: string, args: unknown[]): Promise<unknown> => {
    try {
      return await call(method, args);
    } catch (error) {
      if (READ_FIRST.includes(method) && codeOf(error) !== null) throw readError(error, label, method);
      throw new WriteFailed(messageOf(error));
    }
  };
  return {
    listCandidates: (options) => read('listCandidates', [options], candidatesFor(options)),
    readItem: (item) => read('readItem', [item], ITEM),
    searchTitles: (words) => read('searchTitles', [words], list(REF)),
    assignees: (item) => read('assignees', [item], list(string)),
    signedInLogin: () => read('signedInLogin', [], string),
    claims: (item) => read('claims', [item], CLAIMS),
    describe: () => read('describe', [], BACKLOG),
    findTitle: (title) => read('findTitle', [title], list(RELATED)),
    postClaim: (item, token) => done(write('postClaim', [item, token])),
    deleteClaim: (item, id) => done(write('deleteClaim', [item, id])),
    assignSelf: (item) => done(write('assignSelf', [item])),
    unassignSelf: (item) => done(write('unassignSelf', [item])),
    setStatus: (item, status) => done(write('setStatus', [item, status])),
    complete: (item) => done(write('complete', [item])),
    createIssue: async (issue) => checked('createIssue', await write('createIssue', [issue]), CREATED),
    editIssue: (item, change) => done(write('editIssue', [item, change])),
    addToBacklog: (item) => done(write('addToBacklog', [item])),
    setField: (item, field, value) => done(write('setField', [item, field, value])),
    setParent: (item, parent) => done(write('setParent', [item, parent])),
    addBlockers: (item, keys) => done(write('addBlockers', [item, keys])),
    listParents: () => read('listParents', [], list(PARENT)),
    listIssues: () => read('listIssues', [], LISTED_ISSUES),
    markDiscoveryParent: (item) => done(write('markDiscoveryParent', [item])),
    closeNotPlanned: (item, reason) => done(write('closeNotPlanned', [item, reason])),
    // No listUnmarked: no plugin has parents written before the mark.
    ...(comments.length === 0 ? {} : {
      readThread: (item: string) => read('readThread', [item], THREAD),
      postComment: (item: string, body: string) => done(write('postComment', [item, body])),
    }),
  };
}
