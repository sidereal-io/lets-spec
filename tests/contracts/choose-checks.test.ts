// The texts that tell a run how to choose the reviews of a change, and a
// reader who chooses them. Each check reads a name, a command, a section or a
// line that a spec quotes; how the texts read is for review.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parse } from 'yaml';
import { repo } from '../support/lets.ts';
import { readText, readTexts, skillFiles } from './texts.ts';

const GO = 'skills/lets-go/SKILL.md';
const STORY_RUN = 'skills/lets-go/references/story-run.md';
const REVIEW_PLAN = 'skills/lets-review-plan/SKILL.md';
const README = 'README.md';
const CHOOSE = 'Choose the checks';
const FLAG = 'Raise a flag';

const fold = (text: string) => text.replace(/\s+/g, ' ');

/** The lines under heading `title` in `path`, up to the next heading of the same or higher level, and the line numbers it comes after and ends at. */
function section(path: string, title: string): { body: string; from: number; to: number } {
  const text = readText(repo, path);
  const at = text.headings.findIndex((heading) => heading.text === title);
  assert.notEqual(at, -1, `${path} has a section called ${title}`);
  const next = text.headings.find((heading, index) => index > at && heading.level <= text.headings[at].level);
  const lines = text.source.split('\n');
  const to = next ? next.line - 1 : lines.length;
  return { body: lines.slice(text.headings[at].line, to).join('\n'), from: text.headings[at].line, to };
}

// Each check pattern, and the check it asks for.
const PATTERNS: [string, string][] = [
  ['requirement', 'Plan review'],
  ['task-list', 'No plan review'],
  ['code', 'Code review'],
  ['dependencies', 'No review'],
  ['reviewed', 'No second review'],
];

/** The cells of each Markdown table row in `body` that starts with a code span, without the span's backticks. */
const namedRows = (body: string) => body.split('\n').filter((line) => /^\s*\|\s*`[^`]+`\s*\|/.test(line))
  .map((line) => line.trim().split('|').slice(1, -1).map((cell) => cell.trim()))
  .map(([name, ...rest]) => [name.slice(1, -1), ...rest]);

test('Choose the checks holds the five check patterns, each with when it fits and the check it asks for', () => {
  const rows = namedRows(section(GO, CHOOSE).body);
  assert.deepEqual(rows.map(([name, , check]) => [name, check]), PATTERNS);
  for (const [name, when] of rows) assert.notEqual(when, '', `${name} says when it fits`);
});

test('no other text holds a check pattern', () => {
  const { from, to } = section(GO, CHOOSE);
  const names = new Set(PATTERNS.map(([name]) => name));
  const found = readTexts(repo).filter((text) => text.path.startsWith('skills/') || text.path.startsWith('schemas/')).flatMap((text) =>
    text.spans.filter((span) => names.has(span.text) && !(text.path === GO && span.line > from && span.line <= to)).map((span) => `${text.path}:${span.line}: ${span.text}`));
  assert.deepEqual(found, []);
  // The README uses `code` for another thing.
  const readme = readText(repo, README).spans.map((span) => span.text);
  assert.ok(!readme.includes('task-list') && !readme.includes('reviewed'), 'README.md repeats a check pattern');
});

test('Choose the checks records a choice with lets go choose-check, with the reason in single quotes', () => {
  const { body } = section(GO, CHOOSE);
  const command = /lets go choose-check\b[^`]*?--reason '[^']+'/.exec(body)?.[0];
  assert.ok(command?.includes('--check') && command.includes('--choice'), `an example of the whole command in ${body}`);
  assert.ok(body.includes("'\\''"), "the section says how to write a ' in the reason");
  assert.ok(body.includes('@'), 'the section says how to write a name that starts with @');
});

test('lets-go passes an omitted code review to lets go step-prompt, and the facts of a missed work in a message to the build', () => {
  const text = skillFiles(repo, 'skills/lets-go').map((path) => readText(repo, path).source).join('\n');
  assert.ok(text.includes('--omit-code-review'), 'lets-go names --omit-code-review');
  assert.ok(fold(text).includes('lets go message write --to build'), 'lets-go writes the message about the missed work');
  for (const gone of ['--missed-by', '--missed-work', '--missed-evidence', '## Missed work', '#repeat-the-build']) assert.ok(!text.includes(gone), `lets-go still holds ${gone}`);
});

test('Raise a flag holds the four signs, its four sources and both question modes, says the signs are no limit, and links what a story run\'s child does', () => {
  const body = fold(section(GO, FLAG).body);
  // The words that set each sign apart.
  for (const sign of ['after the coordinator decided', 'comes back after a fix', 'does not get smaller', 'change the scope']) assert.ok(body.includes(sign), `the sign "${sign}" in ${body}`);
  for (const source of ['git log -p <base>..HEAD -- openspec/changes/<name>/', '**Plan review**', '`Flag: `',
    '.workspace/lets-go/<name>-review-plan-answers.yaml', '.workspace/lets-go/<name>-build-answers.yaml', '`lets go assignments`']) assert.ok(body.includes(source), `${source} in ${body}`);
  for (const mode of ['`auto`', '`ask`']) assert.ok(body.includes(mode), `${mode} in ${body}`);
  assert.ok(body.includes('`raised`'), `the result of a message that a flag is about, in ${body}`);
  assert.match(body, /\blimit\b/);
  assert.match(body, /\]\(references\/story-run\.md#[^)]+\)/);
});

test('the first action of Give the answers to the step sets aside a pair whose question starts Flag:', () => {
  const { body } = section(STORY_RUN, 'Give the answers to the step');
  const first = /^1\. [\s\S]*?(?=^2\. )/m.exec(body)?.[0] ?? '';
  assert.ok(fold(first).includes('`Flag: `'), `the first action names \`Flag: \`: ${first}`);
});

test('the README says that lets-go chooses the reviews and where each choice is, and links the patterns', () => {
  const texts = ['`lets-go`: one issue in one run', 'The flows'].map((title) => fold(section(README, title).body)).join(' ');
  assert.ok(texts.includes('Check choices'), 'the two sections name Check choices');
  assert.match(texts, /`lets-go` chooses\b/);
  const readme = fold(readText(repo, README).source);
  assert.ok(readme.includes('(skills/lets-go/SKILL.md#choose-the-checks)'), 'README.md links Choose the checks');
  assert.doesNotMatch(readme, /review plan runs on `lets-standard` only/i);
});

test('the apply instruction of lets-standard says that lets-go chooses the plan review, not that the plan was reviewed', () => {
  const schema = parse(readText(repo, 'schemas/lets-standard/schema.yaml').source) as { apply: { instruction: string } };
  const instruction = fold(schema.apply.instruction);
  assert.match(instruction, /`lets-go` chooses\b/);
  assert.ok(instruction.includes('`lets-review-plan`'), instruction);
  assert.doesNotMatch(instruction, /has the plan reviewed|plan (?:was|has been|is) reviewed/);
});

test('lets-review-plan reviews a lets-minimal change too', () => {
  const text = fold(readText(repo, REVIEW_PLAN).source);
  assert.doesNotMatch(text, /OpenSpec change on `lets-standard`(?! (?:or|and) )/);
  assert.ok(text.includes('`lets-minimal`'), `${REVIEW_PLAN} names lets-minimal`);
});
