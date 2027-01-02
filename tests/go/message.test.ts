// lets go message write and lets go message settle, run as a program in a
// temporary Git repository. Each test writes the record of a run itself, and
// reads what the command recorded with lets go assignments. The tests of a
// decision run on the branch of records-repo.ts, with a stand-in gh that keeps
// one pull request.
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, test, type TestContext } from 'node:test';
import { DECISIONS_HEADING, withDecision } from '../../lets/src/go/message.ts';
import { git, type LetsResult, runLets, sharedState, type StandInRow, standIn, tempDir } from '../support/lets.ts';
import { assignmentsLine, CLOSED, addEvents, ended, messageFile, messageOf, recordText, settled, started, writeMessage, writeRun } from './assignment-record.ts';
import { PULL_REQUEST_GH } from './pull-request-gh.ts';
import { NAME, repo } from './records-repo.ts';

const GOAL = '486';
const ID = '3f2a9c1d';
const BUILD = 'team-messages-build';
const REASON = 'The test is right: the scenario A plan commit names the planned key.';

interface Checkout {
  root: string;
  /** Runs `lets go message <args>` in the root, or in `cwd`. */
  message(args: string[], cwd?: string): Promise<LetsResult>;
  /** The line of `lets go assignments`, for the run of this checkout. */
  record(): Promise<ReturnType<typeof assignmentsLine>>;
}

/** A Git repository whose run on 486 holds the message 3f2a9c1d from the build to `test`, and m.md, which holds `text`. */
function checkout(t: TestContext, text = 'Task 2.4 is not ticked.\n'): Checkout {
  const root = tempDir(t);
  assert.equal(git(root, 'init', '--quiet').code, 0);
  writeFileSync(join(root, 'm.md'), text);
  // A command that read the lets config would fail on this one.
  mkdirSync(join(root, '.lets'));
  writeFileSync(join(root, '.lets', 'config.yaml'), 'delegate: [unclosed\n');
  writeRun(root, GOAL, [started(BUILD, 101, { role: 'build' }), ended(BUILD, 101, { outcome: 'needs-input' }), writeMessage(root, ID, { from: 'build', session: BUILD, to: 'test' })]);
  return {
    root,
    message: (args, cwd = root) => runLets(['go', 'message', ...args], { cwd }),
    record: async () => assignmentsLine(await runLets(['go', 'assignments'], { cwd: root })),
  };
}

const WRITE = ['write', '--to', 'build', '--text-file', 'm.md'];
const settle = (result: string, reason = 'Commit 1a2b3c4 already fixed it.') => ['settle', ID, '--result', result, '--reason', reason];

/** The object a run printed. Asserts exit 0, an empty stderr and exactly one line on stdout. */
function printed(result: LetsResult): Record<string, string> {
  assert.equal(result.code, 0, result.output);
  assert.equal(result.stderr, '', result.output);
  assert.match(result.stdout, /^[^\n]+\n$/, 'stdout is exactly one line');
  return JSON.parse(result.stdout);
}

/** Checks a run that failed with `code`: nothing on stdout, and each of `named` on stderr. */
function failed(result: LetsResult, code: number, ...named: (string | RegExp)[]): void {
  assert.equal(result.code, code, result.output);
  assert.equal(result.stdout, '', result.output);
  for (const text of named) assert.ok(typeof text === 'string' ? result.stderr.includes(text) : text.test(result.stderr), `${text} in ${result.stderr}`);
}

