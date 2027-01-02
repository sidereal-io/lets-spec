// lets delegate step start and step wait, run as a program in a real Git
// repository, with real background processes. The cli resolver is chosen
// by a real lets config, and PATH holds only the stand-ins and git. A test
// reads the files the commands share: the run record, the report file, the
// meta file and the exit file. Every step a test starts is stopped by the
// end of that test, even when it fails.
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { delimiter, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { describe, test, type TestContext } from 'node:test';
import { realIo } from '../../lets/src/io.ts';
import { ended as endOf, eventsOf, handedBack, messageOf, only, pointerFile, pointerOf, readRun, readsStartTimes, recordFile, recordText, settled, started as startOf, startRun, states, writeMessage, writeRun } from '../go/assignment-record.ts';
import { claude, codex, agy, git, type LetsResult, pathWith, tempDir } from '../support/lets.ts';
import { type DelegateRepo, delegateRepo, PROMPT } from './repo.ts';
import { agyWrite, assertClockMs, authorSection, claudeRead, claudeWrite, cleanUpStep, codexWrite, ending, operatorSection, stepRun, stepStart, type StartArgs, stopStep, untilCalled, untilGone } from './steps.ts';

const CLI = 'version: 5\ndelegate: { resolvers: [cli] }\n';
const DONE = ending('outcome: done\nevidence:\n  - "commit 3f2a1c0"\n');
const ANSWERS = '- question: Which schema?\n  answer: lets-minimal\n';
// The prompt lets composes from PROMPT and ANSWERS.
const ANSWERS_SECTION = '## Answers\n\nThese questions from the last step report are settled. Do not ask them again.\n\n- Q: Which schema?\n  A: lets-minimal\n';
const ANSWERED = `${PROMPT}\n${ANSWERS_SECTION}`;
// The same, for a plan step on gemini, which holds the author section too.
const PLAN_ANSWERED = `${PROMPT}\n${authorSection('gemini')}\n${ANSWERS_SECTION}`;
const KILLED = 'lets delegate: the background step ended without an exit code\n';
// A claude whose step on the bare family answers done, and whose step on
// claude/claude-slow hangs.
const SLOW = ['claude/claude-slow'];
const answersAndHangs = (repo: DelegateRepo) =>
  claude(repo.standIns, { rows: [{ args: claudeWrite(), stdout: DONE }, { args: claudeWrite('high', 'claude-slow'), hang: true }] });
const RECORD_KEYS = ['name', 'pid', 'checkout', 'reportFile', 'metaFile', 'exitFile', 'startedAt'];

// Where lets keeps the runs of the repository whose root is root.
const runs = (root: string) => join(root, '.workspace', 'lets-delegate');
const runRecordFile = (root: string, name = 'build-x') => join(runs(root), `${name}.run.json`);
const exitFile = (root: string, name = 'build-x') => join(runs(root), `${name}.exit.json`);
const runRecord = (root: string, name = 'build-x') => JSON.parse(readFileSync(runRecordFile(root, name), 'utf8'));

// A T3 home in which this test's process plays the running T3 server: its
// runtime file names this process, and its state database knows no
// project, so t3 refuses before it opens a WebSocket. The T3CODE_HOME to
// run lets with.
function standInT3(t: TestContext): string {
  const home = tempDir(t);
  mkdirSync(join(home, 'userdata'));
  writeFileSync(join(home, 'userdata', 'server-runtime.json'), JSON.stringify({ pid: process.pid, origin: 'http://127.0.0.1:1' }));
  const db = new DatabaseSync(join(home, 'userdata', 'statev2.sqlite'));
  db.exec(readFileSync(new URL('../lets/resolvers/t3/fixtures/t3-schema.sql', import.meta.url), 'utf8'));
  db.close();
  return home;
}

// The record lines step run wrote in the meta file at path, parsed.
const recordLines = (path: string) =>
  readFileSync(path, 'utf8').split('\n').filter((line) => line.startsWith('{')).map((line) => JSON.parse(line));

// Starts a step with stepStart's arguments and over, and checks that it
// started: exit 0 and one line, {name, pid}. Stops the step at the end of
// the test.
async function started(t: TestContext, repo: DelegateRepo, over: StartArgs = {}, cwd?: string): Promise<{ name: string; pid: number }> {
  const result = await repo.run(stepStart(over), { cwd });
  assert.equal(result.code, 0, result.output);
  const printed = JSON.parse(result.stdout);
  assert.equal(typeof printed.pid, 'number', result.stdout);
  cleanUpStep(t, printed.pid);
  assert.equal(result.stdout, `${JSON.stringify({ name: printed.name, pid: printed.pid })}\n`);
  return printed;
}

// Runs lets delegate step wait for names.
const waitFor = (repo: DelegateRepo, names: string[], { timeoutMinutes, cwd }: { timeoutMinutes?: number; cwd?: string } = {}) =>
  repo.run(['delegate', 'step', 'wait', ...names.flatMap((name) => ['--name', name]),
    ...(timeoutMinutes === undefined ? [] : ['--timeout-minutes', String(timeoutMinutes)])], { cwd });

// What step wait printed when a step ended: exit 0 and one line, {name, exit}.
function ended(result: LetsResult): { name: string; exit: number } {
  assert.equal(result.code, 0, result.output);
  assert.match(result.stdout, /^[^\n]+\n$/, 'stdout is exactly one line');
  return JSON.parse(result.stdout);
}

// A start that failed with code: nothing on stdout, and no run record.
function notStarted(repo: DelegateRepo, result: LetsResult, code: number) {
  assert.equal(result.code, code, result.output);
  assert.equal(result.stdout, '');
  assert.equal(existsSync(runRecordFile(repo.cwd)), false, 'no run record');
}

describe('step start', () => {
  test('a story in a worktree starts at once, prints its name and pid, and runs there', async (t) => {
    const repo = delegateRepo(t, { user: CLI });
    const worktree = join(repo.cwd, '.workspace', 'lets-go', 'worktrees', 'fix-x');
    assert.equal(git(repo.cwd, 'worktree', 'add', '-q', '-b', 'fix-x', worktree).code, 0);
    const stand = claude(repo.standIns, { rows: [{ args: claudeWrite(), stdout: DONE }] });
    const { name } = await started(t, repo, { for: 'story', name: 'Fix X', checkout: '.workspace/lets-go/worktrees/fix-x' });
    assert.equal(name, 'fix-x');
    assert.deepEqual(ended(await waitFor(repo, ['fix-x'])), { name: 'fix-x', exit: 0 });
    assert.deepEqual(stand.cwds(), [worktree]);
    assert.equal(JSON.parse(readFileSync(join(repo.cwd, 'r.json'), 'utf8')).outcome, 'done');
  });

  test('a story in another checkout gets the instructions of that checkout\'s lets config', async (t) => {
    const repo = delegateRepo(t, { user: CLI });
    const worktree = join(repo.cwd, '.workspace', 'lets-go', 'worktrees', 'fix-x');
    assert.equal(git(repo.cwd, 'worktree', 'add', '-q', '-b', 'fix-x', worktree).code, 0);
    mkdirSync(join(worktree, '.lets'));
    writeFileSync(join(worktree, '.lets', 'config.yaml'), 'version: 5\nteam: { roles: { story: { instructions: Stop at the first failed check. } } }\n');
    const stand = claude(repo.standIns, { rows: [{ args: claudeWrite(), stdout: DONE }] });
    await started(t, repo, { for: 'story', name: 'Fix X', checkout: '.workspace/lets-go/worktrees/fix-x' });
    assert.deepEqual(ended(await waitFor(repo, ['fix-x'])), { name: 'fix-x', exit: 0 });
    assert.deepEqual(operatorSection(stand.inputs()[0]).quoted, ['> Stop at the first failed check.']);
  });

  test('from a subfolder, --for, --effort, every --model, --timeout-minutes and --answers-file reach step run, which runs in the root', async (t) => {
    const repo = delegateRepo(t, { user: CLI });
    const docs = join(repo.cwd, 'docs');
    mkdirSync(docs);
    writeFileSync(join(docs, 'a.yaml'), ANSWERS);
    const clis = {
      // codex refuses the first model, so agy runs the second.
      codex: codex(repo.standIns, [], { rows: [{ args: codexWrite(repo.cwd, { model: 'gpt-6-astra', effort: 'low' }), stderr: 'model not available\n', code: 1 }] }),
      agy: agy(repo.standIns, [], { rows: [{ args: agyWrite('low', '900m', PLAN_ANSWERED), stdout: DONE }] }),
    };
    await started(t, repo, { for: 'plan', effort: 'low', promptFile: '../p.md', models: ['gpt/gpt-6-astra', 'gemini'], timeoutMinutes: 900, answersFile: 'a.yaml' }, docs);
    assert.deepEqual(ended(await waitFor(repo, ['build-x'], { cwd: docs })), { name: 'build-x', exit: 0 });
    assert.equal(clis.codex.calls().length, 1);
    assert.deepEqual(clis.agy.calls(), [agyWrite('low', '900m', PLAN_ANSWERED)]);
    assert.deepEqual(clis.agy.cwds(), [repo.cwd]);
    // The report and meta files are where the working directory says; the
    // run is kept under the root.
    assert.equal(JSON.parse(readFileSync(join(docs, 'r.json'), 'utf8')).outcome, 'done');
    const record = JSON.parse(readFileSync(join(docs, 'm.txt'), 'utf8').trim().split('\n').at(-1)!);
    assert.equal(record.family, 'gemini');
    assert.equal(record.for, 'plan');
    assert.equal(existsSync(join(docs, '.workspace')), false);
    assert.equal(existsSync(runRecordFile(repo.cwd)), true);
  });

  test('the run record names the step, its pid, its checkout and its files, and when it started', async (t) => {
    const repo = delegateRepo(t, { user: CLI });
    claude(repo.standIns, { rows: [{ args: claudeWrite(), stdout: DONE }] });
    const before = Date.now();
    const { pid } = await started(t, repo);
    const after = Date.now();
    const record = runRecord(repo.cwd);
    assert.deepEqual(Object.keys(record), RECORD_KEYS);
    const { startedAt, ...rest } = record;
    assert.deepEqual(rest, {
      name: 'build-x', pid, checkout: repo.cwd, reportFile: join(repo.cwd, 'r.json'), metaFile: join(repo.cwd, 'm.txt'), exitFile: exitFile(repo.cwd),
    });
    assertClockMs(startedAt, before, after);
  });

  test('a missing --report-file or --meta-file, an unreadable prompt or answers file, and a bad --model are each exit 2, and start nothing', async (t) => {
    const cases: [StartArgs, RegExp][] = [
      [{ reportFile: null }, /--report-file/],
      [{ metaFile: null }, /--meta-file/],
      [{ promptFile: 'gone.md' }, /gone\.md/],
      [{ answersFile: 'a.yaml' }, /--answers-file a\.yaml/],
      [{ models: ['llama/llama-4'] }, /llama\/llama-4/],
    ];
    for (const [over, named] of cases) {
      const repo = delegateRepo(t, { user: CLI });
      const stand = claude(repo.standIns, { rows: [{ args: claudeWrite(), stdout: DONE }] });
      const result = await repo.run(stepStart(over));
      notStarted(repo, result, 2);
      assert.match(result.stderr, named, JSON.stringify(over));
      assert.deepEqual(stand.calls(), [], JSON.stringify(over));
    }
  });

  test('a reviewer with no --source-family, a step with one, or a reviewer with --answers-file is exit 2, naming the option, and starts nothing', async (t) => {
    const cases: [StartArgs, RegExp][] = [
      [{ for: 'review-plan' }, /--source-family/],
      [{ for: 'build', sourceFamily: 'claude' }, /--source-family/],
      [{ for: 'review-build', sourceFamily: 'claude', answersFile: 'a.yaml' }, /--answers-file/],
    ];
    for (const [over, named] of cases) {
      const repo = delegateRepo(t, { user: CLI });
      writeFileSync(join(repo.cwd, 'a.yaml'), ANSWERS);
      const stand = claude(repo.standIns, { rows: [{ args: claudeWrite(), stdout: DONE }] });
      const result = await repo.run(stepStart(over));
      notStarted(repo, result, 2);
      assert.match(result.stderr, named, JSON.stringify(over));
      assert.deepEqual(stand.calls(), [], JSON.stringify(over));
    }
  });

  test('a background reviewer is given its --source-family', async (t) => {
    const repo = delegateRepo(t, { user: CLI });
    claude(repo.standIns, { rows: [{ args: claudeRead(), stdout: 'FINDINGS\n' }] });
    await started(t, repo, { for: 'review-plan', sourceFamily: 'claude' });
    assert.deepEqual(ended(await waitFor(repo, ['build-x'])), { name: 'build-x', exit: 0 });
    assert.equal(JSON.parse(readFileSync(join(repo.cwd, 'r.json'), 'utf8')).findings, 'FINDINGS\n');
    const record = JSON.parse(readFileSync(join(repo.cwd, 'm.txt'), 'utf8').trim().split('\n').at(-1)!);
    assert.deepEqual([record.for, record.independent], ['review-plan', false]);
  });

  test('a name that still runs is exit 2, naming the step and its pid, and starts no second process', async (t) => {
    const repo = delegateRepo(t, { user: CLI });
    const stand = claude(repo.standIns, { rows: [{ args: claudeWrite(), hang: true }] });
    const { pid } = await started(t, repo);
    await untilCalled(stand);
    const result = await repo.run(stepStart());
    assert.equal(result.code, 2, result.output);
    assert.equal(result.stdout, '');
    assert.match(result.stderr, new RegExp(`build-x.*\\b${pid}\\b`));
    assert.equal(runRecord(repo.cwd).pid, pid);
    assert.equal(stand.calls().length, 1);
  });

  test('a name that has ended starts again, and the new run replaces the old one', async (t) => {
    const repo = delegateRepo(t, { user: CLI });
    writeFileSync(join(repo.cwd, 'a.yaml'), ANSWERS);
    // Rows match by arguments, so the second start names another model to hang.
    const stand = claude(repo.standIns, { rows: [{ args: claudeWrite(), stdout: DONE }, { args: claudeWrite('high', 'claude-slow'), hang: true }] });
    const first = await started(t, repo, { for: 'shape' });
    assert.equal(ended(await waitFor(repo, ['build-x'])).exit, 0);
    const second = await started(t, repo, { for: 'shape', models: ['claude/claude-slow'], answersFile: 'a.yaml' });
    assert.notEqual(second.pid, first.pid);
    assert.equal(runRecord(repo.cwd).pid, second.pid);
    assert.equal(existsSync(exitFile(repo.cwd)), false, 'the old exit file is gone');
    await untilCalled(stand, 2);
    assert.deepEqual(stand.inputs(), [PROMPT, ANSWERED]);
  });

  test('a name whose process is gone with no exit file starts again', async (t) => {
    const repo = delegateRepo(t, { user: CLI });
    const stand = claude(repo.standIns, { rows: [{ args: claudeWrite('high', 'claude-slow'), hang: true }, { args: claudeWrite(), stdout: DONE }] });
    const first = await started(t, repo, { models: ['claude/claude-slow'] });
    await untilCalled(stand);
    stopStep(first.pid);
    await untilGone(first.pid);
    assert.equal(existsSync(exitFile(repo.cwd)), false);
    const second = await started(t, repo);
    assert.equal(runRecord(repo.cwd).pid, second.pid);
    assert.deepEqual(ended(await waitFor(repo, ['build-x'])), { name: 'build-x', exit: 0 });
  });

  test('a report or meta file that cannot be opened is exit 4, naming the step, and leaves no run record', async (t) => {
    for (const file of ['r.json', 'm.txt']) {
      const repo = delegateRepo(t, { user: CLI });
      mkdirSync(join(repo.cwd, file));
      const stand = claude(repo.standIns, { rows: [{ args: claudeWrite(), stdout: DONE }] });
      const result = await repo.run(stepStart());
      notStarted(repo, result, 4);
      assert.match(result.stderr, /^lets delegate: the background step build-x could not start: EISDIR/m, file);
      assert.deepEqual(stand.calls(), [], file);
    }
  });

  test('a step that ended, and cannot start again, leaves no run record, so step wait does not know it', async (t) => {
    const repo = delegateRepo(t, { user: CLI });
    claude(repo.standIns, { rows: [{ args: claudeWrite(), stdout: DONE }] });
    await started(t, repo);
    assert.equal(ended(await waitFor(repo, ['build-x'])).exit, 0);
    rmSync(join(repo.cwd, 'r.json'));
    mkdirSync(join(repo.cwd, 'r.json'));
    notStarted(repo, await repo.run(stepStart()), 4);
    const result = await waitFor(repo, ['build-x']);
    assert.equal(result.code, 2, result.output);
    assert.equal(result.stdout, '');
    assert.match(result.stderr, /build-x/);
  });
});

describe('step start in a lets-go run', () => {
  const STORY = 'assignment-record-story';
  const PLAN = 'assignment-record-plan';

  test('step start records the background run and its start time, and that run records only its end', async (t) => {
    const repo = delegateRepo(t, { user: CLI });
    const stand = answersAndHangs(repo);
    await startRun(repo.run, '442');
    const { pid } = await started(t, repo, { for: 'plan', name: PLAN });
    await untilGone(pid);
    const line = await readRun(repo.run, '442');
    const { role, state, outcome, exit, checkout, pid: recorded } = only(line, PLAN);
    assert.deepEqual({ role, state, outcome, exit, checkout, pid: recorded }, { role: 'plan', state: 'ended', outcome: 'done', exit: 0, checkout: repo.cwd, pid });
    assert.equal(eventsOf(repo.cwd, '442').filter(({ event }) => event === 'start').length, 1, 'one start');

    const env = readsStartTimes(t, repo.standIns);
    const slow = await repo.run(stepStart({ name: 'assignment-record-build', models: SLOW, reportFile: 'b.json', metaFile: 'b.txt' }), { env });
    assert.equal(slow.code, 0, slow.output);
    const child: number = JSON.parse(slow.stdout).pid;
    cleanUpStep(t, child);
    await untilCalled(stand, 2);
    const [running] = (await readRun((args) => repo.run(args, { env }), '442')).running;
    assert.deepEqual([running.session, running.pid, running.processStart], ['assignment-record-build', child, realIo().processStart(child)]);
  });

  test('a background session also gets the messages of a session that waited, and its assignment holds them', async (t) => {
    const repo = delegateRepo(t, { user: CLI });
    const stand = answersAndHangs(repo);
    const id = '3f2a9c1d';
    writeFileSync(join(repo.cwd, 'a.yaml'), ANSWERS);
    writeRun(repo.cwd, '442', [
      writeMessage(repo.cwd, id, { to: 'plan' }), startOf(PLAN, 101, { messages: [id] }), settled(id, 'passed-on', { session: PLAN, pid: 101, reason: 'why' }),
      endOf(PLAN, 101, { outcome: 'needs-input' }),
    ]);
    const { pid } = await started(t, repo, { for: 'plan', name: PLAN, answersFile: 'a.yaml' });
    await untilGone(pid);
    const [prompt] = stand.inputs();
    assert.deepEqual(prompt.split('\n').filter((line) => /^## (?:Earlier|Messages|Answers)/.test(line)), ['## Earlier report', '## Messages', '## Answers']);
    assert.ok(prompt.includes(`TEXT ${id}`), prompt);
    const line = await readRun(repo.run, '442');
    const last = line.assignments.at(-1)!;
    assert.deepEqual([last.pid, last.outcome, last.messages, last.continued], [pid, 'done', [id], false]);
    const { result, reason, open } = messageOf(line, id);
    assert.deepEqual([result, reason, open], ['passed-on', 'why', false]);
  });

  test('a name that is running or handed back in the record is exit 2, naming its state, and starts nothing', async (t) => {
    const repo = delegateRepo(t, { user: CLI });
    const stand = answersAndHangs(repo);
    writeRun(repo.cwd, '432', [startOf(STORY, process.pid, { role: 'story' }), startOf(PLAN, 101), handedBack(PLAN, 101)]);
    const text = recordText(repo.cwd, '432');
    for (const [over, state] of [[{ for: 'story', name: STORY }, 'running'], [{ for: 'plan', name: PLAN }, 'handed']] as const) {
      const result = await repo.run(stepStart(over));
      notStarted(repo, result, 2);
      assert.ok(result.stderr.includes(over.name) && result.stderr.includes(state), result.stderr);
      assert.equal(existsSync(runRecordFile(repo.cwd, over.name)), false);
    }
    assert.deepEqual(stand.calls(), []);
    assert.equal(recordText(repo.cwd, '432'), text);
  });

  test('a background step that no resolver starts is handed back', async (t) => {
    const repo = delegateRepo(t, { user: 'version: 5\ndelegate: { resolvers: [subagent] }\n' });
    await startRun(repo.run, '432');
    const { pid } = await started(t, repo, { for: 'story', name: STORY });
    await untilGone(pid);
    const line = await readRun(repo.run, '432');
    assert.deepEqual(line['handed-back'].map(({ session, role, exit }) => [session, role, exit]), [[STORY, 'story', 3]]);
    assert.equal(line.assignments.length, 1);
  });

  test('step start gives its --checkout the pointer, so the child\'s own steps go into the coordinator\'s record', async (t) => {
    const repo = delegateRepo(t, { user: CLI });
    answersAndHangs(repo);
    const checkout = '.workspace/lets-go/worktrees/assignment-record';
    const worktree = join(repo.cwd, checkout);
    assert.equal(git(repo.cwd, 'worktree', 'add', '-q', '-b', 'assignment-record', worktree).code, 0);

    // Outside a run, there is no pointer to pass on.
    await untilGone((await started(t, repo, { for: 'story', name: STORY, checkout })).pid);
    assert.equal(existsSync(pointerFile(worktree)), false);

    await startRun(repo.run, '432');
    await untilGone((await started(t, repo, { for: 'story', name: STORY, checkout })).pid);
    const pointer = { goal: '432', record: recordFile(repo.cwd, '432') };
    assert.deepEqual(pointerOf(worktree), pointer);
    assert.deepEqual(pointerOf(repo.cwd), pointer);

    const plan = await repo.run(stepRun({ for: 'plan', name: PLAN }), { cwd: worktree });
    assert.equal(plan.code, 0, plan.output);
    const line = await readRun(repo.run, '432');
    assert.deepEqual(states(line), [[STORY, 'ended'], [PLAN, 'ended']]);
    assert.deepEqual(line.assignments.map((entry) => entry.checkout), [worktree, worktree]);
    assert.equal(existsSync(recordFile(worktree, '432')), false);
  });
});

describe('step start inside T3 Code', () => {
  // Starts a step with the chain resolvers and T3CODE_HOME t3Home, and
  // waits for it to end. The record lines of its meta file, and the meta
  // file's text.
  async function startedWith(t: TestContext, resolvers: string, t3Home: string) {
    const repo = delegateRepo(t, { user: `version: 5\ndelegate: { resolvers: ${resolvers} }\n` });
    claude(repo.standIns, { rows: [{ args: claudeWrite(), stdout: DONE }] });
    // Without /proc, as on macOS, lets finds a parent process with ps, which
    // the stand-ins-and-git PATH leaves out. macOS keeps ps in /bin.
    const path = existsSync('/proc/self') ? {} : { PATH: [repo.standIns, pathWith(t, ['git']), '/bin'].join(delimiter) };
    const result = await repo.run(stepStart(), { env: { T3CODE_HOME: t3Home, ...path } });
    assert.equal(result.code, 0, result.output);
    cleanUpStep(t, JSON.parse(result.stdout).pid);
    ended(await waitFor(repo, ['build-x']));
    const meta = join(repo.cwd, 'm.txt');
    return { records: recordLines(meta), text: readFileSync(meta, 'utf8') };
  }

  test('a background step started inside T3 Code is answered by t3, after step start has exited', async (t) => {
    const { records, text } = await startedWith(t, '[t3, cli]', standInT3(t));
    assert.match(text, /t3 has no project for/);
    assert.deepEqual(records.filter((line) => line.resolver === 'cli'), []);
  });

  test('a background step started outside T3 Code is answered by the next resolver after t3', async (t) => {
    const { records } = await startedWith(t, '[t3, cli]', tempDir(t));
    assert.deepEqual(records.map((line) => line.resolver), ['cli']);
  });

  test('a background step started inside T3 Code is answered by a resolver listed before t3', async (t) => {
    const { records } = await startedWith(t, '[cli, t3]', standInT3(t));
    assert.deepEqual(records.map((line) => line.resolver), ['cli']);
  });
});

describe('step wait', () => {
  // The start of a step called name, with report and meta files of its
  // own, on SLOW when it hangs.
  const named = (name: string, hangs = false): StartArgs =>
    ({ name, reportFile: `${name}.r.json`, metaFile: `${name}.m.txt`, ...(hangs ? { models: SLOW } : {}) });
  const metaOf = (repo: DelegateRepo, name: string) => join(repo.cwd, `${name}.m.txt`);

  // Starts the step name, whose stand-in hangs, and stops it once the
  // stand-in has its call: a killed step, gone with no exit file. Then its
  // meta file holds meta, when given.
  async function killed(t: TestContext, repo: DelegateRepo, stand: ReturnType<typeof answersAndHangs>, name: string, meta?: string) {
    const calls = stand.calls().length;
    const { pid } = await started(t, repo, named(name, true));
    await untilCalled(stand, calls + 1);
    stopStep(pid);
    await untilGone(pid);
    if (meta !== undefined) writeFileSync(metaOf(repo, name), meta);
  }

  // Starts the step name, whose stand-in answers, and waits for it to end.
  async function done(t: TestContext, repo: DelegateRepo, name: string) {
    await started(t, repo, named(name));
    assert.deepEqual(ended(await waitFor(repo, [name])), { name, exit: 0 });
  }

  test('of a step that runs and one that answers, step wait names the one that answers', async (t) => {
    const repo = delegateRepo(t, { user: CLI });
    const stand = answersAndHangs(repo);
    await started(t, repo, named('a', true));
    await untilCalled(stand);
    await started(t, repo, named('b'));
    assert.deepEqual(ended(await waitFor(repo, ['a', 'b'])), { name: 'b', exit: 0 });
  });

  test('a step that has ended is named at once, and its report and meta files stay as they were', async (t) => {
    const repo = delegateRepo(t, { user: CLI });
    answersAndHangs(repo);
    await done(t, repo, 'a');
    const files = () => [readFileSync(join(repo.cwd, 'a.r.json'), 'utf8'), readFileSync(metaOf(repo, 'a'), 'utf8')];
    const before = files();
    const begun = performance.now();
    assert.deepEqual(ended(await waitFor(repo, ['a'])), { name: 'a', exit: 0 });
    // step wait looks every 2 seconds, so a run this short did not wait.
    const elapsed = performance.now() - begun;
    assert.ok(elapsed < 2000, `step wait took ${elapsed} ms`);
    assert.deepEqual(files(), before);
  });

  test('of two ended steps, step wait names the one that ended first', async (t) => {
    const repo = delegateRepo(t, { user: CLI });
    answersAndHangs(repo);
    await done(t, repo, 'a');
    await done(t, repo, 'b');
    assert.deepEqual(ended(await waitFor(repo, ['b', 'a'])), { name: 'a', exit: 0 });
  });

  test('a killed step is exit 4, once, with a line after the text of its meta file', async (t) => {
    const repo = delegateRepo(t, { user: CLI });
    const stand = answersAndHangs(repo);
    await killed(t, repo, stand, 'a', 'lets delegate: no answer\n');
    for (const wait of ['first', 'second']) {
      assert.deepEqual(ended(await waitFor(repo, ['a'])), { name: 'a', exit: 4 }, wait);
      assert.equal(readFileSync(metaOf(repo, 'a'), 'utf8'), `lets delegate: no answer\n${KILLED}`, wait);
    }
  });

  test('the killed line goes on a line of its own after a meta file that ends mid-line', async (t) => {
    const repo = delegateRepo(t, { user: CLI });
    const stand = answersAndHangs(repo);
    await killed(t, repo, stand, 'a', 'lets delegate: half a li');
    assert.equal(ended(await waitFor(repo, ['a'])).exit, 4);
    assert.equal(readFileSync(metaOf(repo, 'a'), 'utf8'), `lets delegate: half a li\n${KILLED}`);
  });

  test('a killed step counts as ended when it is found, after a step that recorded its end', async (t) => {
    const repo = delegateRepo(t, { user: CLI });
    const stand = answersAndHangs(repo);
    // a dies before b starts, so b comes first only when a ends when found.
    await killed(t, repo, stand, 'a');
    await done(t, repo, 'b');
    assert.deepEqual(ended(await waitFor(repo, ['a', 'b'])), { name: 'b', exit: 0 });
  });

  test('an unknown name, and no name, are exit 2, naming what is wrong', async (t) => {
    const repo = delegateRepo(t, { user: CLI });
    answersAndHangs(repo);
    await done(t, repo, 'a');
    const unknown = await waitFor(repo, ['a', 'c-story']);
    assert.equal(unknown.code, 2, unknown.output);
    assert.equal(unknown.stdout, '');
    assert.match(unknown.stderr, /c-story/);
    const none = await waitFor(repo, []);
    assert.equal(none.code, 2, none.output);
    assert.equal(none.stdout, '');
    assert.match(none.stderr, /--name/);
  });

  test('a step that ends before the time limit is named at exit 0, well inside it', async (t) => {
    const repo = delegateRepo(t, { user: CLI });
    answersAndHangs(repo);
    await started(t, repo, named('a'));
    const begun = performance.now();
    assert.deepEqual(ended(await waitFor(repo, ['a'], { timeoutMinutes: 1 })), { name: 'a', exit: 0 });
    const elapsed = performance.now() - begun;
    assert.ok(elapsed < 30_000, `step wait took ${elapsed} ms`);
  });

  // A story's <name>-story can be longer than a session name's 32 characters.
  test('two names longer than 32 characters that share their first 32 each start, and are named as they were started', async (t) => {
    const repo = delegateRepo(t, { user: CLI });
    answersAndHangs(repo);
    const names = ['openspec-cli-is-the-projects-own-story', 'openspec-cli-is-the-projects-own-other-story'];
    for (const name of names) assert.equal((await started(t, repo, named(name))).name, name);
    for (const name of names) assert.deepEqual(ended(await waitFor(repo, [name])), { name, exit: 0 });
  });
});
