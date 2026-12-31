// The lets config: the user's lets config, merged with the repository's
// lets config, .lets/config.yaml at the repository root, whose values win.
// It holds the chain, the resolvers lets asks, in order, the guidance for
// each step's sessions, and the settings of lets go and lets backlog.
// People write both files by hand, and lets is the only reader. Keys this
// lets does not know are ignored, so a later lets can add one beside them.
import { join } from 'node:path';
import { parse } from 'yaml';
import { configDir } from '../config-dir.ts';
import type { Deps, Io } from '../io.ts';
import { findRepoRoot } from './git.ts';
import { UsageError } from '../resolvers/kit/errors.ts';
import { GUIDANCE_KEY_NAMES, GUIDANCE_KEYS, INTENTS } from './intents.ts';
import type { Intent } from './intents.ts';

export const CONFIG_VERSION = 5;
// The resolvers built into lets, by the names the chain lists them under.
export const RESOLVER_NAMES = ['t3', 'cli', 'subagent'] as const;
export type ResolverName = (typeof RESOLVER_NAMES)[number];
// The question modes go.questions may set for lets-go.
export const QUESTION_MODES = ['ask', 'auto'] as const;
export type QuestionMode = (typeof QUESTION_MODES)[number];

// The file's shape, with the keys this lets does not know dropped. delegate
// is {} when the file has none. Each resolver is one of RESOLVER_NAMES. The
// guidance keys are as the user wrote them: only lets delegate step
// instructions reads them, so a bad entry never stops a run.
export type Config = {
  version: typeof CONFIG_VERSION;
  delegate: { resolvers?: ResolverName[] } & Record<string, unknown>;
};

export type ConfigDeps = { env: Deps['env']; io: Io };

// config.yaml in the lets config folder.
export function configPath({ env, io }: ConfigDeps): string {
  return join(configDir(env, io.homedir()), 'config.yaml');
}

// The repository's lets config, under the repository root.
export const REPO_CONFIG_PATH = '.lets/config.yaml';

// The lets config in effect where cwd is: the user's lets config, merged
// with the repository's lets config when cwd is in a Git repository whose
// root holds one. Each file is checked whole first, with parseDocument.
// Throws a UsageError that names the file when one cannot be read or is
// not a valid document.
export async function readLetsConfig(deps: ConfigDeps & { cwd: string }): Promise<LetsConfig> {
  const userPath = configPath(deps);
  const root = await findRepoRoot(deps.cwd, deps.io);
  const repoPath = root === null ? null : join(root, REPO_CONFIG_PATH);
  const read = (path: string | null): Record<string, unknown> | null => {
    if (path === null) return null;
    let text: string | null;
    try {
      text = deps.io.readFile(path);
    } catch (error) {
      // A file that exists but cannot be read, such as a folder or one
      // without read permission, is never taken for absence.
      throw new UsageError(`${path}: cannot be read: ${(error as Error).message}.`);
    }
    return text === null ? null : parseDocument(text, path);
  };
  const user = read(userPath);
  const repo = read(repoPath);
  return mergeDocuments({ path: userPath, document: user }, { path: repoPath ?? join(deps.cwd, REPO_CONFIG_PATH), document: repo });
}

// The delegate config in effect where cwd is, or null when there is
// neither file, the guidance of every role, and the file each value came
// from. Throws a UsageError that names the file and the bad value when
// either file, or the delegate or team section in effect, is not valid.
export async function readConfig(deps: ConfigDeps & { cwd: string }): Promise<{ config: Config | null; team: Team; fileOf: FileOf }> {
  const { document, fileOf, fileAt } = await readLetsConfig(deps);
  return { config: document === null ? null : checkConfig(document, fileOf), team: teamOf(document, fileAt), fileOf };
}

// The document in text, read from path, with every key as written. Throws a
// UsageError that names the file when it is not YAML, not a mapping, or not
// version 5. Each command group checks only its own section of it.
export function parseDocument(text: string, path: string): Record<string, unknown> {
  const fail = (message: string) => new UsageError(`${path}: ${message}.`);
  let value: unknown;
  try {
    value = parse(text);
  } catch (error) {
    throw fail(`is not YAML: ${(error as Error).message.split('\n')[0].replace(/:$/, '')}`);
  }
  if (!isObject(value)) throw fail(`must be a mapping with version, got ${show(value)}`);
  if (value.version !== CONFIG_VERSION) throw fail(`version must be ${CONFIG_VERSION}, got ${show(value.version)}`);
  return value;
}

