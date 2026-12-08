// Backlog provider settings: the values a backlog provider declares, with
// their types and defaults, that the lets config overrides under
// backlog.<name>, one key at a time. Their types, and the comments that
// explain them, live in the declaration file a plugin is written against,
// so the GitHub provider and a plugin keep one contract.
import type { SettingDeclaration, Settings, SettingType } from '../../types/backlog-provider.d.ts';
import type { FileAt } from '../delegate/config.ts';
import { BacklogError } from './adapter.ts';

export type { SettingDeclaration, Settings, SettingType } from '../../types/backlog-provider.d.ts';

// The settings a backlog provider declares, by key, in the order it
// declares them.
export type Declared = Record<string, SettingDeclaration>;

export const SETTING_TYPES: readonly SettingType[] = ['string', 'boolean', 'integer', 'secret'];

// A plugin's name, where its settings live under backlog. A setting's key.
// An environment variable's name, for a secret's default and its value.
const NAME = /^[a-z][a-z0-9-]*$/;
const KEY = /^[a-z][a-z0-9_-]*$/;
export const VARIABLE = /^[A-Za-z_][A-Za-z0-9_]*$/;

// The name lets keeps for backlog.provider, which no plugin may take.
const PROVIDER_KEY = 'provider';

// A value as a message quotes it.
function quote(value: unknown): string {
  try {
    return JSON.stringify(value) ?? String(value);
  } catch {
    return String(value);
  }
}

