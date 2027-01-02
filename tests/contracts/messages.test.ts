// The texts that tell a delegate and the coordinator what to do with a
// message. Each check reads a name, a command, a section or a line that a spec
// quotes; how the texts read is for review. What the commands themselves do is
// in tests/go/message.test.ts and tests/delegate/messages.test.ts.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { repo } from '../support/lets.ts';
import { readText, skillFiles, skillFolders } from './texts.ts';

const GO = 'skills/lets-go/SKILL.md';
const MESSAGES = 'skills/lets-go/references/messages.md';
const README = 'README.md';

const fold = (text: string) => text.replace(/\s+/g, ' ');
const source = (path: string) => fold(readText(repo, path).source);

/** The text under heading `title` in `path`, up to the next heading of the same or higher level, with whitespace folded. */
function section(path: string, title: string): string {
  const text = readText(repo, path);
  const at = text.headings.findIndex((heading) => heading.text === title);
  assert.notEqual(at, -1, `${path} has a section called ${title}`);
  const next = text.headings.find((heading, index) => index > at && heading.level <= text.headings[at].level);
  return fold(text.source.split('\n').slice(text.headings[at].line, next ? next.line - 1 : undefined).join('\n'));
}

/** Asserts that `text`, which `where` names, holds each of `names`. */
function holds(where: string, text: string, names: string[]): void {
  assert.deepEqual(names.filter((name) => !text.includes(name)), [], `what ${where} does not name`);
}

test('messages.md holds the three procedures, and the loop links Handle the messages', () => {
  const procedures = ['Handle the messages', 'Pass a message on', 'Decide a dispute'];
  const headings = (path: string) => readText(repo, path).headings.map((heading) => heading.text);
  assert.deepEqual(procedures.filter((title) => !headings(MESSAGES).includes(title)), []);
  for (const path of skillFiles(repo, 'skills/lets-go').filter((each) => each !== MESSAGES)) {
    for (const title of procedures) assert.ok(!headings(path).includes(title), `${path} has the heading ${title} too`);
  }
  holds('Give out the work', section(GO, 'Give out the work'), ['(references/messages.md#handle-the-messages)']);
});

test('lets-go reads the open messages from the record, and gives each one a result with lets go message', () => {
  holds(MESSAGES, source(MESSAGES), ['lets go assignments', '`open`', '`checkout`', '`file`', 'lets go message settle', '--result answered', 'no-work', 'lets go message write', '--answers']);
});

test('lets-go finds the sessions that wait, with their last report and their answers', () => {
  holds(MESSAGES, source(MESSAGES), ['`waits`', '.workspace/lets-go/<session>-report.json', '.workspace/lets-go/<session>-answers.yaml', '--answers-file']);
});

test('Pass a message on names the options of lets delegate step run, and how to replace a message that holds code', () => {
  holds('Pass a message on', section(MESSAGES, 'Pass a message on'), ['`replyTo`', '--message', '--reason', '--new-session', '--replaces']);
});

test('the coordinator prints that a reviewer answered, in the line of a message that is done', () => {
  holds(MESSAGES, source(MESSAGES), ['the reviewer answered']);
});

test('Decide a dispute records the decision, and sends what it must not decide to Raise a flag', () => {
  holds('Decide a dispute', section(MESSAGES, 'Decide a dispute'), ['lets go message settle', '--result decided', '(../SKILL.md#raise-a-flag)']);
});

test('a subagent goes on with the text that lets saved, and the answer of a reviewer names its session', () => {
  const subagent = source('skills/lets-go/references/subagent.md');
  holds('subagent.md', subagent, ['.workspace/lets-delegate/<session>.messages.md', '.workspace/lets-delegate/<session>.prompt.md', 'git rev-parse HEAD', 'lets go message write', 'Answer of <session>:']);
});

test('no file of lets-go links a section of the dispute round', () => {
  const files = skillFiles(repo, 'skills/lets-go');
  assert.ok(files.includes(MESSAGES), `${MESSAGES} is there`);
  for (const path of files) for (const gone of ['#run-a-dispute-round', '#act-on-the-rounds-outcome', '#start-the-round', '#after-the-rounds', '#dispute-round']) assert.ok(!source(path).includes(gone), `${path} still links ${gone}`);
});

test('lets-build sends a message about a test, and reads what to do with a message before its table of branch states', () => {
  const path = 'skills/lets-build/SKILL.md';
  const text = source(path);
  holds(path, text, ['to: test', 'to: plan', '`## Messages`', 'Lets-Step: build-contracts', 'lets-test']);
  const table = text.indexOf('| The current branch | `state` | Do |');
  assert.notEqual(table, -1, `${path} has its table of branch states`);
  assert.ok(text.indexOf('`## Messages`') < table, 'the rule for a message comes before the table');
});

test('lets-test answers the messages in its prompt, with the test record as the sign that the step ran', () => {
  const path = 'skills/lets-test/SKILL.md';
  holds('Find where you are', section(path, 'Find where you are'), ['`## Messages`', '`test` record']);
  holds(path, source(path), ['git show <contracts>:<file>', 'Lets-Step: test']);
});

test('lets-plan answers a message with openspec-update-change, and sends one about a test that its edit made old', () => {
  const path = 'skills/lets-plan/SKILL.md';
  holds(path, source(path), ['`## Messages`', '`openspec-update-change`', '`openspec-propose`', 'to: test']);
});

test('a review step names the roles that it sends a message to, and no other skill starts the fix', () => {
  holds('lets-review-plan', source('skills/lets-review-plan/SKILL.md'), ['to: build']);
  holds('lets-review-build', source('skills/lets-review-build/SKILL.md'), ['to: build', 'to: plan', 'to: test']);
});

test('a review step sends a finding that it cannot settle to its reviewer, and reads the answer from its prompt', () => {
  for (const [skill, role] of [['lets-review-plan', 'review-plan'], ['lets-review-build', 'review-build']]) {
    holds(skill, source(`skills/${skill}/SKILL.md`), [`to: ${role}`, '`## Messages`', '`continued`', 'lets go assignments', 'review-raw.md']);
  }
});

test('the README names the Coordinator decisions section and where to read the messages, and no text names a dispute round', () => {
  holds('the lets-go section of the README', section(README, '`lets-go`: one issue in one run'), ['**Coordinator decisions**', '`lets go assignments']);
  const files = [README, ...skillFolders(repo).flatMap((skill) => skillFiles(repo, `skills/${skill}`))];
  assert.deepEqual(files.filter((path) => /dispute round/i.test(source(path))), []);
});