describe('lets go message write', () => {
  test('a message of the coordinator is recorded as open, with its text in the file that the line names', async (t) => {
    const c = checkout(t, 'Task 2.4 is not ticked.\n\n```ts\nconst a = 1;\n```\n');
    const docs = join(c.root, 'docs');
    mkdirSync(docs);
    const line = printed(await c.message(['write', '--to', 'build', '--text-file', '../m.md'], docs));
    assert.deepEqual(Object.keys(line), ['id', 'to', 'file', 'print']);
    assert.match(line.id, /^[0-9a-f]{8}$/);
    assert.equal(line.to, 'build');
    assert.equal(line.file, messageFile(c.root, line.id));
    assert.equal(line.print, `Message ${line.id}, coordinator to build.`);
    const kept = readFileSync(line.file, 'utf8');
    assert.equal(kept.trimEnd(), readFileSync(join(c.root, 'm.md'), 'utf8').trimEnd());
    const { from, session, to, answers, file, checkout: root, result, open } = messageOf(await c.record(), line.id);
    assert.deepEqual({ from, session, to, answers, file, root, result, open },
      { from: 'coordinator', session: null, to: 'build', answers: null, file: line.file, root: c.root, result: null, open: true });
  });

  test('each role but shape and story can get a message, and no two messages have one id', async (t) => {
    const c = checkout(t);
    const ids = [ID];
    for (const role of ['plan', 'review-plan', 'build', 'test', 'review-build']) ids.push(printed(await c.message(['write', '--to', role, '--text-file', 'm.md'])).id);
    assert.equal(new Set(ids).size, 6, ids.join(', '));
    assert.deepEqual((await c.record()).messages!.map(({ id }) => id), ids);
    for (const role of ['shape', 'story', 'tester']) failed(await c.message(['write', '--to', role, '--text-file', 'm.md']), 2, '--to', role);
    assert.equal((await c.record()).messages!.length, 6);
  });

  test('a reply names the message that it answers, and gives it no result', async (t) => {
    const c = checkout(t);
    const before = messageOf(await c.record(), ID);
    const { id } = printed(await c.message([...WRITE, '--answers', ID]));
    const record = await c.record();
    const { answers, replyTo } = messageOf(record, id);
    assert.deepEqual([answers, replyTo], [ID, BUILD]);
    assert.deepEqual(messageOf(record, ID), before);
  });

  test('a message that replaces one keeps its sender and what it answers, and closes it', async (t) => {
    const c = checkout(t, 'The test reads another line.\n');
    addEvents(c.root, GOAL, writeMessage(c.root, '77b0c1e2', { from: 'build', session: BUILD, to: 'test', answers: ID }));
    const { id, print } = printed(await c.message(['write', '--to', 'test', '--replaces', '77b0c1e2', '--text-file', 'm.md']));
    assert.equal(print, `Message ${id}, coordinator to test.`);
    const record = await c.record();
    const old = messageOf(record, '77b0c1e2');
    assert.deepEqual([old.result, old.reason, old.open], ['replaced', `message ${id}`, false]);
    const { from, session, to, answers, open } = messageOf(record, id);
    assert.deepEqual({ from, session, to, answers, open }, { from: 'build', session: BUILD, to: 'test', answers: ID, open: true });
  });

  test('a message that is not open cannot be replaced, and nothing changes', async (t) => {
    const c = checkout(t);
    addEvents(c.root, GOAL, settled(ID, 'answered'));
    const text = recordText(c.root, GOAL);
    failed(await c.message(['write', '--to', 'test', '--replaces', ID, '--text-file', 'm.md']), 2, ID);
    assert.equal(recordText(c.root, GOAL), text);
  });
});

describe('lets go message settle', () => {
  const WORDS: [string, string][] = [['answered', 'answered'], ['no-work', 'no work is needed'], ['raised', 'the user answered']];
  for (const [result, words] of WORDS) {
    test(`the result ${result} closes the message, and is printed with its words`, async (t) => {
      const c = checkout(t);
      const line = printed(await c.message(settle(result, '  Commit 1a2b3c4 already fixed it. ')));
      const reason = 'Commit 1a2b3c4 already fixed it.';
      assert.deepEqual(Object.entries(line), [['id', ID], ['result', result], ['reason', reason], ['print', `Message ${ID}: ${words}. ${reason}`]]);
      const found = messageOf(await c.record(), ID);
      assert.deepEqual([found.result, found.reason, found.sentTo, found.open], [result, reason, null, false]);
    });
  }

  test('a message that has a result already keeps it', async (t) => {
    const c = checkout(t);
    addEvents(c.root, GOAL, settled(ID, 'answered'));
    const text = recordText(c.root, GOAL);
    failed(await c.message(settle('no-work', 'x')), 2, ID, 'answered');
    assert.equal(recordText(c.root, GOAL), text);
  });
});

