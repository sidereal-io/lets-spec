// A backlog provider plugin for the black-box tests, written against the
// declaration file the release ships, as a plugin author would. The tests
// copy it into a test repository as JavaScript, with its types stripped,
// and name it in the lets config.
//
// It answers from fake-plugin.json, the file beside the copy, and keeps its
// backlog there: the claims, the assignees, the Status, the completed
// items and the posted comments. Each call reads the file again, and each write saves it under a
// lock, one write at a time, so two lets processes that load the same copy
// share one backlog. It logs its load, each parseKey and each adapter call
// apart, and each compareKeys, one JSON line each, to fake-plugin.log
// beside the copy. Its create logs the settings it received.
//
// compareKeys orders keys by their characters' code points, so ACME-10
// comes before ACME-100, and ACME-100 before ACME-9: an order that a split
// of keys into runs of digits disagrees with.
//
// The signed-in login is the file's login, or LETS_FAKE_LOGIN when set, so
// two sessions can be two users. claims answers newest first, which the
// contract allows, so the claim lets elects is the lowest ID, not the first
// in the answer.
import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import type { Adapter, Claim, ExecFile, Provider } from '../../../lets/types/backlog-provider.d.ts';

// An error a method throws: its message, and a code and projects when given.
export interface Fault {
  message: string;
  code?: string;
  projects?: unknown;
}

// What fake-plugin.json holds. Every field is optional.
export interface FakeBacklog {
  // The signed-in user, unless LETS_FAKE_LOGIN names another. octocat when absent.
  login?: string;
  // What listCandidates returns, as it is.
  candidates?: unknown[];
  // What readItem returns, by key. A key with no entry is not-found.
  items?: Record<string, unknown>;
  // What searchTitles returns, and what findTitle returns, as they are.
  search?: unknown[];
  titles?: unknown[];
  // What createIssue returns, as it is. A key that follows the others when absent.
  created?: unknown;
  // What describe returns, as it is.
  backlog?: unknown;
  // What parseKey returns for a text, in place of its own answer.
  parsed?: Record<string, unknown>;
  // The shared backlog, which the writes change.
  assignees?: Record<string, string[]>;
  claims?: Record<string, Claim[]>;
  nextClaim?: number;
  status?: Record<string, string>;
  completed?: string[];
  // What readThread returns, by key, as it is. A key with no entry is not-found.
  threads?: Record<string, unknown>;
  // The bodies postComment posted, by key, in order.
  comments?: Record<string, string[]>;
  // What listParents and listIssues return, as they are.
  parents?: unknown[];
  issues?: unknown[];
  // The keys markDiscoveryParent marked, each once, in order.
  marked?: string[];
  // The reason closeNotPlanned recorded, by key. A key here, or in
  // completed, is closed, and gets no second write.
  superseded?: Record<string, string>;
  // The error each method named throws, before it does anything else.
  throws?: Record<string, Fault>;
  // Methods whose result gets a field the declaration file does not give,
  // jiraId, which holds a bigint.
  extra?: string[];
  // Adapter methods that create leaves out.
  leaveOut?: string[];
  // Adapter methods that create sets to this value in place of the method,
  // such as 42.
  values?: Record<string, unknown>;
  // Hold each session after its assignees read, at the gate gates/<gate>,
  // until the test writes gates/<gate>.open, as the gh stand-in does.
  hold?: { dir: string; gate: string };
  // complete runs this command through lets's execFile, as its close, and
  // throws when the command times out or fails.
  close?: { cmd: string; args: string[]; timeoutMs?: number };
  // Each execFile call create makes, with its options, before it returns.
  exec?: { cmd: string; args: string[]; options?: Record<string, unknown> }[];
  // How compareKeys answers in place of its code-point order: throws gives
  // the message it throws, returns the value it returns, and ignoreCase
  // compares the keys in upper case, so ACME-4 and acme-4 are level.
  compare?: { throws?: string; returns?: unknown; ignoreCase?: boolean };
  // The default export's name and settings fields, as they are, read once
  // when the module loads. The export has neither field when absent.
  name?: unknown;
  settings?: unknown;
}

const FILE = new URL('./fake-plugin.json', import.meta.url);
const LOG = new URL('./fake-plugin.log', import.meta.url);
const LOCK = new URL('./fake-plugin.lock', import.meta.url);

