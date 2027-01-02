// The messages of a lets-go run and lets delegate step run: what it records
// of a report, which session gets a message, and what that session reads. A
// run that needs a resolver that continues a session is in this process, as
// in-process.ts says; the others run lets as a program. Each test reads what
// was recorded with lets go assignments.
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, test, type TestContext } from 'node:test';
import type { EndEvent, RecordEvent } from '../../lets/src/delegate/assignment-record.ts';
import type { Intent } from '../../lets/src/delegate/intents.ts';
import type { StepOptions } from '../../lets/src/delegate/step.ts';
import { Refused, SessionFailed, SpawnError } from '../../lets/src/resolvers/kit/errors.ts';
import { addEvents, AT, ended, handedBack, messageFile, messageOf, readRun, recordText, reportFile, settled, started, startRun, states, writeMessage, writeRun } from '../go/assignment-record.ts';
import { claude, git } from '../support/lets.ts';
import { DONE, headings, inProcess, type InProcess, recordOf, reportOf, section, type Session } from './in-process.ts';
import { delegateRepo, PROMPT } from './repo.ts';
import { claudeWrite, ending, stepRun, stepStart } from './steps.ts';

const GOAL = '486';
const PLAN = 'team-messages-plan';
const TEST = 'team-messages-test';
const BUILD = 'team-messages-build';
const REVIEWER = 'team-messages-plan-review';
const ID = '3f2a9c1d';
const SECOND = '77b0c1e2';
const THIRD = '5e6f7a8b';
const THREAD = { kind: 'thread', id: 't-1' };
const REASON = 'It is about the work of this session.';
const ANSWERS = '- question: Which flag name?\n  answer: --quiet\n';

/** A final message whose report holds one message, as the lines of `yaml`, and no question. */
const sends = (...yaml: string[]) => ending(`outcome: needs-input\nmessages:\n  - ${yaml.join('\n    ')}\n`);
const TO_TEST = ['to: test', 'text: The test reads another line.', 'evidence: The scenario A plan commit expects plan.'];

/** The events of a session that got `ids` and ended, by t3 in the thread t-1 with a done report, unless `over` says otherwise. */
function got(root: string, session: string, role: Intent, pid: number, ids: string[] = [], over: Partial<EndEvent> = {}): RecordEvent[] {
  return [
    started(session, pid, { role, checkout: root, ...(ids.length > 0 && { messages: ids }) }),
    ...ids.map((id) => settled(id, 'passed-on', { session, pid, reason: `why ${id}` })),
    ended(session, pid, { resolver: 't3', model: 'claude-opus-5-5', handle: THREAD, ...over }),
  ];
}

/** A run on 486 whose record holds what `events` gives for the repository's root, with `sessions` as in `inProcess`. */
function running(t: TestContext, events: (root: string) => RecordEvent[], sessions: Session[] = []): InProcess {
  const w = inProcess(t, sessions);
  writeRun(w.repo.cwd, GOAL, events(w.repo.cwd));
  writeFileSync(join(w.repo.cwd, 'a.yaml'), ANSWERS);
  return w;
}

const record = (w: InProcess) => readRun(w.repo.run, GOAL);
const lastOf = async (w: InProcess) => (await record(w)).assignments.at(-1)!;
/** The options that give `ids` to the session `name` of the role `role`. */
const give = (role: Intent, name: string, ...ids: string[]): Partial<StepOptions> => ({ for: role, name, messages: ids, reason: REASON });
/** The ids of the messages in the `## Messages` section of `text`, in order, as `writeMessage` wrote their texts. */
const given = (text: string) => [...section(text, '## Messages').matchAll(/TEXT ([0-9a-f]{8})/g)].map((match) => match[1]);
const fold = (text: string) => text.replace(/\s+/g, ' ');