// The delegate section of a document parseDocument checked, or of the two
// files merged. Throws a UsageError that names the file fileOf gives for the
// bad key, and the bad value.
export function checkConfig(value: Record<string, unknown>, fileOf: FileOf): Config {
  const fail = (key: string, message: string) => new UsageError(`${fileOf(key)}: ${message}.`);
  const delegate = value.delegate ?? {};
  if (!isObject(delegate)) throw fail('delegate', `delegate must be a mapping, got ${show(delegate)}`);
  const config: Config = { version: CONFIG_VERSION, delegate: {} };
  const { resolvers } = delegate;
  if (resolvers !== undefined && resolvers !== null) {
    if (!Array.isArray(resolvers)) throw fail('delegate.resolvers', `delegate.resolvers must be a list, got ${show(resolvers)}`);
    resolvers.forEach((entry: unknown, i: number) => {
      if (!(RESOLVER_NAMES as readonly unknown[]).includes(entry)) throw fail('delegate.resolvers', `delegate.resolvers[${i}] must be t3, cli or subagent, got ${show(entry)}`);
    });
    config.delegate.resolvers = resolvers;
  }
  for (const key of GUIDANCE_KEY_NAMES) {
    if (delegate[key] !== undefined) config.delegate[key] = delegate[key];
  }
  return config;
}

// The guidance for an intent, from delegate.<key>.guidance, where
// GUIDANCE_KEYS gives the key for the intent, or null when there
// is no config or any level is missing. Throws a UsageError that names the
// file fileOf gives for the dotted key, and the key, when a level has the
// wrong type. Other keys' entries are not checked.
export function guidanceFor(config: Config | null, intent: Intent, fileOf: FileOf): string | null {
  const fail = (key: string, expected: string, value: unknown) =>
    new UsageError(`${fileOf(key)}: ${key} must be ${expected}, got ${JSON.stringify(value) ?? String(value)}.`);
  const key = GUIDANCE_KEYS[intent];
  const entry = config?.delegate[key];
  if (entry === undefined || entry === null) return null;
  if (!isObject(entry)) throw fail(`delegate.${key}`, 'a mapping', entry);
  const { guidance } = entry;
  if (guidance === undefined || guidance === null) return null;
  if (typeof guidance !== 'string') throw fail(`delegate.${key}.guidance`, 'a string', guidance);
  return guidance;
}

// Where the text that applies to a role comes from: the role's own entry,
// team.roles.<role>, or team.default, or nowhere.
export const TEXT_SOURCES = ['role', 'default', 'none'] as const;
export type TextSource = (typeof TEXT_SOURCES)[number];

// The guidance that applies to one role, in the order lets go team prints
// it. A text is null exactly when its source is none. A text that is not
// null is as the operator wrote it.
export type RoleGuidance = {
  selection: string | null;
  selectionSource: TextSource;
  instructions: string | null;
  instructionsSource: TextSource;
};

// The guidance of every role, in the order of INTENTS.
export type Team = Record<Intent, RoleGuidance>;

// The guidance that applies to each role, from the team section of the
// merged document, or of null when there is neither file.
//
// Post: each of the two texts is found on its own: the role's text, else
// the text of team.default, else none. Two texts are never joined. A null
// key, and a text of only white space, count as no text. Keys lets does not
// know are ignored, but for a key of team.roles. Errors: a UsageError that
// names the file fileAt gives for the key, the key and the bad value, when
// team, team.default, team.roles or any role's entry is not a mapping, when
// a selection or instructions is not a string, or when a key of team.roles
// is no role; that last message also names the seven roles. The whole
// section is checked, whichever role the caller needs.
export function teamOf(document: Record<string, unknown> | null, fileAt: FileAt): Team {
  const fail = (path: string[], message: string) => new UsageError(`${fileAt(path)}: ${path.join('.')} ${message}.`);
  // The mapping value at path, or {} when it is absent or null.
  const mappingAt = (path: string[], value: unknown): Record<string, unknown> => {
    if (value === undefined || value === null) return {};
    if (!isMapping(value)) throw fail(path, `must be a mapping, got ${show(value)}`);
    return value;
  };
  // The two texts of the entry at path, each null when nobody wrote it.
  const textsAt = (path: string[], value: unknown) => {
    const entry = mappingAt(path, value);
    const text = (kind: 'selection' | 'instructions'): string | null => {
      const held = entry[kind] ?? null;
      if (held !== null && typeof held !== 'string') throw fail([...path, kind], `must be a string, got ${show(held)}`);
      return held === null || held.trim() === '' ? null : held;
    };
    return { selection: text('selection'), instructions: text('instructions') };
  };

  const team = mappingAt(['team'], document?.team);
  const base = textsAt(['team', 'default'], team.default);
  const roles = mappingAt(['team', 'roles'], team.roles);
  for (const key of Object.keys(roles)) {
    if (!(INTENTS as readonly string[]).includes(key)) throw fail(['team', 'roles', key], `is not a role: the roles are ${INTENTS.join(', ')}`);
  }
  const sourceOf = (own: string | null, shared: string | null): TextSource => {
    if (own !== null) return 'role';
    return shared === null ? 'none' : 'default';
  };
  return Object.fromEntries(INTENTS.map((role): [Intent, RoleGuidance] => {
    const own = textsAt(['team', 'roles', role], roles[role]);
    return [role, {
      selection: own.selection ?? base.selection,
      selectionSource: sourceOf(own.selection, base.selection),
      instructions: own.instructions ?? base.instructions,
      instructionsSource: sourceOf(own.instructions, base.instructions),
    }];
  })) as Team;
}

