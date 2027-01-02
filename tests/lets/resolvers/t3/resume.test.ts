// A T3 thread that goes on with a message: lets delegate step run with the
// real T3 adapter, in a real Git repository whose record holds the session.
// The T3 server is a stand-in: a database with the real shape, a WebSocket
// that answers each request, and a clock that only the adapter's sleeps move.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { test, type TestContext } from 'node:test';
import type { Db } from '../../../../lets/src/resolvers/kit/io.ts';
import { createAdapter } from '../../../../lets/src/resolvers/t3/t3.ts';
import { inProcess, reportOf, type StepResult } from '../../../delegate/in-process.ts';
import { ending } from '../../../delegate/steps.ts';
import { ended, messageOf, readRun, started, writeMessage, writeRun } from '../../../go/assignment-record.ts';
import { fakeIo } from '../kit/fixtures/fake-io.ts';

const SCHEMA = readFileSync(new URL('./fixtures/t3-schema.sql', import.meta.url), 'utf8');
const RUNTIME = '/home/u/.t3/userdata/server-runtime.json';
const TOKEN = '/home/u/.config/lets/t3-token';
const GOAL = '486';
const SESSION = 'team-messages-test';
const ID = '3f2a9c1d';
const THREAD = 't-1';
const ORIGIN = 'http://127.0.0.1:3773';
const MINUTE = 60_000;

const done = (commit: string) => ending(`outcome: done\nevidence:\n  - "commit ${commit}"\n`);

interface Frame { tag: string; payload: Record<string, unknown> & { type?: string; threadId?: string; messageId?: string } }
/** How T3 answers a request: success, a failure, or never. */
type Reply = 'ok' | 'rejected' | 'silent';

interface World {
  db: DatabaseSync;
  /** What T3 was asked to do, in order, but for its catalogue: `launch`, or the type of the command. */
  asked(): string[];
  /** The requests, as they were sent. */
  frames: Frame[];
  /** The thread is in the archive now. */
  archived(): boolean;
  /** The time that the adapter has slept, in ms. */
  clock(): number;
  /** Gives the message 3f2a9c1d to the session. */
  run(over?: { timeoutMinutes?: number }): Promise<StepResult>;
  /** Whether the message 3f2a9c1d is open, and what the last assignment of the session says. */
  recorded(): Promise<{ open: boolean; continued: boolean | null | undefined; thread: string | undefined }>;
}

interface Setup {
  /** The thread is in the archive. True when absent. */
  archived?: boolean;
  deleted?: boolean;
  /** No row of the thread. */
  missing?: boolean;
  /** How T3 answers a request of this type. Success when absent. */
  replies?: Record<string, Reply>;
  /** Called as T3 gets the message, with its id. */
  onMessage?(db: DatabaseSync, messageId: string): void;
  /** Called after each sleep, with the time slept so far. */
  onSleep?(db: DatabaseSync, clock: number): void;
}

/** Run `ordinal` of the thread, which the user message `messageId` started. With `text`, it holds that final message. */
function addRun(db: DatabaseSync, ordinal: number, messageId: string, status: string, text?: string, thread = THREAD): void {
  const run = `${thread}-run-${ordinal}`;
  db.prepare(`insert or replace into orchestration_v2_projection_runs (run_id, thread_id, ordinal, provider, status, requested_at, payload_json)
    values (?, ?, ?, 'claudeAgent', ?, 'now', ?)`).run(run, thread, ordinal, status, JSON.stringify({ userMessageId: messageId }));
  if (text === undefined) return;
  db.prepare(`insert or replace into orchestration_v2_projection_messages (message_id, thread_id, run_id, role, streaming, created_at, updated_at, payload_json)
    values (?, ?, ?, 'assistant', 0, 'now', 'now', ?)`).run(`${run}-answer`, thread, run, JSON.stringify({ text }));
}

/** T3 fails run `ordinal`, which `messageId` started, before it gives any message. */
function failRun(db: DatabaseSync, ordinal: number, messageId: string, why: string): void {
  addRun(db, ordinal, messageId, 'failed');
  db.prepare(`insert into orchestration_v2_projection_turn_items (turn_item_id, thread_id, run_id, ordinal, type, status, updated_at, payload_json)
    values ('e1', ?, ?, 1, 'error', 'failed', 'now', ?)`).run(THREAD, `${THREAD}-run-${ordinal}`, JSON.stringify({ failure: { message: why } }));
}

