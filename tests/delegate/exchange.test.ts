// One whole exchange of messages in a lets-go run, through every command that
// has a part in it: the build disputes a test, the test writer's session goes
// on and replies, the build goes on with the reply, the coordinator decides a
// second dispute, and the run ends. step run is in this process, with a
// resolver that can continue a session, as in-process.ts says; the other
// commands run lets as a program.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { assignmentsLine, messageOf, readRun, startRun } from '../go/assignment-record.ts';
import { PULL_REQUEST_GH } from '../go/pull-request-gh.ts';
import { git, sharedState, standIn, tempDir } from '../support/lets.ts';
import { DONE, inProcess, recordOf, reportOf, section } from './in-process.ts';
import { PROMPT } from './repo.ts';
import { ending } from './steps.ts';

const GOAL = '486';
const TEST = 'team-messages-test';
const BUILD = 'team-messages-build';
const BODY = 'Closes #486\n';

test('a dispute goes through the sessions that did the work, the coordinator decides the next one, and the record and the pull request keep both', async (t) => {
  let dispute = '';
  const w = inProcess(t, [
    DONE,
    ending('outcome: needs-input\nmessages:\n  - to: test\n    text: THE KEY IS WRONG.\n    evidence: The scenario names plan.\n'),
    () => ending(`outcome: done\nevidence: [commit 4d5e6f7]\nmessages:\n  - to: build\n    text: CHANGED IN 4d5e6f7.\n    evidence: The scenario A plan commit.\n    answers: "${dispute}"\n`),
    ending('outcome: done\nevidence: [commit 5e6f7a8]\nmessages:\n  - to: plan\n    text: THE DESIGN IS TOO SLOW.\n    evidence: design.md, D-4.\n'),
  ]);
  const root = w.repo.cwd;
  const branch = git(root, 'branch', '--show-current').stdout.trim();
  const shared = sharedState(join(tempDir(t), 'shared'), { pr: { branch, number: 487, body: BODY, state: 'OPEN', isDraft: true, baseRefName: 'main' } });
  standIn(w.repo.standIns, 'gh', [{ args: ['pr'], prefix: true, answer: { module: PULL_REQUEST_GH, name: 'answer' } }], { shared });
  await startRun(w.repo.run, GOAL);

  reportOf(await w.run({ for: 'test', name: TEST }));
  const asked = reportOf(await w.run());
  dispute = asked.messages[0].id;
  let record = await readRun(w.repo.run, GOAL);
  assert.deepEqual([messageOf(record, dispute).open, record.assignments.at(-1)!.waits], [true, true]);

  const answered = await w.run({ for: 'test', name: TEST, messages: [dispute], reason: 'It is about a test of the test writer.' });
  const reply = reportOf(answered).messages[0].id;
  assert.equal(recordOf(answered).continued, true);
  const toTest = w.asked[2];
  assert.deepEqual([toTest.method, toTest.method === 'resume' && toTest.handle.id], ['resume', 'new-1']);
  assert.ok(section(toTest.text, '## Messages').includes('THE KEY IS WRONG.') && !toTest.text.includes(PROMPT), toTest.text);

  const built = reportOf(await w.run({ messages: [reply], reason: 'It answers the message of the build.' }));
  const toBuild = w.asked[3];
  assert.deepEqual([toBuild.method, toBuild.method === 'resume' && toBuild.handle.id], ['resume', 'new-2']);
  assert.ok(section(toBuild.text, '## Messages').includes('CHANGED IN 4d5e6f7.'), toBuild.text);

  const second = built.messages[0].id;
  const reason = 'The design stands: no requirement names a time limit.';
  const decided = await w.repo.run(['go', 'message', 'settle', second, '--result', 'decided', '--reason', reason]);
  assert.equal(decided.code, 0, decided.output);
  writeFileSync(join(root, 'decision.md'), 'KEEP THE DESIGN.\n');
  const written = await w.repo.run(['go', 'message', 'write', '--to', 'build', '--answers', second, '--text-file', 'decision.md']);
  assert.equal(written.code, 0, written.output);
  const decision = JSON.parse(written.stdout).id;
  assert.equal((await w.repo.run(['go', 'message', 'settle', decision, '--result', 'no-work', '--reason', 'The build is done.'])).code, 0);

  const ended = assignmentsLine(await w.repo.run(['go', 'assignments', GOAL, '--end']));
  record = assignmentsLine(await w.repo.run(['go', 'assignments']));
  assert.deepEqual(record, ended);
  assert.equal(record.state, 'closed');
  assert.deepEqual(record.messages.map(({ id, from, to, answers, replyTo, result, sentTo, open }) => [id, from, to, answers, replyTo, result, sentTo, open]), [
    [dispute, 'build', 'test', null, null, 'passed-on', TEST, false],
    [reply, 'test', 'build', dispute, BUILD, 'passed-on', BUILD, false],
    [second, 'build', 'plan', null, null, 'decided', null, false],
    [decision, 'coordinator', 'build', second, BUILD, 'no-work', null, false],
  ]);
  const texts = ['THE KEY IS WRONG.', 'CHANGED IN 4d5e6f7.', 'THE DESIGN IS TOO SLOW.', 'KEEP THE DESIGN.'];
  record.messages.forEach(({ file }, i) => assert.ok(readFileSync(file, 'utf8').startsWith(texts[i]), file));
  assert.deepEqual(record.assignments.map(({ session, continued, waits }) => [session, continued, waits]),
    [[TEST, null, false], [BUILD, null, false], [TEST, true, false], [BUILD, true, false]]);

  const body: string = shared.read().pr.body;
  assert.ok(body.startsWith(BODY) && body.includes(`\n## Coordinator decisions\n\n- Message ${second}, ${BUILD} to plan: ${reason}\n`), body);
});