// The default question mode, from go.questions in a document parseDocument
// checked, or null when go or go.questions is missing or null. Throws a
// UsageError that names the file fileOf gives for the key, and the key,
// when either has the wrong type or value. Other keys under go are not
// checked.
export function questionModeFor(document: Record<string, unknown>, fileOf: FileOf): QuestionMode | null {
  const fail = (key: string, expected: string, value: unknown) => new UsageError(`${fileOf(key)}: ${key} must be ${expected}, got ${show(value)}.`);
  const { go } = document;
  if (go === undefined || go === null) return null;
  if (!isObject(go)) throw fail('go', 'a mapping', go);
  const { questions } = go;
  if (questions === undefined || questions === null) return null;
  if (!(QUESTION_MODES as readonly unknown[]).includes(questions)) throw fail('go.questions', QUESTION_MODES.join(' or '), questions);
  return questions as QuestionMode;
}

// One lets config file: where it is, and its document, as parseDocument
// checked it, or null when there is no file.
export type ConfigSource = { path: string; document: Record<string, unknown> | null };

// The path of the file that holds the value in effect at a dotted key, such
// as delegate.resolvers.
export type FileOf = (key: string) => string;

// The path of the file that holds the value in effect at a key given as
// its parts, such as ['backlog', 'jira', 'legacy.flag'], so a key that
// holds a dot is traced as it is written.
export type FileAt = (path: readonly string[]) => string;

// The lets config in effect: the two files merged, or null when there is
// neither, and the file each value came from.
export type LetsConfig = { document: Record<string, unknown> | null; fileOf: FileOf; fileAt: FileAt };

// The user's lets config and the repository's, merged leaf by leaf, the
// repository's value winning. Where both hold a mapping at a key, the two
// merge key by key. Any other repository value replaces the user's whole.
// A repository key that is null counts as absent. fileAt answers the file
// that set the value in effect at the key, a mapping or any other value,
// or at the nearest key above it that is not a mapping. It answers the
// user's path for a key neither file sets. fileOf does the same for a
// dotted key, split at each dot.
export function mergeDocuments(user: ConfigSource, repo: ConfigSource): LetsConfig {
  // Each key the repository's lets config set, and those whose value it
  // set whole, so every key below them is its too. A key is recorded as
  // its parts, encoded with JSON.stringify, so the key "legacy.flag" and
  // the key flag under legacy stay apart.
  const fromRepo = new Set<string>();
  const wholeFromRepo = new Set<string>();
  const id = (path: readonly string[]) => JSON.stringify(path);
  // over: the repository's mappings being merged, so a YAML alias that
  // holds itself is taken whole, not merged again.
  const merge = (base: Record<string, unknown>, over: Record<string, unknown>, prefix: readonly string[], open: Set<object>) => {
    const out: Record<string, unknown> = {};
    const set = (key: string, value: unknown) => Object.defineProperty(out, key, { value, enumerable: true, writable: true, configurable: true });
    for (const [key, value] of Object.entries(base)) set(key, value);
    for (const [key, value] of Object.entries(over)) {
      if (value === null || value === undefined) continue;
      const at = [...prefix, key];
      fromRepo.add(id(at));
      const mine = Object.hasOwn(base, key) ? base[key] : undefined;
      if (isMapping(value) && isMapping(mine) && !open.has(value)) {
        set(key, merge(mine, value, at, new Set(open).add(value)));
      } else {
        set(key, value);
        wholeFromRepo.add(id(at));
      }
    }
    return out;
  };
  const document = user.document === null && repo.document === null
    ? null
    : merge(user.document ?? {}, repo.document ?? {}, [], new Set(repo.document === null ? [] : [repo.document]));
  const fileAt: FileAt = (path) => {
    let node: unknown = document;
    const at: string[] = [];
    let underRepo = false;
    for (const part of path) {
      if (!isMapping(node) || !Object.hasOwn(node, part)) return user.path;
      at.push(part);
      node = node[part];
      underRepo ||= wholeFromRepo.has(id(at));
      if (!isMapping(node)) break;
    }
    return underRepo || fromRepo.has(id(at)) ? repo.path : user.path;
  };
  const fileOf: FileOf = (key) => fileAt(key.split('.'));
  return { document, fileOf, fileAt };
}

function show(value: unknown): string {
  return JSON.stringify(value) ?? String(value);
}

// Whether value is a mapping as YAML parses one: a plain object. A value
// that YAML builds from a tag, such as a Date from !!timestamp, a Map from
// !!omap or a Set from !!set, is an object but no mapping, so the merge
// takes it whole and a check that wants a mapping refuses it.
export function isMapping(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