/**
 * A repository whose run on 486 holds the session team-messages-test, which
 * t3 ran in the thread t-1, and the open message 3f2a9c1d for it. The thread's
 * one run ended with the evidence `commit 1a2b3c4`. A thread that T3 launches
 * completes at once with the evidence `commit 9e8d7c6`.
 */
function world(t: TestContext, { archived = true, deleted = false, missing = false, replies = {}, onMessage = () => {}, onSleep = () => {} }: Setup = {}): World {
  const db = new DatabaseSync(':memory:');
  db.exec(SCHEMA);
  const frames: Frame[] = [];
  let clock = 0;
  const isArchived = () => (db.prepare('select archived_at from orchestration_v2_projection_threads where thread_id = ?').get(THREAD) as { archived_at: string | null } | undefined)?.archived_at != null;
  const archive = (threadId: string, at: string | null) => db.prepare('update orchestration_v2_projection_threads set archived_at = ? where thread_id = ?').run(at, threadId);
  const WebSocket = class {
    listeners: Record<string, ((event: unknown) => void)[]> = {};
    constructor() { queueMicrotask(() => this.emit('open', {})); }
    addEventListener(type: string, listener: (event: unknown) => void) { (this.listeners[type] ??= []).push(listener); }
    emit(type: string, event: unknown) { for (const listener of this.listeners[type] ?? []) listener(event); }
    close() {}
    send(data: string) {
      const frame = JSON.parse(data) as Frame;
      frames.push(frame);
      const type = frame.payload.type ?? '';
      let reply = replies[type] ?? 'ok';
      // T3 takes no message for a thread in the archive, and takes no thread out of it that is not there.
      if ((type === 'message.dispatch' && isArchived()) || (type === 'thread.unarchive' && !isArchived())) reply = 'rejected';
      if (reply === 'silent') return;
      if (reply === 'ok') {
        if (type === 'thread.archive') archive(frame.payload.threadId!, 'now');
        if (type === 'thread.unarchive') archive(THREAD, null);
        if (type === 'message.dispatch') onMessage(db, frame.payload.messageId!);
        if (frame.tag === 'orchestration.launchThread') addRun(db, 1, 'first', 'completed', done('9e8d7c6'), 'T');
      }
      const exit = reply === 'ok' ? { _tag: 'Success', value: frame.tag === 'server.getConfig' ? { providers: [] } : { threadId: 'T' } } : { _tag: 'Failure', cause: `t3 takes no ${type}` };
      queueMicrotask(() => this.emit('message', { data: JSON.stringify({ _tag: 'Exit', requestId: '1', exit }) }));
    }
  } as unknown as typeof globalThis.WebSocket;
  const w = inProcess(t, [], {
    t3: (repo) => {
      db.prepare(`insert into projection_projects (project_id, title, workspace_root, scripts_json, created_at, updated_at)
        values ('p1', 'lets-spec', ?, '[]', 'now', 'now')`).run(repo.cwd);
      if (!missing) {
        db.prepare(`insert into orchestration_v2_projection_threads (thread_id, project_id, title, default_provider, runtime_mode, interaction_mode, created_at, updated_at, archived_at, deleted_at, payload_json)
          values (?, 'p1', 'x', 'claudeAgent', 'full-access', 'default', 'now', 'now', ?, ?, '{}')`).run(THREAD, archived ? 'then' : null, deleted ? 'then' : null);
        addRun(db, 1, 'first', 'completed', done('1a2b3c4'));
      }
      const git: Record<string, string> = {
        'rev-parse --path-format=absolute --git-common-dir': `${repo.cwd}/.git`, 'rev-parse --show-toplevel': repo.cwd, 'branch --show-current': 'team-messages',
      };
      const parents: Record<number, number> = { 100: 50, 50: 7, 7: 1 };
      return createAdapter(fakeIo({
        files: { [RUNTIME]: JSON.stringify({ pid: 7, origin: ORIGIN }), [TOKEN]: 'tok' },
        pid: 100, parentPid: (pid) => parents[pid] ?? null, processAlive: (pid) => pid === 7, env: {},
        results: (_cmd, args) => {
          const stdout = git[args.slice(2).join(' ')];
          return stdout === undefined ? { stdout: '', stderr: `no answer for git ${args.join(' ')}`, code: 1 } : { stdout: `${stdout}\n`, stderr: '', code: 0 };
        },
        openDb: () => ({ prepare: (sql: string) => db.prepare(sql), close() {} }) as Db,
        fetch: (async () => ({ status: 200, ok: true, json: async () => ({ ticket: 'TICKET' }) })) as unknown as typeof globalThis.fetch,
        WebSocket, now: () => clock,
        async sleep(ms) {
          clock += ms;
          onSleep(db, clock);
        },
      }));
    },
  });
  const root = w.repo.cwd;
  writeRun(root, GOAL, [
    started(SESSION, 101, { role: 'test', checkout: root }),
    ended(SESSION, 101, { resolver: 't3', model: 'claude-opus-5-5', handle: { kind: 'thread', id: THREAD, origin: ORIGIN }, outcome: archived ? 'done' : 'needs-input' }),
    writeMessage(root, ID, { from: 'build', session: 'team-messages-build', to: 'test' }),
  ]);
  return {
    db, frames, archived: isArchived, clock: () => clock,
    asked: () => frames.filter(({ tag }) => tag !== 'server.getConfig').map(({ payload }) => payload.type ?? 'launch'),
    run: (over = {}) => w.run({ for: 'test', name: SESSION, messages: [ID], reason: 'It is about its test.', ...over }),
    async recorded() {
      const line = await readRun(w.repo.run, GOAL);
      const { continued, handle } = line.assignments.at(-1)!;
      return { open: messageOf(line, ID).open, continued, thread: handle?.id };
    },
  };
}