function isMapping(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

// Whether value has the type a setting declares. A secret's value is the
// name of an environment variable.
export function hasType(type: SettingType, value: unknown): boolean {
  switch (type) {
    case 'string': return typeof value === 'string';
    case 'boolean': return typeof value === 'boolean';
    case 'integer': return Number.isSafeInteger(value);
    case 'secret': return typeof value === 'string' && VARIABLE.test(value);
  }
}

// What a value of each type must be, for a message.
export const TYPE_RULE: Record<SettingType, string> = {
  string: 'a string',
  boolean: 'true or false',
  integer: 'an integer from -(2^53 - 1) to 2^53 - 1',
  secret: 'the name of an environment variable, such as JIRA_TOKEN',
};

// A plugin's settings declaration: section, the name under backlog that
// holds its settings, or null when it declares no name, and settings, each
// declaration built anew from its type and default.
export type PluginSettings = { section: string | null; settings: Declared };

// Checks the name and settings fields of a plugin's default export, plugin,
// and builds the declaration anew. label names the module; shipped holds
// the names of the backlog providers this release ships. When the export
// has no settings field, it reads nothing, name included, so a plugin
// written for an earlier release keeps working whatever its name holds.
// Throws unknown-backlog-provider, naming the module and the field or key.
export function checkDeclared(plugin: Record<string, unknown>, label: string, shipped: readonly string[]): PluginSettings {
  const fail = (fault: string) => new BacklogError('unknown-backlog-provider', `${label}: ${fault}.`);
  const declared = plugin.settings;
  if (declared === undefined) return { section: null, settings: {} };
  if (!isMapping(declared)) throw fail(`settings must be a mapping from each setting's key to its declaration, got ${quote(declared)}`);
  const settings: Declared = {};
  for (const key of Object.keys(declared)) {
    if (!KEY.test(key)) throw fail(`settings declares the key ${quote(key)}, and a key must start with a lowercase letter and hold only lowercase letters, digits, _ and -`);
    const declaration = declared[key];
    const at = `settings.${key}`;
    if (!isMapping(declaration)) throw fail(`${at} must be a declaration, { type, default? }, got ${quote(declaration)}`);
    const { type } = declaration;
    if (!(SETTING_TYPES as readonly unknown[]).includes(type)) throw fail(`${at}.type must be ${SETTING_TYPES.join(', ')}, got ${quote(type)}`);
    const fallback = declaration.default;
    if (fallback === undefined) {
      Object.defineProperty(settings, key, { value: { type }, enumerable: true, writable: true, configurable: true });
      continue;
    }
    if (!hasType(type as SettingType, fallback)) throw fail(`${at}.default must be ${TYPE_RULE[type as SettingType]}, as its type ${type} says, got ${quote(fallback)}`);
    Object.defineProperty(settings, key, { value: { type, default: fallback }, enumerable: true, writable: true, configurable: true });
  }
  const { name } = plugin;
  if (name === undefined) {
    if (Object.keys(settings).length > 0) throw fail('settings declares at least one setting, so the default export must give a name, such as jira, under which backlog.<name> in the lets config holds them');
    return { section: null, settings };
  }
  if (typeof name !== 'string' || !NAME.test(name)) throw fail(`name must start with a lowercase letter and hold only lowercase letters, digits and -, got ${quote(name)}`);
  if (shipped.includes(name)) throw fail(`name is ${quote(name)}, the name of a backlog provider this release ships, which a plugin cannot take`);
  if (name === PROVIDER_KEY) throw fail(`name is ${quote(name)}, which backlog.provider uses, so a plugin cannot take it`);
  return { section: name, settings };
}

// What resolveSettings reads: section, the name under backlog that holds
// the backlog provider's settings, or null when it has none; declared,
// what it declares; the lets config in effect, its merged document and
// the file behind each key; and lets's environment, where each secret's
// variable is read.
export type SettingsInput = {
  section: string | null;
  declared: Declared;
  document: Record<string, unknown> | null;
  fileAt: FileAt;
  env: Record<string, string | undefined>;
};

// A secret value lets passed to create, and the name of the environment
// variable that held it, for redact.
export type Secret = { value: string; variable: string };

// A fault in the settings: the dotted key, such as backlog.jira.url, and
// a message that names the key, the rule it breaks, and the file that set
// the value, when a file did.
export type SettingFault = { key: string; message: string };

// One setting as lets backlog settings shows it: its key, without
// backlog.<name>. before it; its type; its value in effect, as the file
// holds it, or the default, or null; and from, default or the path of the
// file that set it. A secret's value is its variable's name, and set says
// whether that variable is set; its value is never shown.
export type SettingEntry = { key: string; type: SettingType; value: unknown; from: string; set?: boolean };

// The settings in effect. entries is what lets backlog settings prints, in
// declaration order. values is the object create receives: every declared
// key that has a value, and no other, frozen. faults lists each wrong
// type, unset required setting, unset secret variable and section that is
// not a mapping, in the order the backlog provider declares its settings.
// secrets pairs each secret value in values with its variable. unknown
// lists a fault for each key under backlog.<section> the provider does not
// declare, in the order the lets config holds them, and for a section that
// is not a mapping when the provider declares no settings: only settings
// --check reports them.
export type Resolved = { entries: SettingEntry[]; values: Settings; faults: SettingFault[]; secrets: Secret[]; unknown: SettingFault[] };

// The settings in effect for the backlog provider, from backlog.<section>
// in the lets config in effect. A value a file sets, that is not null,
// wins over the default. A null backlog.<section>, or a null key under it,
// counts as unset. When backlog.<section> is neither null nor a mapping,
// and the provider declares a setting, every setting counts as unset, and
// the section gives the one fault, in place of any fault of its settings.
// A secret's value, set or default, names an environment variable, and
// values holds that variable's value. Keys the backlog provider does not
// declare go in unknown; other providers' sections are ignored. Pure: it
// throws nothing.
export function resolveSettings({ section, declared, document, fileAt, env }: SettingsInput): Resolved {
  const entries: SettingEntry[] = [];
  const values: Settings = {};
  const faults: SettingFault[] = [];
  const secrets: Secret[] = [];
  const unknown: SettingFault[] = [];
  const done = (): Resolved => ({ entries, values: Object.freeze(values), faults, secrets, unknown });
  if (section === null) return done();
  const prefix = `backlog.${section}`;
  const raw = sectionOf(document, section);
  const keys = Object.keys(declared);
  const sectionBad = raw !== null && !isMapping(raw) && keys.length > 0;
  if (sectionBad) {
    faults.push({ key: prefix, message: `${fileAt(['backlog', section])}: ${prefix} must be a mapping that holds the ${section} backlog provider's settings, got ${describe(raw)}.` });
  }
  if (raw !== null && !isMapping(raw) && keys.length === 0) {
    unknown.push({ key: prefix, message: `${fileAt(['backlog', section])}: ${prefix} is not a mapping, and the ${section} backlog provider declares no settings.` });
  }
  const held = isMapping(raw) ? raw : {};
  for (const key of Object.keys(held)) {
    if (Object.hasOwn(declared, key) || !isSet(held, key)) continue;
    unknown.push({ key: `${prefix}.${key}`, message: `${fileAt(['backlog', section, key])}: ${prefix}.${key} is set, and the ${section} backlog provider declares no such setting.` });
  }
  const fault = (key: string, message: string) => {
    if (!sectionBad) faults.push({ key, message });
  };
  const keep = (key: string, value: string | boolean | number) => Object.defineProperty(values, key, { value, enumerable: true });
  for (const key of keys) {
    const { type, default: fallback } = declared[key];
    const at = `${prefix}.${key}`;
    const set = isSet(held, key);
    const value = set ? held[key] : fallback;
    const file = set ? fileAt(['backlog', section, key]) : null;
    const from = file ?? 'default';
    if (value === undefined) {
      fault(at, `${at} is required: the ${section} backlog provider declares no default for it, and no lets config file sets it.`);
      entries.push({ key, type, value: null, from, ...(type === 'secret' ? { set: false } : {}) });
      continue;
    }
    if (!hasType(type, value)) {
      fault(at, wrongType(from, at, section, type, value));
      entries.push({ key, type, value: type === 'secret' ? null : shown(value), from, ...(type === 'secret' ? { set: false } : {}) });
      continue;
    }
    if (type !== 'secret') {
      keep(key, value as string | boolean | number);
      entries.push({ key, type, value, from });
      continue;
    }
    const variable = value as string;
    const secret = variableValue(env, variable);
    entries.push({ key, type, value: variable, from, set: secret !== null });
    if (secret === null) {
      const where = file === null ? `${at}, by its default,` : `${file}: ${at}`;
      fault(at, `${where} names the environment variable ${variable}, which is unset or empty.`);
      continue;
    }
    secrets.push({ value: secret, variable });
    keep(key, secret);
  }
  return done();
}

// A value of the wrong type as lets backlog settings shows it: as the file
// holds it, or null for a mapping, a list or a number that is not finite,
// which JSON cannot always write.
function shown(value: unknown): unknown {
  if (typeof value === 'string' || typeof value === 'boolean') return value;
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  return null;
}

// The fault message for a value of the wrong type, set in file. A secret's
// value is never quoted: it may be the secret itself, pasted.
function wrongType(file: string, at: string, section: string, type: SettingType, value: unknown): string {
  if (type === 'secret') return `${file}: ${at} must name an environment variable, such as JIRA_TOKEN, and its value does not; lets does not show the value, which may be the secret itself.`;
  return `${file}: ${at} must be ${TYPE_RULE[type]}, as the ${section} backlog provider declares it ${type}, got ${describe(value)}.`;
}

// A value as a fault names it: a string, a number or a boolean quoted, a
// number that is not finite in YAML's form, and a mapping or a list by
// what it is, since YAML lets such a value hold itself.
export function describe(value: unknown): string {
  if (typeof value === 'number' && !Number.isFinite(value)) return Number.isNaN(value) ? '.nan' : value > 0 ? '.inf' : '-.inf';
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') return JSON.stringify(value);
  if (Array.isArray(value)) return 'a list';
  if (isMapping(value)) return 'a mapping';
  return 'a value of another kind';
}

// The value at backlog.<section>, or null when backlog or the section is
// absent or null.
function sectionOf(document: Record<string, unknown> | null, section: string): unknown {
  const backlog = document?.backlog;
  if (!isMapping(backlog) || !Object.hasOwn(backlog, section)) return null;
  return backlog[section] ?? null;
}

// The value of the environment variable named, or null when it is unset:
// absent, empty, or answered only through inheritance, as process.env
// answers constructor with a function.
function variableValue(env: Record<string, string | undefined>, variable: string): string | null {
  if (!Object.hasOwn(env, variable)) return null;
  const value = env[variable];
  return typeof value === 'string' && value !== '' ? value : null;
}

// Whether a file sets key in held, to a value that is not null.
function isSet(held: Record<string, unknown>, key: string): boolean {
  return Object.hasOwn(held, key) && held[key] !== null && held[key] !== undefined;
}

// The error each command that builds the adapter fails with, and settings
// --check, when faults is not empty.
export function settingsError(section: string, faults: SettingFault[]): BacklogError {
  const count = faults.length === 1 ? 'a fault' : `${faults.length} faults`;
  const message = `The settings of the ${section} backlog provider have ${count}: ${faults.map((fault) => fault.message).join(' ')}`;
  return new BacklogError('bad-backlog-settings', message, { faults: faults.map(({ key, message }) => ({ key, message })) });
}

// message, with each secret value replaced by its variable's name in angle
// brackets, such as <JIRA_TOKEN>. Each secret is found in several forms:
// as written, and as JSON.stringify escapes it, without the quotes; and,
// for a value that holds a line break, each line that is not empty, in
// both forms, since lets keeps only the first line of some errors. Every
// match of every form is found in message as given; matches that overlap
// or touch merge into one span, which is replaced once, with the name of
// each secret matched in it, in the order those matches start. So no part
// of any secret is left. For the message of a failure only: a key, a
// cursor or a result field is never redacted.
export function redact(message: string, secrets: readonly Secret[]): string {
  type Match = { start: number; end: number; variable: string };
  const matches: Match[] = [];
  for (const { value, variable } of secrets) {
    for (const form of formsOf(value)) {
      for (let at = message.indexOf(form); at !== -1; at = message.indexOf(form, at + 1)) {
        matches.push({ start: at, end: at + form.length, variable });
      }
    }
  }
  if (matches.length === 0) return message;
  matches.sort((a, b) => a.start - b.start || a.end - b.end);
  let out = '';
  let done = 0;
  for (let i = 0; i < matches.length;) {
    const { start } = matches[i];
    let { end } = matches[i];
    const names: string[] = [];
    for (; i < matches.length && matches[i].start <= end; i++) {
      end = Math.max(end, matches[i].end);
      if (!names.includes(matches[i].variable)) names.push(matches[i].variable);
    }
    out += message.slice(done, start) + names.map((name) => `<${name}>`).join('');
    done = end;
  }
  return out + message.slice(done);
}

// The forms in which a secret value can reach a message, none empty.
function formsOf(value: string): string[] {
  const escaped = (text: string) => JSON.stringify(text).slice(1, -1);
  const parts = [value, ...value.split(/\r\n|\r|\n/).filter((line) => line !== '' && line !== value)];
  const forms = parts.flatMap((part) => [part, escaped(part)]).filter((form) => form !== '');
  return [...new Set(forms)];
}