const log = (entry: Record<string, unknown>) => appendFileSync(LOG, `${JSON.stringify({ ...entry, pid: process.pid })}\n`);
const read = (): FakeBacklog => JSON.parse(readFileSync(FILE, 'utf8'));

// A synchronous sleep, so the lock needs no timers.
const sleep = (ms: number) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

// Change the backlog under the lock, a folder that only one process can make.
function change(update: (backlog: FakeBacklog) => void): void {
  const deadline = Date.now() + 10_000;
  for (;;) {
    try {
      mkdirSync(LOCK);
      break;
    } catch (error) {
      if ((error as { code?: string }).code !== 'EEXIST' || Date.now() > deadline) throw error;
      sleep(5);
    }
  }
  try {
    const backlog = read();
    update(backlog);
    const next = new URL('./fake-plugin.json.new', import.meta.url);
    writeFileSync(next, JSON.stringify(backlog));
    renameSync(next, FILE);
  } finally {
    rmSync(LOCK, { recursive: true, force: true });
  }
}

const fail = ({ message, code, projects }: Fault) => Object.assign(new Error(message), code === undefined ? {} : { code }, projects === undefined ? {} : { projects });
const notFound = (key: string) => Object.assign(new Error(`${key} does not exist`), { code: 'not-found' });

// The result, with jiraId added when the backlog asks for it.
function answer<T>(method: string, value: T): T {
  if (!(read().extra ?? []).includes(method) || value === null || typeof value !== 'object') return value;
  return Array.isArray(value) ? value.map((entry) => ({ ...entry, jiraId: 10n })) as T : { ...value, jiraId: 10n };
}

// Waits, without blocking the event loop, until the gate opens.
async function pass({ dir, gate }: { dir: string; gate: string }): Promise<void> {
  mkdirSync(`${dir}/gates/${gate}`, { recursive: true });
  writeFileSync(`${dir}/gates/${gate}/${process.pid}`, '');
  const deadline = Date.now() + 20_000;
  while (!existsSync(`${dir}/gates/${gate}.open`)) {
    if (Date.now() > deadline) throw new Error(`nobody opened the gate ${gate} in 20 seconds`);
    await new Promise((done) => setTimeout(done, 10));
  }
}