test('a thread in the archive is taken out of it, gets one message, and goes back after a done report of the new run', async (t) => {
  const w = world(t, { onMessage: (db, id) => addRun(db, 2, id, 'completed', done('5d6e7f8')) });
  assert.deepEqual(reportOf(await w.run()).evidence, ['commit 5d6e7f8']);
  assert.deepEqual(w.asked(), ['thread.unarchive', 'message.dispatch', 'thread.archive']);
  for (const { payload } of w.frames.filter(({ payload }) => payload.type !== undefined)) assert.equal(payload.threadId, THREAD);
  const text = String(w.frames.find(({ payload }) => payload.type === 'message.dispatch')!.payload.text);
  assert.ok(text.startsWith('## Messages') && text.includes(`TEXT ${ID}`), text);
  assert.deepEqual(await w.recorded(), { open: false, continued: true, thread: THREAD });
});

test('a thread that is not in the archive only gets the message, and a needs-input report keeps it there', async (t) => {
  const report = ending('outcome: needs-input\nquestions:\n  - question: Which key?\n');
  const w = world(t, { archived: false, onMessage: (db, id) => addRun(db, 2, id, 'completed', report) });
  assert.equal(reportOf(await w.run()).outcome, 'needs-input');
  assert.deepEqual(w.asked(), ['message.dispatch']);
});

test('the answer is never from an earlier run, also while the new one still works', async (t) => {
  let message = '';
  const w = world(t, {
    onMessage: (db, id) => { message = id; addRun(db, 2, id, 'running'); },
    onSleep: (db, clock) => { if (clock >= 5 * MINUTE) addRun(db, 2, message, 'completed', done('5d6e7f8')); },
  });
  const result = await w.run();
  assert.deepEqual(reportOf(result).evidence, ['commit 5d6e7f8']);
  assert.ok(w.clock() >= 5 * MINUTE, String(w.clock()));
});

test('a deleted thread, and one that T3 does not have, are refused: a new session starts', async (t) => {
  for (const gone of [{ deleted: true }, { missing: true }]) {
    const w = world(t, gone);
    const result = await w.run();
    assert.deepEqual(reportOf(result).evidence, ['commit 9e8d7c6']);
    assert.ok(result.stderr.includes(THREAD), result.stderr);
    assert.ok(w.asked().includes('launch') && !w.asked().includes('message.dispatch'), w.asked().join(', '));
    assert.equal((await w.recorded()).continued, false);
  }
});

test('when T3 rejects a request, the thread is where it was, and a new session starts', async (t) => {
  const cases: Setup[] = [
    { archived: true, replies: { 'thread.unarchive': 'rejected' } },
    { archived: true, replies: { 'message.dispatch': 'rejected' } },
    { archived: false, replies: { 'message.dispatch': 'rejected' } },
  ];
  for (const setup of cases) {
    const w = world(t, setup);
    const result = await w.run();
    assert.deepEqual(reportOf(result).evidence, ['commit 9e8d7c6']);
    assert.match(result.stderr, /t3 takes no (?:thread\.unarchive|message\.dispatch)/);
    assert.equal(w.asked().filter((type) => type === 'launch').length, 1);
    assert.equal(w.archived(), setup.archived);
  }
});

