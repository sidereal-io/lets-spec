// The README's "Set up delegation" section holds one table with a row for
// each role of the lets config. The roles come from INTENTS, so a role lets
// gains or drops without a README row fails here, not in a reader who
// cannot tell which sessions a role covers.
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { INTENTS } from '../../lets/src/delegate/intents.ts';
import { repo, tempDir } from '../support/lets.ts';
import { type Finding, readText } from './texts.ts';

const README = 'README.md';
const SECTION = 'Set up delegation';
const EVERY_KEY = INTENTS.map((role) => `team.roles.${role}`);

/**
 * Each role's key the README's table under `root` lacks, and each row for
 * any other key. The table is the first one in the
 * "Set up delegation" section, up to the next heading of the same or a
 * higher level, whose header row's first cell is `Key`. A row's key is the
 * code span in its first cell. Each finding names `README.md` and the key,
 * as `team.roles.<role>`. A missing section, or a section with no such table,
 * is one finding that names what is missing.
 */
function guidanceTableFindings(root: string): Finding[] {
  const text = readText(root, README);
  const at = text.headings.findIndex((heading) => heading.text === SECTION);
  if (at === -1) return [{ file: README, name: `the "${SECTION}" section` }];
  const { line, level } = text.headings[at];
  const end = text.headings.slice(at + 1).find((heading) => heading.level <= level)?.line ?? Infinity;
  const lines = text.source.split('\n').slice(line, end - 1);
  const header = lines.findIndex((row) => /^\|\s*Key\s*\|/.test(row));
  if (header === -1) return [{ file: README, name: `the guidance table in "${SECTION}"` }];
  const rows = lines.slice(header + 2);
  const last = rows.findIndex((row) => !row.startsWith('|'));
  const listed = (last === -1 ? rows : rows.slice(0, last)).map((row) => /^\|\s*`([^`]+)`/.exec(row)?.[1] ?? row);
  return [
    ...EVERY_KEY.filter((key) => !listed.includes(key)),
    ...listed.filter((key) => !EVERY_KEY.includes(key)),
  ].map((name) => ({ file: README, name }));
}

// A README under a folder of its own, whose guidance table lists keys.
function smallReadme(t: Parameters<typeof tempDir>[0], keys: string[] | null): string {
  const dir = tempDir(t);
  mkdirSync(dir, { recursive: true });
  const table = keys === null ? [] : ['| Key | Session it steers |', '|---|---|', ...keys.map((key) => `| \`${key}\` | a session |`)];
  writeFileSync(join(dir, README), ['# Tool', '', `### ${SECTION}`, '', ...table, '', '### Later', '', '| Key | Other |', '|---|---|', '| `team.roles.other` | x |', ''].join('\n'));
  return dir;
}

/** The README's row for `role`, with its spaces folded. */
function row(role: string): string {
  const found = readText(repo, README).source.split('\n').filter((line) => line.startsWith(`| \`team.roles.${role}\` |`));
  assert.equal(found.length, 1, `the README has one team.roles.${role} row`);
  return found[0].replace(/\s+/g, ' ');
}

test('the README\'s guidance table has a row for each role, and no other', () => {
  assert.deepEqual(guidanceTableFindings(repo), []);
});

test('each row names the skill that starts the role\'s sessions', () => {
  const skills: Record<string, string> = { shape: 'lets-go', plan: 'lets-go', 'review-plan': 'lets-review-plan', build: 'lets-go', test: 'lets-go', 'review-build': 'lets-review-build', story: 'lets-go' };
  assert.deepEqual(Object.keys(skills), [...INTENTS]);
  for (const role of INTENTS) assert.ok(row(role).includes(`\`${skills[role]}\``), `${skills[role]} in ${row(role)}`);
});

test('the rows of plan and build name both sessions each covers, and the reviewers have rows of their own', () => {
  assert.match(row('plan'), /plan step's session.*review plan step's own session/);
  assert.match(row('build'), /build step's session.*review build step's own session/);
  assert.match(row('review-plan'), /read-only plan reviewer/);
  assert.match(row('review-build'), /read-only code reviewer/);
});

test('the test writer\'s row names its session, lets-go, and that lets already lists another family\'s models first', () => {
  assert.match(row('test'), /test writer's session/);
  assert.match(row('test'), /`lets-go`/);
  assert.match(row('test'), /already lists another family's models first/);
  assert.doesNotMatch(row('test'), /family other than the builder's/);
});

test('after the guidance table, the README says --for test and --for build list another family first, and the text of the operator still ranks first', () => {
  const source = readText(repo, README).source;
  const table = source.indexOf('| `team.roles.story` |');
  assert.notEqual(table, -1, 'the README has a team.roles.story row');
  const after = source.slice(table, source.indexOf('\n#', table)).replace(/\s+/g, ' ');
  assert.match(after, /`--for test` and `--for build` list the models of another family first/);
  assert.match(after, /No model is left out/);
  assert.match(after, /(guidance|selection) still ranks first/i);
});

test('the guidance table check passes a small README with every key', (t) => {
  assert.deepEqual(guidanceTableFindings(smallReadme(t, EVERY_KEY)), []);
});

test('a table without a row for a role names that role\'s key', (t) => {
  assert.deepEqual(guidanceTableFindings(smallReadme(t, EVERY_KEY.filter((key) => key !== 'team.roles.story'))), [{ file: README, name: 'team.roles.story' }]);
});

test('a row for any other key names that key', (t) => {
  assert.deepEqual(guidanceTableFindings(smallReadme(t, [...EVERY_KEY, 'team.roles.security'])), [{ file: README, name: 'team.roles.security' }]);
});

test('a section with no guidance table is a finding', (t) => {
  assert.deepEqual(guidanceTableFindings(smallReadme(t, null)), [{ file: README, name: `the guidance table in "${SECTION}"` }]);
});

test('a README with no "Set up delegation" section is a finding', (t) => {
  const dir = tempDir(t);
  writeFileSync(join(dir, README), '# Tool\n');
  assert.deepEqual(guidanceTableFindings(dir), [{ file: README, name: `the "${SECTION}" section` }]);
});
