// The fixture for the black-box tests of a backlog provider plugin: a test
// repository, from `backlog` in github.ts, with the fake plugin of
// fixtures/fake-plugin.ts copied in as JavaScript and named in a lets
// config. Not named *.test.ts, so node --test does not run it.
//
//   const p = withPlugin(t, { candidates: [...] });
//   const result = await p.lets('ready');
//   p.json(result), p.log(), p.state()
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { dirname, join } from 'node:path';
import type { TestContext } from 'node:test';
import { fileURLToPath } from 'node:url';
import type { EnvChanges, LetsResult, StandInRow } from '../support/lets.ts';
import { runLets } from '../support/lets.ts';
import type { FakeBacklog } from './fixtures/fake-plugin.ts';
import { type Backlog, backlog } from './github.ts';

const FAKE_PLUGIN = fileURLToPath(new URL('./fixtures/fake-plugin.ts', import.meta.url));

/** The fake plugin, as the JavaScript Node runs: its types stripped. */
export function fakePluginSource(): string {
  return stripTypeScriptTypes(readFileSync(FAKE_PLUGIN, 'utf8'));
}

/** One entry of the fake plugin's log. */
export interface LogEntry {
  event: 'load' | 'parseKey' | 'compareKeys' | 'create' | 'call' | 'created' | 'exec' | 'posted';
  method?: string;
  // The two keys compareKeys compared.
  a?: string;
  b?: string;
  text?: string;
  // A posted claim's ID and login.
  id?: number;
  login?: string;
  args?: unknown[];
  // The settings create received.
  settings?: Record<string, unknown>;
  // Whether those settings were frozen.
  frozen?: boolean;
  pid: number;
}

/** Where the plugin sits, and how the lets config names it. */
export type Place =
  /** `.lets/<file>`, named `./<file>` in the repository's lets config. */
  | { path: string }
  /** `<XDG_CONFIG_HOME>/<file>`, named `../<file>` in the user's lets config, in `<XDG_CONFIG_HOME>/lets/`. */
  | { userPath: string }
  /** `node_modules/<name>` at the repository root, import-only, named `<name>` in the repository's lets config. */
  | { package: string };

/** A test repository whose lets config names the fake plugin. */
export interface PluginRepo extends Backlog {
  /** The value of backlog.provider. */
  value: string;
  /** The folder that holds the plugin's copy, its fake-plugin.json and its log. */
  dir: string;
  /** The plugin's log, in order. Empty before the module first loads. */
  log(): LogEntry[];
  /** The adapter methods the plugin ran, in order. */
  methods(): string[];
  /** The fake plugin's backlog now, as its writes left it. */
  state(): FakeBacklog;
  /**
   * Runs `lets backlog <args>` as the user `login`, as `lets` does
   * otherwise. A last argument that is an `EnvChanges` is applied after
   * the login, such as to set or remove a secret's variable.
   */
  as(login: string, ...args: string[] | [...string[], EnvChanges]): Promise<LetsResult>;
}

/** Writes `text` to `path`, making its folder first. */
export function write(path: string, text: string): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
}

/**
 * Makes a test repository, as `backlog` does with `rows` for its stand-in
 * `gh`, and copies the fake plugin to `place`, the `.lets/jira.mjs` path
 * when absent, with `fake` as its fake-plugin.json. The lets config names
 * the plugin, with `version: 4`; `repoConfig`, when given, replaces the
 * repository's lets config.
 */
export function withPlugin(t: TestContext, fake: FakeBacklog = {}, { place = { path: 'jira.mjs' }, rows = [], repoConfig }: { place?: Place; rows?: StandInRow[]; repoConfig?: string } = {}): PluginRepo {
  const b = backlog(t, rows);
  const xdg = dirname(dirname(b.configFile));
  let dir: string;
  let value: string;
  if ('path' in place) {
    value = `./${place.path}`;
    const file = join(dirname(b.repoConfigFile), place.path);
    dir = dirname(file);
    write(file, fakePluginSource());
    write(b.repoConfigFile, repoConfig ?? `version: 4\nbacklog:\n  provider: ${value}\n`);
  } else if ('userPath' in place) {
    value = `../${place.userPath}`;
    const file = join(xdg, place.userPath);
    dir = dirname(file);
    write(file, fakePluginSource());
    write(b.configFile, `version: 4\nbacklog:\n  provider: ${value}\n`);
    if (repoConfig !== undefined) write(b.repoConfigFile, repoConfig);
  } else {
    dir = join(b.repo, 'node_modules', place.package);
    value = place.package;
    installPackage(dir, place.package, fakePluginSource());
    write(b.repoConfigFile, repoConfig ?? `version: 4\nbacklog:\n  provider: '${value}'\n`);
  }
  writeFileSync(join(dir, 'fake-plugin.json'), JSON.stringify(fake));
  const logFile = join(dir, 'fake-plugin.log');
  const log = (): LogEntry[] => existsSync(logFile)
    ? readFileSync(logFile, 'utf8').split('\n').filter((line) => line !== '').map((line) => JSON.parse(line))
    : [];
  return {
    ...b,
    value,
    dir,
    log,
    methods: () => log().filter((entry) => entry.event === 'call').map((entry) => entry.method!),
    state: () => JSON.parse(readFileSync(join(dir, 'fake-plugin.json'), 'utf8')),
    as: (login, ...args) => {
      const given: (string | EnvChanges)[] = args;
      const last = given.at(-1);
      const changes: EnvChanges = typeof last === 'object' ? last : {};
      const words = given.filter((arg): arg is string => typeof arg === 'string');
      return runLets(['backlog', ...words], { cwd: b.repo, env: { XDG_CONFIG_HOME: xdg, LETS_FAKE_LOGIN: login, ...changes } });
    },
  };
}

/** Writes an import-only package called `name` into `dir`, whose entry holds `source`. */
export function installPackage(dir: string, name: string, source: string): void {
  write(join(dir, 'package.json'), JSON.stringify({ name, type: 'module', exports: { '.': { import: './index.js' } } }));
  write(join(dir, 'index.js'), source);
}

/**
 * A test repository whose lets config names `.lets/<file>`, which holds
 * `source` as it is. For a plugin module the fake cannot be, such as one
 * with no default export.
 */
export function withModule(t: TestContext, source: string, file = 'plugin.mjs'): Backlog & { value: string } {
  const b = backlog(t, []);
  const value = `./${file}`;
  write(join(dirname(b.repoConfigFile), file), source);
  write(b.repoConfigFile, `version: 4\nbacklog:\n  provider: ${value}\n`);
  return { ...b, value };
}

/** A candidate, free and Todo, with `partial` on top. */
export function candidate(key: string, partial: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    key, label: key, title: `issue ${key}`, url: `https://jira.example/${key}`,
    kind: 'Story', priority: 'Should', size: 'S', status: 'Todo',
    free: true, mine: false, blockers: null, created: '2026-01-01T00:00:00Z',
    ...partial,
  };
}

/** An open item with no fields set, with `partial` on top. */
export function item(key: string, partial: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    key, label: key, title: `issue ${key}`, body: '', url: `https://jira.example/${key}`, state: 'OPEN',
    kind: null, priority: null, size: null, status: null,
    assignees: [], blockedBy: [], parent: null, subIssues: [], reference: `Refs ${key}`,
    ...partial,
  };
}