test('when the new run fails before it gives a message, the thread goes back to the archive and a new session starts', async (t) => {
  const w = world(t, { onMessage: (db, id) => failRun(db, 2, id, 'quota exceeded') });
  const result = await w.run();
  assert.deepEqual(reportOf(result).evidence, ['commit 9e8d7c6']);
  assert.match(result.stderr, /quota exceeded/);
  assert.deepEqual(w.asked().slice(0, 4), ['thread.unarchive', 'message.dispatch', 'thread.archive', 'launch']);
  assert.equal(w.archived(), true);
});

test('when no run of the message appears in 2 minutes, the exit code is 4 and no new session starts', async (t) => {
  const w = world(t);
  const result = await w.run();
  assert.deepEqual([result.code, result.stdout], [4, ''], result.stderr);
  assert.ok(result.stderr.includes(THREAD), result.stderr);
  assert.match(result.stderr, /\bcheck\b/i);
  assert.ok(!w.asked().includes('launch'), w.asked().join(', '));
  assert.ok(w.clock() >= 2 * MINUTE && w.clock() < 3 * MINUTE, `${w.clock()} ms`);
  assert.equal((await w.recorded()).open, true);
});

test('the time in which a person\'s run is active does not count', async (t) => {
  let message = '';
  const w = world(t, {
    archived: false,
    onMessage: (db, id) => { message = id; addRun(db, 2, 'from-a-person', 'running'); },
    onSleep: (db, clock) => {
      if (clock < 10 * MINUTE) return;
      addRun(db, 2, 'from-a-person', 'completed', done('0000000'));
      if (clock >= 11 * MINUTE) addRun(db, 3, message, 'completed', done('5d6e7f8'));
    },
  });
  assert.deepEqual(reportOf(await w.run()).evidence, ['commit 5d6e7f8']);
  assert.ok(w.clock() >= 11 * MINUTE, String(w.clock()));
});

test('a new run that passes the time limit is stopped, with exit 6 and no new session', async (t) => {
  const w = world(t, { onMessage: (db, id) => addRun(db, 2, id, 'running') });
  const result = await w.run({ timeoutMinutes: 10 });
  assert.deepEqual([result.code, result.stdout], [6, ''], result.stderr);
  assert.deepEqual(w.asked(), ['thread.unarchive', 'message.dispatch', 'thread.stop']);
  assert.ok(w.clock() < 15 * MINUTE, String(w.clock()));
  assert.equal((await w.recorded()).open, true);
});

test('a new run that stops to ask a person is a failed report, and the thread stays out of the archive', async (t) => {
  const w = world(t, {
    onMessage: (db, id) => {
      addRun(db, 2, id, 'waiting');
      db.prepare(`insert into orchestration_v2_projection_runtime_requests (runtime_request_id, thread_id, node_id, kind, status, created_at, payload_json)
        values ('rq1', ?, 'n1', 'user_input', 'pending', 'now', '{}')`).run(THREAD);
    },
  });
  const report = reportOf(await w.run());
  assert.deepEqual([report.outcome, /stopped to ask/.test(report.reason)], ['failed', true], JSON.stringify(report));
  assert.deepEqual(w.asked(), ['thread.unarchive', 'message.dispatch']);
});

test('when T3 does not answer the message in time, the exit code is 4 and no new session starts', async (t) => {
  const w = world(t, { replies: { 'message.dispatch': 'silent' } });
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const pending = w.run();
  let settled = false;
  void pending.finally(() => { settled = true; }).catch(() => {});
  // The Git commands before the request are real, so wait for the request itself.
  while (!settled && !w.asked().includes('message.dispatch')) await new Promise((resolve) => setImmediate(resolve));
  for (let i = 0; i < 5; i++) await new Promise((resolve) => setImmediate(resolve));
  t.mock.timers.tick(2 * MINUTE);
  const result = await pending;
  assert.deepEqual([result.code, result.stdout], [4, ''], result.stderr);
  assert.ok(result.stderr.includes(THREAD), result.stderr);
  assert.ok(!w.asked().includes('launch'), w.asked().join(', '));
});