function adapter(execFile: ExecFile): Adapter {
  const login = () => process.env.LETS_FAKE_LOGIN ?? read().login ?? 'octocat';
  const methods: Adapter = {
    async listCandidates() {
      return answer('listCandidates', (read().candidates ?? []) as never);
    },
    async readItem(key) {
      const item = read().items?.[key];
      if (item === undefined) throw notFound(key);
      return answer('readItem', item as never);
    },
    async searchTitles() {
      return answer('searchTitles', (read().search ?? []) as never);
    },
    async assignees(key) {
      const assigned = read().assignees?.[key] ?? [];
      const { hold } = read();
      if (hold !== undefined) await pass(hold);
      return answer('assignees', assigned);
    },
    async signedInLogin() {
      return login();
    },
    async claims(key) {
      return answer('claims', [...(read().claims?.[key] ?? [])].reverse());
    },
    async postClaim(key, token) {
      change((b) => {
        const id = b.nextClaim ?? 1;
        b.nextClaim = id + 1;
        b.claims ??= {};
        (b.claims[key] ??= []).push({ id, login: login(), token });
        log({ event: 'posted', id, login: login() });
      });
    },
    async deleteClaim(key, id) {
      change((b) => {
        b.claims ??= {};
        b.claims[key] = (b.claims[key] ?? []).filter((c) => c.id !== id);
      });
    },
    async assignSelf(key) {
      change((b) => {
        b.assignees ??= {};
        const assigned = (b.assignees[key] ??= []);
        if (!assigned.includes(login())) assigned.push(login());
      });
    },
    async unassignSelf(key) {
      change((b) => {
        b.assignees ??= {};
        b.assignees[key] = (b.assignees[key] ?? []).filter((user) => user !== login());
      });
    },
    async setStatus(key, status) {
      change((b) => {
        (b.status ??= {})[key] = status;
      });
    },
    async complete(key) {
      const { close } = read();
      if (close !== undefined) {
        const result = await execFile(close.cmd, close.args, close.timeoutMs === undefined ? {} : { timeoutMs: close.timeoutMs });
        if (result.timedOut) throw new Error('timed out; the write may have happened');
        if (result.code !== 0) throw new Error(`the close failed: ${result.stderr}`);
      }
      change((b) => {
        (b.completed ??= []).push(key);
      });
    },
    async describe() {
      return answer('describe', (read().backlog ?? { title: 'ACME', url: 'https://jira.example/acme', issuesUrl: 'https://jira.example/acme/issues' }) as never);
    },
    async findTitle() {
      return answer('findTitle', (read().titles ?? []) as never);
    },
    async createIssue(issue) {
      const created = read().created ?? { key: 'ACME-100', label: 'ACME-100', url: 'https://jira.example/ACME-100', set: [] };
      log({ event: 'created', title: issue.title });
      return answer('createIssue', created as never);
    },
    async editIssue() {},
    async addToBacklog() {},
    async setField() {},
    async setParent() {},
    async addBlockers() {},
    async readThread(key) {
      const thread = read().threads?.[key];
      if (thread === undefined) throw notFound(key);
      return answer('readThread', thread as never);
    },
    async postComment(key, body) {
      change((b) => {
        ((b.comments ??= {})[key] ??= []).push(body);
      });
    },
    async listParents() {
      return answer('listParents', (read().parents ?? []) as never);
    },
    async listIssues() {
      return answer('listIssues', (read().issues ?? []) as never);
    },
    async markDiscoveryParent(key) {
      change((b) => {
        const marked = (b.marked ??= []);
        if (!marked.includes(key)) marked.push(key);
      });
    },
    async closeNotPlanned(key, reason) {
      change((b) => {
        if (Object.hasOwn(b.superseded ?? {}, key) || (b.completed ?? []).includes(key)) return;
        (b.superseded ??= {})[key] = reason;
      });
    },
  };
  // Each method logs its call and throws the fault the backlog gives it.
  const logged: Record<string, unknown> = {};
  const left = read().leaveOut ?? [];
  for (const [name, method] of Object.entries(methods) as [string, (...args: unknown[]) => Promise<unknown>][]) {
    if (left.includes(name)) continue;
    logged[name] = async (...args: unknown[]) => {
      log({ event: 'call', method: name, args });
      const fault = read().throws?.[name];
      if (fault !== undefined) throw fail(fault);
      return method(...args);
    };
  }
  for (const [name, value] of Object.entries(read().values ?? {})) logged[name] = value;
  return logged as Adapter;
}

log({ event: 'load' });

const loaded = read();

const provider: Provider = {
  ...(Object.hasOwn(loaded, 'name') ? { name: loaded.name as string } : {}),
  ...(Object.hasOwn(loaded, 'settings') ? { settings: loaded.settings as never } : {}),
  apiVersion: 1,
  description: 'the backlog is a fake Jira project',
  parseKey(text) {
    log({ event: 'parseKey', text });
    const parsed = read().parsed;
    if (parsed !== undefined && Object.hasOwn(parsed, text)) return parsed[text] as never;
    return /^[A-Z]+-[0-9]+$/.test(text) ? { key: text, label: text } : null;
  },
  compareKeys(a, b) {
    log({ event: 'compareKeys', a, b });
    const { compare = {} } = read();
    if (compare.throws !== undefined) throw new Error(compare.throws);
    if (Object.hasOwn(compare, 'returns')) return compare.returns as number;
    const [x, y] = compare.ignoreCase ? [a.toUpperCase(), b.toUpperCase()] : [a, b];
    return x < y ? -1 : x > y ? 1 : 0;
  },
  async create({ execFile }, _cwd, settings) {
    log({ event: 'create', settings, frozen: Object.isFrozen(settings) });
    const backlog = read();
    if (backlog.throws?.create !== undefined) throw fail(backlog.throws.create);
    for (const { cmd, args, options } of backlog.exec ?? []) {
      const result = await execFile(cmd, args, options as never);
      log({ event: 'exec', cmd, code: result.code, timedOut: result.timedOut ?? false });
    }
    return adapter(execFile);
  },
};

export default provider;