/** The text of a pull request before the decision, and the line of the decision in `settle('decided')`. */
const BODY = 'Closes #486\n\n## Plan review\n\n- **Verdict:** APPROVE\n';
const DECISION = `- Message ${ID}, ${BUILD} to test: ${REASON}`;

/** The lines of `body` that are not blank, from the Coordinator decisions heading to the next `##` heading. */
function decisions(body: string): string[] {
  const lines = body.split(/\r?\n/);
  assert.equal(lines.filter((line) => line === '## Coordinator decisions').length, 1, body);
  const rest = lines.slice(lines.indexOf('## Coordinator decisions') + 1);
  const end = rest.findIndex((line) => line.startsWith('## '));
  return rest.slice(0, end === -1 ? undefined : end).filter((line) => line.trim() !== '');
}

describe('a decision of the coordinator', () => {
  /** The branch of a change whose run holds the open message 3f2a9c1d, with a pull request whose text is `body`, or none for null. `rows` answer gh before the pull request does. */
  function branch(t: TestContext, body: string | null, rows: StandInRow[] = []) {
    const r = repo(t, []);
    writeRun(r.root, GOAL, [started(BUILD, 101, { role: 'build' }), ended(BUILD, 101, { outcome: 'needs-input' }), writeMessage(r.root, ID, { from: 'build', session: BUILD, to: 'test' })]);
    const pr = body === null ? null : { branch: NAME, number: 487, body, state: 'OPEN', isDraft: true, baseRefName: 'main' };
    const shared = sharedState(join(tempDir(t), 'shared'), { pr });
    standIn(r.bin, 'gh', [...rows, { args: ['pr'], prefix: true, answer: { module: PULL_REQUEST_GH, name: 'answer' } }], { shared });
    return {
      body: (): string => shared.read().pr.body,
      decide: (reason = REASON) => r.lets('go', 'message', ...settle('decided', reason)),
      found: async () => messageOf(assignmentsLine(await r.lets('go', 'assignments')), ID),
    };
  }

  test('the first decision adds its section at the end of the pull request, and then closes the message', async (t) => {
    const b = branch(t, BODY);
    assert.equal(printed(await b.decide()).print, `Message ${ID}: decided. ${REASON}`);
    assert.ok(b.body().startsWith(BODY), b.body());
    assert.deepEqual(decisions(b.body()), [DECISION]);
    const { result, reason, open } = await b.found();
    assert.deepEqual({ result, reason, open }, { result: 'decided', reason: REASON, open: false });
  });

  test('a second decision comes after the first one, and the section after it stays', async (t) => {
    const first = '- Message 77b0c1e2, coordinator to plan: The plan is right.';
    const before = `${BODY}\n## Coordinator decisions\n\n${first}\n`;
    const after = '\n## Code review\n\nPending.\n';
    const b = branch(t, `${before}${after}`);
    printed(await b.decide());
    assert.ok(b.body().startsWith(before.trimEnd()) && b.body().endsWith(after.trimStart()), b.body());
    assert.deepEqual(decisions(b.body()), [first, DECISION]);
  });

  test('the line of an earlier call that died is replaced, not repeated', async (t) => {
    const other = '- Message 77b0c1e2, coordinator to plan: The plan is right.';
    const b = branch(t, `${BODY}\n## Coordinator decisions\n\n- Message ${ID}, ${BUILD} to test: An older reason.\n${other}\n`);
    printed(await b.decide());
    assert.deepEqual(decisions(b.body()), [DECISION, other]);
    assert.equal((await b.found()).result, 'decided');
  });

  test('when gh pr edit fails, the exit code is 4 and the message stays open', async (t) => {
    const b = branch(t, BODY, [{ args: ['pr', 'edit'], prefix: true, stderr: 'HTTP 502\n', code: 1 }]);
    failed(await b.decide(), 4, 'gh pr edit');
    assert.equal(b.body(), BODY);
    assert.equal((await b.found()).open, true);
  });

  test('with no open pull request, the exit code is 2 and the message stays open', async (t) => {
    const merged = { args: ['pr', 'view'], prefix: true, stdout: `${JSON.stringify({ number: 487, body: BODY, state: 'MERGED', isDraft: false, baseRefName: 'main' })}\n` };
    for (const b of [branch(t, null), branch(t, BODY, [merged])]) {
      failed(await b.decide(), 2, NAME);
      assert.equal((await b.found()).open, true);
    }
  });

  // A description can hold any text around the section, with either line end.
  test('whatever the description holds, every line outside the section stays as it is, and the same decision twice is one line', () => {
    const decision = { id: ID, from: 'coordinator', to: 'plan', reason: 'The plan is right.' } as const;
    const line = `- Message ${ID}, coordinator to plan: The plan is right.`;
    const before = ['', 'Closes #486', 'Closes #486\n', '# A\n\n```text\nx\n```\n\n'];
    const after = ['## Code review\n\nPending.', '## Code review\n\n- Message 3f2a9c1d, x to test: not this one.\n'];
    for (const end of ['\n', '\r\n']) {
      for (const text of before.map((body) => body.replaceAll('\n', end))) {
        const added = withDecision(text, decision);
        assert.ok(added.startsWith(text), JSON.stringify(added));
        assert.deepEqual(decisions(added), [line]);
        assert.equal(withDecision(added, decision), added);
        for (const rest of after.map((body) => body.replaceAll('\n', end))) {
          const head = `${text}${end}${end}${DECISIONS_HEADING}${end}${end}- Message 77b0c1e2, x to test: a.${end}`;
          const changed = withDecision(`${head}${end}${rest}`, decision);
          assert.ok(changed.startsWith(head.trimEnd()) && changed.endsWith(rest), JSON.stringify(changed));
          assert.deepEqual(decisions(changed), ['- Message 77b0c1e2, x to test: a.', line]);
        }
      }
    }
  });
});

