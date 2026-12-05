// The backlog adapter: the primitives another backend would do differently,
// and no more. Its types, and the comments that explain them, live in the
// declaration file a backlog provider plugin is written against, so the
// GitHub adapter and a plugin keep one contract.
export type {
  Adapter,
  Backlog,
  Candidate,
  Claim,
  CreatePart,
  Field,
  Item,
  Named,
  NewIssue,
  Ref,
  Related,
  Status,
  Thread,
  ThreadComment,
} from '../../types/backlog-provider.d.ts';

// Inside lets, an adapter's read that fails throws BacklogError, and a write
// that fails throws WriteFailed, so policy.ts tells them apart. The GitHub
// adapter throws them itself; plugin.ts turns what a plugin throws into
// them.

// The backlog cannot answer. code is what lets backlog prints as error.
// unsupported: the backlog provider lacks a method the command needs. lets
// alone decides it, from a missing method; a plugin cannot throw it.
export type ErrorCode = 'no-backlog' | 'several-backlogs' | 'backend-failed' | 'not-found' | 'unknown-backlog-provider' | 'unsupported';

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
