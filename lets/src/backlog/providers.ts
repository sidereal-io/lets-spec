// The backlog providers this release ships, by the name backlog.provider
// in the lets config gives. Each builds its adapter. One place lists them;
// commands.ts takes the list through its arguments, so tests add a fake.
import type { Io } from '../io.ts';
import type { Adapter } from './adapter.ts';
import { compareGithubKeys, createGithub, parseGithubKey } from './github.ts';
import type { Declared, Settings } from './settings.ts';

export type Provider = {
  // What the help text says the backlog is.
  description: string;
  // The key and label text names, when it is one of this backlog provider's
  // keys, or null. Decides from the text alone, with no backend call.
  parseKey(text: string): { key: string; label: string } | null;
  // Orders two of its keys, from the keys alone: negative when a comes
  // first, positive when b does, zero only for the same key. lets orders
  // keys only through it.
  compareKeys(a: string, b: string): number;
  // The settings it declares, by key, in order. {} when it declares none.
  settings: Declared;
  // The adapter. It may read the backend, such as to find the backlog.
  // settings holds the settings in effect: every key settings declares,
  // and no other.
  create(io: Pick<Io, 'execFile'>, cwd: string, settings: Settings): Promise<Adapter>;
};

export type Providers = Record<string, Provider>;

export const PROVIDERS: Providers = {
  github: {
    description: 'the backlog is the one open GitHub Project linked to this repository, and lets calls gh',
    parseKey: parseGithubKey,
    compareKeys: compareGithubKeys,
    // No settings yet: every key under backlog.github is unknown.
    settings: {},
    create: createGithub,
  },
};