describe('the usage and the exit codes of lets go message', () => {
  test('outside an open run, both commands exit 2, say that no run is open, and write nothing', async (t) => {
    const c = checkout(t);
    addEvents(c.root, GOAL, CLOSED);
    const text = recordText(c.root, GOAL);
    const bare = tempDir(t);
    assert.equal(git(bare, 'init', '--quiet').code, 0);
    writeFileSync(join(bare, 'm.md'), 'x\n');
    for (const args of [WRITE, settle('answered')]) {
      failed(await c.message(args), 2, /no run is open in this checkout/);
      failed(await c.message(args, bare), 2, /no run is open in this checkout/);
    }
    assert.equal(recordText(c.root, GOAL), text);
    assert.equal(existsSync(join(bare, '.workspace')), false);
  });

  // The arguments of each usage error, and what stderr names.
  const ERRORS: [string, string[], string][] = [
    ['no --to', ['write', '--text-file', 'm.md'], '--to'],
    ['no --text-file', ['write', '--to', 'build'], '--text-file'],
    ['a text file that is missing', ['write', '--to', 'build', '--text-file', 'gone.md'], 'gone.md'],
    ['a text file that is a folder', ['write', '--to', 'build', '--text-file', '.lets'], '.lets'],
    ['a text file with only white space', ['write', '--to', 'build', '--text-file', 'blank.md'], 'blank.md'],
    ['an --answers that the record does not hold', [...WRITE, '--answers', '00000000'], '00000000'],
    ['a --replaces that the record does not hold', [...WRITE, '--replaces', '00000000'], '00000000'],
    ['--answers and --replaces together', [...WRITE, '--answers', ID, '--replaces', ID], '--replaces'],
    ['a message to settle that the record does not hold', ['settle', '00000000', '--result', 'answered', '--reason', 'x'], '00000000'],
    ['no message to settle', ['settle', '--result', 'answered', '--reason', 'x'], 'id'],
    ['a result of a different command', settle('replaced'), '--result'],
    ['no --result', ['settle', ID, '--reason', 'x'], '--result'],
    ['no --reason', ['settle', ID, '--result', 'answered'], '--reason'],
    ['a blank --reason', settle('answered', ' \t'), '--reason'],
    ['a --reason with a line break', settle('answered', 'one\ntwo'), '--reason'],
    ['a --reason of 501 characters', settle('answered', 'x'.repeat(501)), '--reason'],
  ];
  for (const [name, args, named] of ERRORS) {
    test(`${name} is exit 2, and nothing is written`, async (t) => {
      const c = checkout(t);
      writeFileSync(join(c.root, 'blank.md'), ' \n\t\n');
      const text = recordText(c.root, GOAL);
      failed(await c.message(args), 2, named, /^lets go: /);
      assert.equal(recordText(c.root, GOAL), text);
      // A message that is right is recorded in the same checkout.
      printed(await c.message(WRITE));
    });
  }

  test('a --reason of 500 characters is recorded', async (t) => {
    const c = checkout(t);
    printed(await c.message(settle('answered', 'x'.repeat(500))));
    assert.equal(messageOf(await c.record(), ID).reason, 'x'.repeat(500));
  });

  test('outside a Git repository, and with a folder that cannot be written, the exit code is 4', async (t) => {
    const cwd = tempDir(t);
    writeFileSync(join(cwd, 'm.md'), 'x\n');
    for (const args of [WRITE, settle('answered')]) {
      failed(await runLets(['go', 'message', ...args], { cwd, env: { GIT_CEILING_DIRECTORIES: dirname(cwd) } }), 4, /git/i);
    }
    const root = tempDir(t);
    assert.equal(git(root, 'init', '--quiet').code, 0);
    writeFileSync(join(root, 'm.md'), 'x\n');
    writeRun(root, GOAL);
    writeFileSync(dirname(messageFile(root, ID)), 'a file, not a folder\n');
    const text = recordText(root, GOAL);
    failed(await runLets(['go', 'message', ...WRITE], { cwd: root }), 4, 'messages');
    assert.equal(recordText(root, GOAL), text, 'the record names no file that is not there');
  });

  test('the help names every key that each command prints, each result and the exit codes', async (t) => {
    const c = checkout(t);
    const keys: Record<string, string[]> = { write: Object.keys(printed(await c.message(WRITE))), settle: Object.keys(printed(await c.message(settle('answered')))) };
    const named: Record<string, string[]> = {
      write: ['--to', '--text-file', '--answers', '--replaces'],
      settle: ['answered', 'no-work', 'decided', 'raised', '--reason', '## Coordinator decisions'],
    };
    for (const command of ['write', 'settle']) {
      const help = await c.message([command, '--help']);
      assert.equal(help.code, 0, help.output);
      for (const text of [...keys[command], ...named[command]]) assert.ok(help.stdout.includes(text), `${text} in ${help.stdout}`);
      for (const code of ['0', '2', '4']) assert.match(help.stdout, new RegExp(`^ {2}${code} {2}`, 'm'), `exit code ${code}`);
    }
    const group = await runLets(['go', '--help'], { cwd: c.root });
    assert.match(group.stdout, /^\s+message\b/m);
  });
});
