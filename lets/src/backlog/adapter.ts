// The backlog adapter: the primitives another backend would do differently,
// and no more. Its types, and the comments that explain them, live in the
// declaration file a backlog provider plugin is written against, so the
// GitHub adapter and a plugin keep one contract.
import type { Adapter as PluginAdapter, Parent } from '../../types/backlog-provider.d.ts';

export type {
  Backlog,
  Candidate,
  Claim,
  CreatePart,
  Field,
  Item,
  ListedIssue,
  Named,
  NewIssue,
  Parent,
  Ref,
  Related,
  Status,
  Thread,
  ThreadComment,
} from '../../types/backlog-provider.d.ts';

// The adapter inside lets: the plugin contract's, and one method the
// contract does not declare. listUnmarked lists the open issues that look
// like discovery parents written before the mark, and lack it. Only the
// GitHub adapter has it: no plugin has older parents, so plugin.ts never
// builds it, and lets backlog unmarked gives a plugin "unmarked": [].
export type Adapter = PluginAdapter & {
  listUnmarked?(): Promise<Parent[]>;
};

// Inside lets, an adapter's read that fails throws BacklogError, and a write
// that fails throws WriteFailed, so policy.ts tells them apart. The GitHub
// adapter throws them itself; plugin.ts turns what a plugin throws into
// them.

// The backlog cannot answer. code is what lets backlog prints as error.
// unsupported: the backlog provider lacks a method the command needs. lets
// alone decides it, from a missing method; a plugin cannot throw it.
// bad-backlog-settings: a setting of the backlog provider in effect has the
// wrong type or is unset, and the error carries faults: [{ key, message }].
// lets alone decides it too.
export type ErrorCode = 'no-backlog' | 'several-backlogs' | 'backend-failed' | 'not-found' | 'unknown-backlog-provider' | 'unsupported' | 'bad-backlog-settings';

export class BacklogError extends Error {
  readonly code: ErrorCode;
  readonly extra: Record<string, unknown>;
  constructor(code: ErrorCode, message: string, extra: Record<string, unknown> = {}) {
    super(message);
    this.code = code;
    this.extra = extra;
  }
}

// A write failed, or timed out and may have happened. The message is the
// backend's own error.
export class WriteFailed extends Error {}
