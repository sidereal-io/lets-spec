// Backlog provider settings: the values a backlog provider declares, with
// their types and defaults, that the lets config overrides under
// backlog.<name>, one key at a time. Their types, and the comments that
// explain them, live in the declaration file a plugin is written against,
// so the GitHub provider and a plugin keep one contract.
import type { SettingDeclaration } from '../../types/backlog-provider.d.ts';

export type { SettingDeclaration, Settings, SettingType } from '../../types/backlog-provider.d.ts';

// The settings a backlog provider declares, by key, in the order it
// declares them.
export type Declared = Record<string, SettingDeclaration>;