describe('step run records the messages of a report', () => {
  test('a message of the build is printed with its id, is open in the record, and keeps its text in a file', async (t) => {
    const w = running(t, () => [], [sends(...TO_TEST)]);
    const result = await w.run();
    const report = reportOf(result);
    assert.match(result.stdout, /^\{"outcome":"needs-input","messages":\[\{"id":"[0-9a-f]{8}","to":"test","text":"/);
    assert.deepEqual(Object.keys(report), ['outcome', 'messages']);
    const [{ id, ...message }] = report.messages;
    assert.deepEqual(message, { to: 'test', text: 'The test reads another line.', evidence: 'The scenario A plan commit expects plan.' });
    const line = await record(w);
    const { from, session, to, answers, open, file, checkout } = messageOf(line, id);
    assert.deepEqual({ from, session, to, answers, open, file, checkout },
      { from: 'build', session: BUILD, to: 'test', answers: null, open: true, file: messageFile(w.repo.cwd, id), checkout: w.repo.cwd });
    assert.match(readFileSync(file, 'utf8'), /^The test reads another line\.\n+Evidence:\n+The scenario A plan commit expects plan\.\n*$/);
    assert.equal(line.assignments[0].waits, true);
    assert.equal(readFileSync(reportFile(w.repo.cwd, BUILD), 'utf8').trim(), result.stdout.trim());
  });

  test('a done report keeps its evidence, its date and its messages, and a failed report records none', async (t) => {
    const messages = 'messages:\n  - to: build\n    text: a\n    evidence: b\n  - to: plan\n    text: c\n    evidence: d\n    answers: 3f2a9c1d\n';
    const w = running(t, (root) => [writeMessage(root, ID, { from: 'plan', session: PLAN, to: 'test' })],
      [ending(`outcome: done\nevidence:\n  - "commit 3f2a1c0"\n${messages}`), ending(`outcome: failed\nreason: no\n${messages}`)]);
    const report = reportOf(await w.run({ for: 'test', name: TEST }));
    assert.deepEqual(report.evidence, ['commit 3f2a1c0']);
    assert.ok('date' in report);
    assert.deepEqual(report.messages.map(({ id, ...rest }: { id: string }) => rest), [{ to: 'build', text: 'a', evidence: 'b' }, { to: 'plan', text: 'c', evidence: 'd', answers: ID }]);
    const recorded = (await record(w)).messages!;
    assert.deepEqual(recorded.map(({ id, to, replyTo }) => [id, to, replyTo]), [[ID, 'test', null], [report.messages[0].id, 'build', null], [report.messages[1].id, 'plan', PLAN]]);
    assert.deepEqual(reportOf(await w.run({ for: 'test', name: TEST })), { outcome: 'failed', reason: 'no' });
    assert.equal((await record(w)).messages!.length, 3);
  });

  test('a long message is whole in its file, and every line of the record stays under 4,096 bytes', async (t) => {
    const text = 'é'.repeat(6000);
    const w = running(t, () => [], [sends('to: test', `text: ${text}`, 'evidence: b')]);
    const [{ id }] = reportOf(await w.run()).messages;
    assert.ok(readFileSync(messageFile(w.repo.cwd, id), 'utf8').startsWith(text));
    for (const line of recordText(w.repo.cwd, GOAL)!.split('\n')) assert.ok(Buffer.byteLength(line) < 4096, `${Buffer.byteLength(line)} bytes`);
  });

  test('the whole exchange can be read after the run has ended', async (t) => {
    let first = '';
    const w = running(t, () => [], [
      sends(...TO_TEST),
      () => ending(`outcome: done\nevidence: [commit 4d5e6f7]\nmessages:\n  - to: build\n    text: The test is right.\n    evidence: The scenario.\n    answers: ${first}\n`),
    ]);
    first = reportOf(await w.run()).messages[0].id;
    const second = reportOf(await w.run(give('test', TEST, first))).messages[0].id;
    assert.equal((await w.repo.run(['go', 'assignments', GOAL, '--end'])).code, 0);
    const { state, messages } = await record(w);
    assert.equal(state, 'closed');
    assert.deepEqual(messages!.map(({ id, replyTo }) => [id, replyTo]), [[first, null], [second, BUILD]]);
    const texts = [['The test reads another line.', 'The scenario A plan commit expects plan.'], ['The test is right.', 'The scenario.']];
    messages!.forEach(({ file }, i) => {
      const kept = readFileSync(file, 'utf8');
      for (const text of texts[i]) assert.ok(kept.includes(text), `${text} in ${kept}`);
    });
  });

  test('outside a run, a message is printed with no id and nothing is written for it', async (t) => {
    const w = inProcess(t, [sends(...TO_TEST)]);
    assert.deepEqual(reportOf(await w.run()).messages, [{ to: 'test', text: 'The test reads another line.', evidence: 'The scenario A plan commit expects plan.' }]);
    assert.equal(existsSync(join(w.repo.cwd, '.workspace', 'lets-go')), false);
  });

  test('a message or a report that cannot be written is said on stderr, and the report and the exit code stay', async (t) => {
    const w = running(t, () => [], [sends(...TO_TEST)]);
    for (const path of [messageFile(w.repo.cwd, ID), reportFile(w.repo.cwd, BUILD)]) writeFileSync(dirname(path), 'a file, not a folder\n');
    const result = await w.run();
    assert.deepEqual(Object.keys(reportOf(result).messages[0]), ['to', 'text', 'evidence']);
    assert.ok(result.stderr.includes(dirname(messageFile(w.repo.cwd, ID))), result.stderr);
    assert.ok(result.stderr.includes(dirname(reportFile(w.repo.cwd, BUILD))), result.stderr);
    assert.deepEqual((await record(w)).messages, []);
  });
});

describe('step read records the messages of a hand-off', () => {
  const READ = ['delegate', 'step', 'read', '--message-file', 'm.md'];
  const MESSAGE = { to: 'plan', text: 'The plan is wrong.', evidence: 'design.md names no key.' };
  const FINAL = ending('outcome: done\nevidence:\n  - "commit 3f2a1c0"\nmessages:\n  - to: plan\n    text: The plan is wrong.\n    evidence: design.md names no key.\n');

  test('the message is recorded for the one session that is handed back, and its report is kept', async (t) => {
    const repo = delegateRepo(t);
    writeFileSync(join(repo.cwd, 'm.md'), FINAL);
    writeRun(repo.cwd, GOAL, [started(BUILD, 101, { role: 'build', checkout: repo.cwd }), handedBack(BUILD, 101)]);
    const result = await repo.run(READ);
    const [{ id, ...message }] = reportOf(result).messages;
    assert.deepEqual(message, MESSAGE);
    const line = await readRun(repo.run, GOAL);
    const { from, session, to, open } = messageOf(line, id);
    assert.deepEqual({ from, session, to, open }, { from: 'build', session: BUILD, to: 'plan', open: true });
    assert.deepEqual(states(line), [[BUILD, 'ended']]);
    assert.equal(readFileSync(reportFile(repo.cwd, BUILD), 'utf8').trim(), result.stdout.trim());
  });

  test('a message that cannot be written has no id, and stderr names the folder', async (t) => {
    const repo = delegateRepo(t);
    writeFileSync(join(repo.cwd, 'm.md'), FINAL);
    writeRun(repo.cwd, GOAL, [started(BUILD, 101, { role: 'build', checkout: repo.cwd }), handedBack(BUILD, 101)]);
    writeFileSync(dirname(messageFile(repo.cwd, ID)), 'a file, not a folder\n');
    const result = await repo.run(READ);
    assert.deepEqual(reportOf(result).messages, [MESSAGE]);
    assert.ok(result.stderr.includes(dirname(messageFile(repo.cwd, ID))), result.stderr);
  });

  test('outside a run, the message is printed with no id', async (t) => {
    const repo = delegateRepo(t);
    writeFileSync(join(repo.cwd, 'm.md'), FINAL);
    const result = await repo.run(READ);
    assert.deepEqual(reportOf(result).messages, [MESSAGE]);
    assert.equal(result.stderr, '');
    assert.equal(existsSync(join(repo.cwd, '.workspace')), false);
  });
});

describe('step run gives a message to a session', () => {
  const sentByBuild = (root: string) => [...got(root, BUILD, 'build', 101, [], { outcome: 'needs-input' }), writeMessage(root, ID, { from: 'build', session: BUILD, to: 'test' })];

  test('a message that goes to its role is passed on, with the reason', async (t) => {
    const w = running(t, sentByBuild);
    assert.equal((await w.run(give('test', TEST, ID))).code, 0);
    const line = await record(w);
    const { result, reason, sentTo, open } = messageOf(line, ID);
    assert.deepEqual({ result, reason, sentTo, open }, { result: 'passed-on', reason: REASON, sentTo: TEST, open: false });
    const last = line.assignments.at(-1)!;
    assert.deepEqual([last.session, last.role, last.messages], [TEST, 'test', [ID]]);
  });

  test('a message that goes to a different role is rerouted', async (t) => {
    const w = running(t, sentByBuild);
    assert.equal((await w.run(give('plan', PLAN, ID))).code, 0);
    const { result, sentTo } = messageOf(await record(w), ID);
    assert.deepEqual([result, sentTo], ['rerouted', PLAN]);
  });

  test('a session can get more than one message, in the order of the options', async (t) => {
    const w = running(t, (root) => [...sentByBuild(root), writeMessage(root, SECOND, { to: 'test' })]);
    assert.equal((await w.run(give('test', TEST, SECOND, ID))).code, 0);
    assert.deepEqual(given(w.asked[0].text), [SECOND, ID]);
    const line = await record(w);
    assert.deepEqual(line.assignments.at(-1)!.messages, [SECOND, ID]);
    for (const id of [ID, SECOND]) assert.equal(messageOf(line, id).sentTo, TEST);
  });

  test('a message stays open when every resolver declines', async (t) => {
    const w = inProcess(t, [], { t3: () => ({ name: 't3', detect: () => false, options: async () => [], run: async () => { throw new Error('asked'); }, finish: async () => {} }) });
    writeRun(w.repo.cwd, GOAL, sentByBuild(w.repo.cwd));
    const result = await w.run(give('test', TEST, ID));
    assert.deepEqual([result.code, result.stdout], [2, ''], result.stderr);
    const { result: last, open } = messageOf(await record(w), ID);
    assert.deepEqual([last, open], ['passed-on', true]);
  });

  // The options of each usage error, and what stderr names.
  const ERRORS: [string, Partial<StepOptions>, string][] = [
    ['a message that the record does not hold', give('test', TEST, '00000000'), '00000000'],
    ['a message that is not open', give('test', TEST, SECOND), SECOND],
    ['a message that is not open after one that is', give('test', TEST, ID, SECOND), SECOND],
    ['no --reason', { ...give('test', TEST, ID), reason: undefined }, '--reason'],
    ['a blank --reason', { ...give('test', TEST, ID), reason: '  ' }, '--reason'],
    ['a --reason of 501 characters', { ...give('test', TEST, ID), reason: 'x'.repeat(501) }, '--reason'],
    ['a --reason with a line break', { ...give('test', TEST, ID), reason: 'a\nb' }, '--reason'],
    ['a --reason with no --message', { for: 'test', name: TEST, reason: REASON }, '--reason'],
    ['a --new-session with no --message', { for: 'test', name: TEST, newSession: true }, '--new-session'],
    ['a message for the shape step', give('shape', 'x-shape', ID), 'shape'],
    ['a message for a story run', give('story', 'x-story', ID), 'story'],
    ['two messages for a reviewer', give('review-plan', REVIEWER, ID, THIRD), '--message'],
  ];
  for (const [name, options, named] of ERRORS) {
    test(`${name} is exit 2: no session starts and nothing is recorded`, async (t) => {
      const w = running(t, (root) => [...sentByBuild(root), writeMessage(root, SECOND), settled(SECOND, 'no-work'), writeMessage(root, THIRD, { to: 'review-plan' })]);
      const text = recordText(w.repo.cwd, GOAL);
      const result = await w.run(options);
      assert.deepEqual([result.code, result.stdout], [2, ''], result.stderr);
      assert.ok(result.stderr.includes(named), `${named} in ${result.stderr}`);
      assert.deepEqual(w.asked, []);
      assert.equal(recordText(w.repo.cwd, GOAL), text);
    });
  }

  test('a message with no open record is exit 2, and no session starts', async (t) => {
    const w = inProcess(t);
    const result = await w.run(give('test', TEST, ID));
    assert.deepEqual([result.code, result.stdout], [2, ''], result.stderr);
    assert.match(result.stderr, /\brecord\b|\brun\b/);
    assert.deepEqual(w.asked, []);
  });

  test('the command takes --message, which step start does not', async (t) => {
    const repo = delegateRepo(t, { user: 'version: 5\ndelegate: { resolvers: [cli] }\n' });
    const stand = claude(repo.standIns, { rows: [{ args: claudeWrite(), stdout: DONE }] });
    writeRun(repo.cwd, GOAL, sentByBuild(repo.cwd));
    const flags = ['--message', ID, '--reason', REASON];
    const background = await repo.run([...stepStart({ for: 'test', name: TEST }), ...flags]);
    assert.equal(background.code, 2, background.output);
    assert.match(background.stderr, /--message/);
    assert.deepEqual(stand.calls(), []);
    const result = await repo.run([...stepRun({ for: 'test', name: TEST }), ...flags]);
    assert.equal(result.code, 0, result.output);
    assert.equal(stand.calls().length, 1);
    assert.equal(messageOf(await readRun(repo.run, GOAL), ID).sentTo, TEST);
  });
});

describe('step run continues the session that did the work', () => {
  test('the session goes on: it gets only the messages, and its record line names its own model and handle', async (t) => {
    const w = running(t, (root) => [...got(root, TEST, 'test', 101), writeMessage(root, ID, { from: 'build', session: BUILD, to: 'test' })]);
    const result = await w.run(give('test', TEST, ID));
    assert.equal(reportOf(result).outcome, 'done');
    assert.deepEqual(w.asked.map(({ method }) => method), ['resume']);
    const [asked] = w.asked;
    assert.deepEqual(asked.method === 'resume' && asked.handle, THREAD);
    assert.ok(asked.text.startsWith('## Messages'), asked.text);
    assert.deepEqual(headings(asked.text), ['## Messages']);
    assert.deepEqual(given(asked.text), [ID]);
    assert.ok(!asked.text.includes(PROMPT.trim()), asked.text);
    const line = recordOf(result);
    assert.deepEqual(Object.keys(line), ['for', 'resolver', 'family', 'model', 'handle', 'continued', 'durationSeconds']);
    assert.deepEqual([line.model, line.handle, line.continued], ['claude-opus-5-5', THREAD, true]);
    const last = await lastOf(w);
    assert.deepEqual([last.model, last.handle, last.continued], ['claude-opus-5-5', THREAD, true]);
  });

  test('a session that goes on gets the answers after the messages', async (t) => {
    const w = running(t, (root) => [...got(root, BUILD, 'build', 101, [], { outcome: 'needs-input' }), writeMessage(root, SECOND, { from: 'test', session: TEST, to: 'build' })]);
    reportOf(await w.run({ ...give('build', BUILD, SECOND), answersFile: 'a.yaml' }));
    assert.deepEqual(w.asked.map(({ method }) => method), ['resume']);
    assert.deepEqual(headings(w.asked[0].text), ['## Messages', '## Answers']);
    const answers = section(w.asked[0].text, '## Answers');
    assert.ok(answers.includes('Which flag name?') && answers.includes('--quiet'), answers);
  });

  test('the last session of the name and the role goes on, also one that an earlier run on the goal started', async (t) => {
    const w = running(t, (root) => [
      ...got(root, TEST, 'test', 101, [], { handle: { kind: 'thread', id: 't-0' } }), ...got(root, TEST, 'test', 102),
      ...got(root, TEST, 'plan', 103, [], { handle: { kind: 'thread', id: 't-9' } }),
      { event: 'run', at: AT }, writeMessage(root, ID, { to: 'test' }),
    ]);
    reportOf(await w.run(give('test', TEST, ID)));
    assert.deepEqual(w.asked.map((asked) => asked.method === 'resume' && asked.handle), [THREAD]);
  });

  test('a new session gets the whole prompt, with the last report of the earlier one', async (t) => {
    const w = inProcess(t, [ending('outcome: done\nevidence:\n  - "commit 1a2b3c4, the first build"\n')], { user: 'version: 5\ndelegate: { resolvers: [t3] }\nteam: { default: { instructions: Write short sentences. } }\n' });
    writeRun(w.repo.cwd, GOAL);
    writeFileSync(join(w.repo.cwd, 'a.yaml'), ANSWERS);
    reportOf(await w.run());
    addEvents(w.repo.cwd, GOAL, writeMessage(w.repo.cwd, ID));
    const result = await w.run({ ...give('build', BUILD, ID), newSession: true, answersFile: 'a.yaml', models: ['gpt/gpt-6-astra'] });
    const [first, second] = w.asked;
    assert.deepEqual([second.method, second.method === 'new' && second.model], ['new', 'gpt-6-astra']);
    assert.ok(second.text.startsWith(PROMPT), second.text);
    assert.deepEqual(headings(second.text), ['## Operator instructions', '## Author', '## Earlier report', '## Messages', '## Answers']);
    assert.ok(section(second.text, '## Earlier report').includes('commit 1a2b3c4, the first build'), second.text);
    assert.equal(section(second.text, '## Operator instructions'), section(first.text, '## Operator instructions'));
    const line = recordOf(result);
    assert.deepEqual([line.model, line.continued, line.handle], ['gpt-6-astra', false, { kind: 'thread', id: 'new-2' }]);
    assert.equal((await lastOf(w)).continued, false);
  });

  // Each record after which no resolver is asked to continue, and the options that differ.
  const NEW: [string, (root: string) => RecordEvent[], Partial<StepOptions>][] = [
    ['the coordinator wants a new session', (root) => got(root, TEST, 'test', 101), { newSession: true }],
    ['its checkout is gone', (root) => got(join(root, 'gone'), TEST, 'test', 101), {}],
    ['its last turn ended with exit 4', (root) => [...got(root, TEST, 'test', 101), ...got(root, TEST, 'test', 102, [], { exit: 4, outcome: null, handle: null })], {}],
    ['its last turn ended with exit 6', (root) => [...got(root, TEST, 'test', 101), ...got(root, TEST, 'test', 102, [], { exit: 6, outcome: null, handle: null })], {}],
    ['a command-line tool had it', (root) => got(root, TEST, 'test', 101, [], { resolver: 'cli', handle: { kind: 'process', id: TEST } }), {}],
    ['only a different role had its name', (root) => got(root, TEST, 'plan', 101), {}],
    ['the record holds no session of it', () => [], {}],
  ];
  for (const [why, events, options] of NEW) {
    test(`a new session starts when ${why}`, async (t) => {
      const w = running(t, (root) => [...events(root), writeMessage(root, ID, { to: 'test' })]);
      const result = await w.run({ ...give('test', TEST, ID), ...options });
      assert.deepEqual(w.asked.map(({ method }) => method), ['new'], result.stderr);
      assert.ok(w.asked[0].text.startsWith(PROMPT), w.asked[0].text);
      assert.deepEqual(given(w.asked[0].text), [ID]);
      assert.equal(recordOf(result).continued, false);
    });
  }

  test('a report that an earlier run left is not the earlier report of a new session', async (t) => {
    const w = running(t, (root) => [writeMessage(root, ID)]);
    mkdirSync(dirname(reportFile(w.repo.cwd, BUILD)), { recursive: true });
    writeFileSync(reportFile(w.repo.cwd, BUILD), '{"outcome":"done","evidence":["AN OLD REPORT"]}\n');
    reportOf(await w.run(give('build', BUILD, ID)));
    const earlier = section(w.asked[0].text, '## Earlier report');
    assert.ok(!w.asked[0].text.includes('AN OLD REPORT'), w.asked[0].text);
    assert.match(earlier, /\b(?:none|no)\b/i);
  });

  test('when the resolver refuses to continue, stderr says why and a new session gets the whole prompt', async (t) => {
    const w = running(t, (root) => [...got(root, TEST, 'test', 101), writeMessage(root, ID, { to: 'test' })], [new Refused('the thread t-1 is deleted')]);
    const result = await w.run(give('test', TEST, ID));
    assert.equal(reportOf(result).outcome, 'done');
    assert.ok(result.stderr.includes('the thread t-1 is deleted'), result.stderr);
    assert.deepEqual(w.asked.map(({ method }) => method), ['resume', 'new']);
    assert.ok(w.asked[1].text.startsWith(PROMPT), w.asked[1].text);
    assert.equal(recordOf(result).continued, false);
    assert.equal(messageOf(await record(w), ID).open, false);
  });

  test('when nobody knows what the session did, the exit code is 4, no other session starts and the message is open', async (t) => {
    const w = running(t, (root) => [...got(root, TEST, 'test', 101), writeMessage(root, ID, { to: 'test' })], [new SpawnError('no reply')]);
    const result = await w.run(give('test', TEST, ID));
    assert.deepEqual([result.code, result.stdout], [4, '']);
    assert.deepEqual(w.asked.map(({ method }) => method), ['resume']);
    assert.equal(messageOf(await record(w), ID).open, true);
    // The next one is a new session, since nobody knows what this one did.
    reportOf(await w.run(give('test', TEST, ID)));
    assert.deepEqual(w.asked.map(({ method }) => method), ['resume', 'new']);
  });
});

describe('a new session also gets the messages of a session that waited', () => {
  const texts = (root: string) => [writeMessage(root, ID, { from: 'build', session: BUILD, to: 'plan' }), writeMessage(root, SECOND, { from: 'test', session: TEST, to: 'plan' }), writeMessage(root, THIRD, { to: 'plan' })];
  const waits: Partial<EndEvent> = { outcome: 'needs-input' };
  const byTool: Partial<EndEvent> = { ...waits, resolver: 'cli', handle: { kind: 'process', id: PLAN } };

  test('a run with answers only is a new session, with the earlier report, the message and the answers', async (t) => {
    const w = running(t, (root) => [...texts(root), ...got(root, PLAN, 'plan', 101, [ID], waits)]);
    reportOf(await w.run({ for: 'plan', name: PLAN, answersFile: 'a.yaml' }));
    assert.deepEqual(w.asked.map(({ method }) => method), ['new']);
    assert.deepEqual(headings(w.asked[0].text).filter((heading) => heading !== '## Author'), ['## Earlier report', '## Messages', '## Answers']);
    assert.deepEqual(given(w.asked[0].text), [ID]);
    const line = await record(w);
    assert.deepEqual(line.assignments.at(-1)!.messages, [ID]);
    const { result, reason, sentTo } = messageOf(line, ID);
    assert.deepEqual([result, reason, sentTo], ['passed-on', `why ${ID}`, PLAN]);
  });

  test('the messages since the last done report come first, in the order the session got them, each once', async (t) => {
    const w = running(t, (root) => [...texts(root), ...got(root, PLAN, 'plan', 101, [THIRD]), ...got(root, PLAN, 'plan', 102, [ID], byTool)]);
    reportOf(await w.run(give('plan', PLAN, SECOND)));
    assert.deepEqual(given(w.asked[0].text), [ID, SECOND]);
    assert.deepEqual((await lastOf(w)).messages, [ID, SECOND]);
    // That session ended done, so nothing is left for a run with no message.
    reportOf(await w.run({ for: 'plan', name: PLAN }));
    assert.ok(!headings(w.asked[1].text).includes('## Messages'), w.asked[1].text);
    assert.deepEqual((await lastOf(w)).messages, []);
  });

  test('a session that continued twice leaves the messages of both turns', async (t) => {
    const w = running(t, (root) => [...texts(root), ...got(root, PLAN, 'plan', 101, [ID], waits), ...got(root, PLAN, 'plan', 102, [SECOND], { ...waits, continued: true })]);
    reportOf(await w.run({ for: 'plan', name: PLAN, answersFile: 'a.yaml' }));
    assert.deepEqual(given(w.asked[0].text), [ID, SECOND]);
    assert.deepEqual((await lastOf(w)).messages, [ID, SECOND]);
  });

  test('a message that --message names again after an unknown outcome is given once', async (t) => {
    const w = running(t, (root) => [...texts(root), ...got(root, PLAN, 'plan', 101, [ID], waits), ...got(root, PLAN, 'plan', 102, [SECOND], { exit: 4, outcome: null, handle: null })]);
    reportOf(await w.run(give('plan', PLAN, SECOND)));
    assert.deepEqual(given(w.asked[0].text), [ID, SECOND]);
    assert.deepEqual((await lastOf(w)).messages, [ID, SECOND]);
  });

  test('a message that then went to a different session, or was settled, is not given again', async (t) => {
    const w = running(t, (root) => [
      ...texts(root), started(PLAN, 101, { checkout: root, messages: [ID, THIRD] }), ...[ID, THIRD].map((id) => settled(id, 'passed-on', { session: PLAN, pid: 101 })), { event: 'lost', at: AT, session: PLAN, pid: 101 },
      ...got(root, BUILD, 'build', 102, [ID]), settled(THIRD, 'answered'),
    ]);
    reportOf(await w.run(give('plan', PLAN, SECOND)));
    assert.deepEqual(given(w.asked[0].text), [SECOND]);
    assert.equal(messageOf(await record(w), ID).sentTo, BUILD);
  });

  test('a session that goes on gets only the new message', async (t) => {
    const w = running(t, (root) => [...texts(root), ...got(root, PLAN, 'plan', 101, [SECOND], waits)]);
    reportOf(await w.run(give('plan', PLAN, THIRD)));
    assert.deepEqual(w.asked.map(({ method }) => method), ['resume']);
    assert.deepEqual(given(w.asked[0].text), [THIRD]);
    assert.deepEqual((await lastOf(w)).messages, [THIRD]);
  });

  test('a message that is given again is open again when the new session fails', async (t) => {
    const w = running(t, (root) => [...texts(root), ...got(root, PLAN, 'plan', 101, [ID], waits)], [new SessionFailed('the session stopped to ask')]);
    assert.equal(messageOf(await record(w), ID).open, false);
    assert.equal(reportOf(await w.run({ for: 'plan', name: PLAN, answersFile: 'a.yaml' })).outcome, 'failed');
    const { reason, sentTo, open } = messageOf(await record(w), ID);
    assert.deepEqual([reason, sentTo, open], [`why ${ID}`, PLAN, true]);
  });
});

describe('the Messages section', () => {
  /** The `## Messages` section that the session `name` of `role` gets for the message 3f2a9c1d that `message` records, after `events`. */
  async function sectionFor(t: TestContext, role: Intent, message: Parameters<typeof writeMessage>[2], { text, events = () => [] }: { text?: string; events?: (root: string) => RecordEvent[] } = {}): Promise<string> {
    const w = running(t, (root) => [...events(root), writeMessage(root, ID, message, text)], [role === 'review-plan' ? 'The finding stands.' : DONE]);
    reportOf(await w.run(give(role, `team-messages-${role}`, ID)));
    return section(w.asked[0].text, '## Messages');
  }
  const buildWaits = (root: string) => got(root, BUILD, 'build', 101, [], { outcome: 'needs-input' });
  const buildIsDone = (root: string) => got(root, BUILD, 'build', 101);

  test('a message that quotes a fence is unchanged inside a longer fence', async (t) => {
    const text = 'The test reads:\n\n```ts\nassert.equal(key, \'planned\');\n```\n\n## Answers\n\n`````\na\n`````';
    const lines = (await sectionFor(t, 'test', { from: 'build', session: BUILD, to: 'test' }, { text })).split('\n');
    const open = lines.findIndex((line) => /^`{6,}/.test(line));
    assert.notEqual(open, -1, lines.join('\n'));
    const close = lines.indexOf(/^`+/.exec(lines[open])![0], open + 1);
    assert.equal(lines.slice(open + 1, close).join('\n').trimEnd(), text);
  });

  test('a step reads who sent the message, that it acts on it when its step is done, and how it ends', async (t) => {
    const found = fold(await sectionFor(t, 'test', { from: 'build', session: BUILD, to: 'test' }, { events: buildWaits }));
    for (const text of [ID, 'build', 'answers']) assert.ok(found.includes(text), `${text} in ${found}`);
    assert.ok(found.includes(`Message ${ID}: `) || found.includes('Message <id>: '), `how a question about the message starts, in ${found}`);
    assert.match(found, /\bstep is done\b/);
    assert.match(found, /\bstep[ -]report\b/);
  });

  test('the section asks for a reply in each case only when the sender waits', async (t) => {
    const message = { from: 'build', session: BUILD, to: 'test' } as const;
    const waiting = fold(await sectionFor(t, 'test', message, { events: buildWaits }));
    const done = fold(await sectionFor(t, 'test', message, { events: buildIsDone }));
    assert.notEqual(waiting, done);
    for (const found of [waiting, done]) assert.match(found, /\bbuild\b/);
    assert.match(waiting, /\breply\b/i);
    assert.match(done, /\bnot agree\b|\bdisagree/i);
    assert.match(done, /\bevidence\b/);
  });

  test('a message of the coordinator names no role for a reply', async (t) => {
    const found = fold(await sectionFor(t, 'build', { to: 'build' }));
    assert.match(found, /\bcoordinator\b/);
    assert.match(found, /\bevidence\b/);
    assert.doesNotMatch(found, /\b(?:reply|replies) to (?:the )?(?:role )?`?(?:plan|review-plan|build|test|review-build)\b|\bto: (?:plan|review-plan|build|test|review-build)\b/);
  });

  test('a message that the coordinator replaced still asks for a reply to the role of the first sender', async (t) => {
    const w = running(t, (root) => [...buildWaits(root), writeMessage(root, ID, { from: 'build', session: BUILD, to: 'test' })]);
    writeFileSync(join(w.repo.cwd, 'm.md'), 'TEXT without the code\n');
    const replaced = await w.repo.run(['go', 'message', 'write', '--to', 'test', '--replaces', ID, '--text-file', 'm.md']);
    assert.equal(replaced.code, 0, replaced.output);
    reportOf(await w.run(give('test', TEST, JSON.parse(replaced.stdout).id)));
    const found = section(w.asked[0].text, '## Messages');
    assert.ok(found.includes('TEXT without the code') && !found.includes(`TEXT ${ID}`), found);
    assert.match(found, /\bbuild\b/);
  });

  test('a reviewer is told to answer about its findings, and to review and change nothing', async (t) => {
    const reviewer = fold(await sectionFor(t, 'review-plan', { from: 'plan', session: PLAN, to: 'review-plan' }));
    const step = fold(await sectionFor(t, 'test', { from: 'plan', session: PLAN, to: 'test' }));
    assert.match(reviewer, /\bnothing else\b|\bno other\b/);
    assert.match(reviewer, /\bno file\b|\bnot change (?:a|any) file/);
    assert.match(reviewer, /\bverdict\b/);
    assert.match(reviewer, /\bfinal message\b/);
    // It may say to write no step report, and never asks for one.
    const asksForReport = /(?<!\bno )\bstep[ -]report\b/;
    assert.match(step, asksForReport);
    assert.doesNotMatch(reviewer, asksForReport);
  });
});

describe('a reviewer that gets a message', () => {
  const ANSWER = 'The finding stands: step.ts:40 reads the old value.\n';
  const asked = (root: string) => [...got(root, REVIEWER, 'review-plan', 101), writeMessage(root, ID, { from: 'plan', session: PLAN, to: 'review-plan' })];

  test('its final message is the findings and a reply to the role that asked, with no source family', async (t) => {
    const w = running(t, asked, [ANSWER]);
    const result = await w.run(give('review-plan', REVIEWER, ID));
    const report = reportOf(result);
    assert.deepEqual([report.outcome, report.findings], ['done', ANSWER]);
    const [{ id, ...message }] = report.messages;
    assert.deepEqual(Object.keys(message), ['to', 'text', 'answers']);
    assert.deepEqual([message.to, message.text.trim(), message.answers], ['plan', ANSWER.trim(), ID]);
    const { from, session, to, answers, replyTo, open } = messageOf(await record(w), id);
    assert.deepEqual({ from, session, to, answers, replyTo, open }, { from: 'review-plan', session: REVIEWER, to: 'plan', answers: ID, replyTo: PLAN, open: true });
    assert.deepEqual(w.asked.map(({ method }) => method), ['resume']);
    const line = recordOf(result);
    assert.deepEqual(Object.keys(line), ['for', 'resolver', 'family', 'model', 'independent', 'handle', 'continued', 'checkout', 'commit', 'gitClean', 'durationSeconds']);
    assert.deepEqual([line.independent, line.continued, line.gitClean], [null, true, true]);
  });

  test('a new session that answers for the reviewer needs no source family, and says that it is new', async (t) => {
    const w = running(t, (root) => asked(root).slice(-1), [ANSWER]);
    const result = await w.run(give('review-plan', REVIEWER, ID));
    assert.equal(reportOf(result).messages.length, 1);
    assert.deepEqual([recordOf(result).independent, recordOf(result).continued], [null, false]);
  });

  test('an answer to the coordinator is no message: no session sent the first one', async (t) => {
    const w = running(t, (root) => [writeMessage(root, ID, { to: 'review-plan' })], [ANSWER]);
    const report = reportOf(await w.run(give('review-plan', REVIEWER, ID)));
    assert.equal(report.findings, ANSWER);
    assert.equal('messages' in report, false);
    assert.equal((await record(w)).messages!.length, 1);
  });

  test('a reviewer that changes a file, commits or answers nothing is a failed report, and sends no reply', async (t) => {
    let root = '';
    let head = '';
    const write = () => {
      mkdirSync(join(root, 'src'), { recursive: true });
      writeFileSync(join(root, 'src', 'a.ts'), 'export {};\n');
      return ANSWER;
    };
    const commit = () => {
      write();
      for (const args of [['add', 'src'], ['commit', '-q', '-m', 'fix: a finding']]) assert.equal(git(root, ...args).code, 0);
      head = git(root, 'rev-parse', 'HEAD').stdout.trim();
      return ANSWER;
    };
    const cases: [Session, () => string[]][] = [[write, () => []], [commit, () => [git(root, 'rev-parse', 'HEAD~1').stdout.trim().slice(0, 7), head.slice(0, 7)]], ['  \n', () => []]];
    for (const [session, named] of cases) {
      const w = running(t, asked, [session]);
      root = w.repo.cwd;
      const report = reportOf(await w.run(give('review-plan', REVIEWER, ID)));
      assert.equal(report.outcome, 'failed', JSON.stringify(report));
      for (const text of named()) assert.ok(report.reason.includes(text), `${text} in ${report.reason}`);
      assert.equal('messages' in report, false);
      const line = await record(w);
      assert.equal(line.messages!.length, 1, 'no reply is recorded');
      assert.equal(messageOf(line, ID).open, true);
    }
  });
});

describe('exit 3 with a message', () => {
  const SUBAGENT = 'version: 5\ndelegate: { resolvers: [cli, subagent] }\n';
  const saved = (root: string, name: string, kind: 'prompt' | 'messages') => join(root, '.workspace', 'lets-delegate', `${name}.${kind}.md`);
  const flags = ['--message', ID, '--reason', REASON];

  test('the work was done in a subagent: both texts are saved, and no resolver is asked unless the coordinator wants a new session', async (t) => {
    const repo = delegateRepo(t, { user: SUBAGENT });
    await startRun(repo.run, GOAL);
    const run = stepRun({ for: 'test', name: TEST });
    assert.equal((await repo.run(run)).code, 3);
    writeFileSync(join(repo.cwd, 'm.md'), DONE);
    assert.equal((await repo.run(['delegate', 'step', 'read', '--message-file', 'm.md'])).code, 0);
    addEvents(repo.cwd, GOAL, writeMessage(repo.cwd, ID, { from: 'build', session: BUILD, to: 'test' }));
    // A command-line tool could run a session now, and must not be asked.
    const stand = claude(repo.standIns, { rows: [{ args: claudeWrite(), stdout: DONE }] });

    const result = await repo.run([...run, ...flags]);
    assert.deepEqual([result.code, result.stdout], [3, ''], result.output);
    assert.deepEqual(stand.calls(), []);
    for (const kind of ['prompt', 'messages']) assert.ok(result.stderr.includes(`.workspace/lets-delegate/${TEST}.${kind}.md`), result.stderr);
    const messages = readFileSync(saved(repo.cwd, TEST, 'messages'), 'utf8');
    assert.deepEqual([headings(messages), given(messages), messages.includes(PROMPT)], [['## Messages'], [ID], false]);
    const prompt = readFileSync(saved(repo.cwd, TEST, 'prompt'), 'utf8');
    assert.ok(prompt.startsWith(PROMPT), prompt);
    assert.ok(section(prompt, '## Earlier report').includes('commit 3f2a1c0'), prompt);
    assert.deepEqual(given(prompt), [ID]);
    const line = await readRun(repo.run, GOAL);
    const [handed] = line['handed-back'];
    assert.deepEqual([handed.session, handed.messages, handed.continued], [TEST, [ID], null]);
    assert.equal(messageOf(line, ID).open, false);

    // The subagent reports a failure, so the message is open again.
    writeFileSync(join(repo.cwd, 'm.md'), ending('outcome: failed\nreason: no\n'));
    assert.equal((await repo.run(['delegate', 'step', 'read', '--message-file', 'm.md'])).code, 0);
    const again = await repo.run([...run, ...flags, '--new-session']);
    assert.equal(again.code, 0, again.output);
    assert.equal(stand.calls().length, 1);
  });

  test('a reviewer with a message gets both texts too, and the help names them at exit 3', async (t) => {
    const repo = delegateRepo(t, { user: 'version: 5\ndelegate: { resolvers: [subagent] }\n' });
    writeRun(repo.cwd, GOAL, [writeMessage(repo.cwd, ID, { from: 'plan', session: PLAN, to: 'review-plan' })]);
    const result = await repo.run([...stepRun({ for: 'review-plan', name: REVIEWER }), ...flags]);
    assert.deepEqual([result.code, result.stdout], [3, ''], result.output);
    for (const kind of ['prompt', 'messages'] as const) {
      assert.ok(result.stderr.includes(`.workspace/lets-delegate/${REVIEWER}.${kind}.md`), result.stderr);
      assert.deepEqual(given(readFileSync(saved(repo.cwd, REVIEWER, kind), 'utf8')), [ID]);
    }
    const line = await readRun(repo.run, GOAL);
    assert.deepEqual(states(line), [[REVIEWER, 'ended']]);
    assert.equal(messageOf(line, ID).open, false, 'a subagent of the coordinator has it');
    const help = (await repo.run(['delegate', 'step', 'run', '--help'])).stdout;
    const entry = /^ {2}3 {2}[^]*?(?=^ {2}4 {2})/m.exec(help)?.[0] ?? '';
    assert.ok(entry.includes('--message'), help);
  });
});

test('with no message, a step\'s record line has no continued, and one with a message has it', async (t) => {
  const w = running(t, (root) => [writeMessage(root, ID)]);
  assert.equal('continued' in recordOf(await w.run()), false);
  assert.equal(recordOf(await w.run(give('build', BUILD, ID))).continued, true);
});
