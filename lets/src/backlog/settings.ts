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
// what it declares; and the lets config in effect, its merged document and
// the file behind each key.
export type SettingsInput = {
  section: string | null;
  declared: Declared;
  document: Record<string, unknown> | null;
  fileAt: FileAt;
};

// The settings in effect. values is the object create receives: every
// declared key, and no other, frozen.
export type Resolved = { values: Settings };

// The settings in effect for the backlog provider, from backlog.<section>
// in the lets config in effect. A value a file sets, that is not null,
// wins over the default. A null backlog.<section>, or a null key under it,
// counts as unset. Keys the backlog provider does not declare, and other
// providers' sections, are ignored. Pure: it throws nothing.
export function resolveSettings({ section, declared, document }: SettingsInput): Resolved {
  const held = section === null ? {} : sectionOf(document, section);
  const values: Settings = {};
  for (const [key, declaration] of Object.entries(declared)) {
    const value = isSet(held, key) ? held[key] : declaration.default;
    if (value !== undefined) Object.defineProperty(values, key, { value, enumerable: true });
  }
  return { values: Object.freeze(values) };
}

// The mapping at backlog.<section>, or {} when backlog or the section is
// absent or null.
function sectionOf(document: Record<string, unknown> | null, section: string): Record<string, unknown> {
  const backlog = document?.backlog;
  if (!isMapping(backlog) || !Object.hasOwn(backlog, section)) return {};
  const held = backlog[section];
  return isMapping(held) ? held : {};
}

// Whether a file sets key in held, to a value that is not null.
function isSet(held: Record<string, unknown>, key: string): boolean {
  return Object.hasOwn(held, key) && held[key] !== null && held[key] !== undefined;
}
