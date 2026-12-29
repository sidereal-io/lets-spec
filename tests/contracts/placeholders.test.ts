// lets-go's ## Placeholders table has one row for each placeholder that two
// or more sections use, and rows for one-section placeholders only for the
// six that the spec keeps (specs/lets-go, "Each placeholder in lets-go
// names one thing"). A row left behind for a removed section, or a new
// shared placeholder with no row, fails here.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { repo } from '../support/lets.ts';
import { readText, skillFiles, type Text } from './texts.ts';

const GO = 'skills/lets-go/SKILL.md';
const PLACEHOLDERS = 'Placeholders';
const KEPT = ['<request>', '<kebab-name>', '<one-line outcome>', '<skill>', '<plain-language-path>', '<the sentence above>'];
const PLACEHOLDER = /<[A-Za-z][^<>\n`]*>/g;

type Section = { file: string; title: string; body: string };

// Each section of text: the lines under one heading of any level, up to the
// next heading. A line inside a code fence is never a heading, and readText
// lists only the headings outside code.
function sections(text: Text): Section[] {
  const lines = text.source.split('\n');
  return text.headings.map((heading, index) => {
    const end = text.headings[index + 1]?.line ?? lines.length + 1;
    return { file: text.path, title: heading.text, body: lines.slice(heading.line, end - 1).join('\n') };
  });
}

// The first cell of each row of the table under ## Placeholders.
function rows(placeholders: Section): string[] {
  return placeholders.body.split('\n')
    .map((line) => /^\| `(<[^`]+>)` \|/.exec(line)?.[1])
    .filter((cell): cell is string => cell !== undefined);
}

function uses(): { placeholders: Section; count: Map<string, Set<string>> } {
  const all = skillFiles(repo, 'skills/lets-go').flatMap((path) => sections(readText(repo, path)));
  const placeholders = all.find((section) => section.file === GO && section.title === PLACEHOLDERS);
  assert.ok(placeholders !== undefined, `${GO} has a section called ${PLACEHOLDERS}`);
  const count = new Map<string, Set<string>>();
  for (const section of all) {
    if (section === placeholders) continue;
    for (const [name] of section.body.matchAll(PLACEHOLDER)) {
      const where = count.get(name) ?? new Set<string>();
      where.add(`${section.file}#${section.title}`);
      count.set(name, where);
    }
  }
  return { placeholders, count };
}

test('each placeholder that two or more sections use has exactly one row under ## Placeholders', () => {
  const { placeholders, count } = uses();
  const table = rows(placeholders);
  const shared = [...count].filter(([, where]) => where.size >= 2).map(([name]) => name).sort();
  const missing = shared.filter((name) => !table.includes(name));
  assert.deepEqual(missing, [], `shared placeholders with no row: ${missing.map((name) => `${name} in ${[...count.get(name)!].join(', ')}`).join('; ')}`);
  const repeated = table.filter((name, index) => table.indexOf(name) !== index);
  assert.deepEqual(repeated, [], 'placeholders with more than one row');
});

// Some of the six no longer appear in the skill, so the check is that no
// other one-section row exists, not that all six do.
test('the only rows whose placeholder one section uses are among the six the spec keeps', () => {
  const { placeholders, count } = uses();
  const single = rows(placeholders).filter((name) => (count.get(name)?.size ?? 0) < 2 && !KEPT.includes(name));
  assert.deepEqual(single, [], `rows used by fewer than two sections: ${single.map((name) => `${name} in ${[...(count.get(name) ?? [])].join(', ') || 'none'}`).join('; ')}`);
});

test('no row under ## Placeholders links a heading that is gone', () => {
  const { placeholders } = uses();
  for (const gone of ['#walk-the-step-table', '#the-step-table', '#the-changes-name', '#claim', '#the-storys-worktree']) {
    assert.ok(!placeholders.body.includes(gone), `## Placeholders still links ${gone}`);
  }
  const claimRow = placeholders.body.split('\n').find((line) => line.startsWith('| `<claim>` |')) ?? '';
  assert.ok(claimRow.includes('lets go enter'), `<claim> row names lets go enter: ${claimRow}`);
});
