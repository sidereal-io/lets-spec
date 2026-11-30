// The fixture for the black-box tests of a backlog provider file: a
// complete file whose commands run a stand-in program called tracker, and
// a repository whose lets config selects it. Not named *.test.ts, so node
// --test does not run it.
//
//   const f = fileBacklog(t, [{ args: ['list'], prefix: true, ...json({ items: [] }) }]);
//   const result = await f.b.lets('ready');
//   f.tracker.calls(), f.b.calls()   // tracker's calls, and gh's
import type { TestContext } from 'node:test';
import type { StandIn, StandInRow } from '../support/lets.ts';
import { type Backlog, type BacklogFiles, backlog } from './github.ts';

/** The stand-in program the default file's commands run. */
export const PROGRAM = 'tracker';

// Each field, mapped to the same name under prefix.
const same = (fields: string[], prefix = '') => Object.fromEntries(fields.map((field) => [field, `${prefix}${field}`]));

const RELATED = ['key', 'label', 'title', 'url'];

/**
 * A complete backlog provider file, as a value to change before `fileText`
 * writes it. Its key is a Jira key, such as `PROJ-12`, which is its own
 * label. Each command runs `tracker` with the primitive's verb first:
 *
 *   list-candidates  tracker list {blocked} {started}   → { items: [Candidate] }
 *   read-item        tracker item {key}                  → { found, item: Item }
 *   search-titles    tracker find {words}                → { issues: [Ref] }
 *   assignees        tracker assignees {key}             → { found, assignees }
 *   signed-in-login  tracker login                       → { login }
 *   claims           tracker claims {key}                → { found, claims: [Claim] }
 *   post-claim       tracker post-claim {key} {token}
 *   delete-claim     tracker delete-claim {key} {id}
 *   assign-self      tracker assign {key}
 *   unassign-self    tracker unassign {key}
 *   set-status       tracker status {key} {status}
 *   complete         tracker complete {key}              → { result, message }
 */
export function completeFile(): any {
  return {
    version: 1,
    description: 'a test backlog in tracker',
    key: { pattern: '[A-Z]+-[1-9][0-9]*', label: '{key}' },
    primitives: {
      'list-candidates': {
        command: [PROGRAM, 'list', '{blocked}', '{started}'],
        output: { list: 'items', each: same(['key', 'label', 'title', 'url', 'kind', 'priority', 'size', 'status', 'free', 'mine', 'blockers', 'created']) },
      },
      'read-item': {
        command: [PROGRAM, 'item', '{key}'],
        found: 'found',
        output: {
          ...same(['key', 'label', 'title', 'body', 'url', 'state', 'kind', 'priority', 'size', 'status', 'assignees'], 'item.'),
          blockedBy: { list: 'item.blockedBy', each: same([...RELATED, 'state']) },
          parent: { at: 'item.parent', as: same([...RELATED, 'body']) },
          subIssues: { list: 'item.subIssues', each: same([...RELATED, 'state']) },
        },
      },
      'search-titles': { command: [PROGRAM, 'find', '{words}'], output: { list: 'issues', each: same(['key', 'label', 'title']) } },
      assignees: { command: [PROGRAM, 'assignees', '{key}'], found: 'found', output: 'assignees' },
      'signed-in-login': { command: [PROGRAM, 'login'], output: 'login' },
      claims: { command: [PROGRAM, 'claims', '{key}'], found: 'found', output: { list: 'claims', each: same(['id', 'login', 'token']) } },
      'post-claim': { command: [PROGRAM, 'post-claim', '{key}', '{token}'] },
      'delete-claim': { command: [PROGRAM, 'delete-claim', '{key}', '{id}'] },
      'assign-self': { command: [PROGRAM, 'assign', '{key}'] },
      'unassign-self': { command: [PROGRAM, 'unassign', '{key}'] },
      'set-status': { command: [PROGRAM, 'status', '{key}', '{status}'] },
      complete: { command: [PROGRAM, 'complete', '{key}'], output: { result: 'result', message: 'message' } },
    },
  };
}

/**
 * The text of a backlog provider file: `completeFile()`, changed by
 * `change`, as JSON, which is YAML too.
 */
export function fileText(change: (file: any) => void = () => {}): string {
  const file = completeFile();
  change(file);
  return `${JSON.stringify(file, null, 2)}\n`;
}

/** A candidate as `tracker list` prints it: a free Todo Must story `PROJ-1`, with `partial` on top. */
export function candidate(partial: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    key: 'PROJ-1', label: 'PROJ-1', title: 'First', url: 'https://tracker.example/PROJ-1', kind: 'Story', priority: 'Must', size: 'S', status: 'Todo',
    free: true, mine: false, blockers: null, created: '2026-01-01T00:00:00Z', ...partial,
  };
}

/** An item as `tracker item` prints it under `item`: the open story `PROJ-12`, with `partial` on top. */
export function item(partial: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    key: 'PROJ-12', label: 'PROJ-12', title: 'Fix the typo', body: 'The body', url: 'https://tracker.example/PROJ-12', state: 'OPEN',
    kind: 'Story', priority: 'Must', size: 'S', status: 'Todo', assignees: [], blockedBy: [], parent: null, subIssues: [], ...partial,
  };
}

/** The repository's lets config that selects `.lets/<file>`. */
export const selectFile = (file = 'backlog.yaml') => `version: 4\nbacklog:\n  provider: config\n  file: ${file}\n`;

/** A repository whose lets config selects a backlog provider file, and the stand-in `tracker`. */
export interface FileBacklog {
  b: Backlog;
  /** The stand-in `tracker`, on `PATH` beside the stand-in `gh`. */
  tracker: StandIn;
  /** The backlog provider file's absolute path. */
  path: string;
}

/**
 * Makes a repository for `t` whose `.lets/config.yaml` selects
 * `.lets/backlog.yaml`, which holds `text`, `fileText()` when absent, and
 * a stand-in `tracker` that answers from `rows`. The stand-in `gh`
 * answers nothing. `files` adds to or replaces what `backlog` writes.
 */
export function fileBacklog(t: TestContext, rows: StandInRow[], { text = fileText(), files = {} }: { text?: string; files?: BacklogFiles } = {}): FileBacklog {
  const b = backlog(t, [], { repoConfig: selectFile(), repoFiles: { 'backlog.yaml': text }, ...files });
  const tracker = b.standIn(PROGRAM, rows);
  return { b, tracker, path: `${b.repo}/.lets/backlog.yaml` };
}
