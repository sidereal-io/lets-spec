// The work item reference is the line a pull request's description holds to
// name its work item, as the backlog provider writes it. These checks keep
// the texts that write or keep that line from naming GitHub's own line, and
// keep them reading it from lets backlog item. Each check looks inside the
// one block that holds the instruction: the source lines between blank
// lines, so a word elsewhere in the file cannot make it pass. A line that
// starts a list item starts a block too, since a list's items need no
// blank line between them.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { test } from 'node:test';
import { repo } from '../support/lets.ts';
import { readText } from './texts.ts';

/**
 * A paragraph or list item: a run of lines between blank lines, cut again
 * where a list item starts. `line` is the number of its first line, from
 * 1. `text` is its lines with each run of white space one space, so a
 * phrase broken across lines still matches.
 */
interface Block {
  line: number;
  text: string;
}

const LIST_ITEM = /^\s*(?:[0-9]+\.|[-*])\s/;

/** The blocks of `source`. */
function blocks(source: string): Block[] {
  const found: Block[] = [];
  let lines: string[] = [];
  let start = 0;
  const end = () => {
    if (lines.length > 0) found.push({ line: start, text: lines.join(' ').replace(/\s+/g, ' ').trim() });
    lines = [];
  };
  source.split('\n').forEach((line, index) => {
    if (line.trim() === '' || LIST_ITEM.test(line)) end();
    if (line.trim() === '') return;
    if (lines.length === 0) start = index + 1;
    lines.push(line);
  });
  end();
  return found;
}

/** The one block of `path` that holds every one of `needles`; fails unless exactly one does. */
function blockWith(path: string, ...needles: string[]): Block {
  const matching = blocks(readText(repo, path).source).filter((b) => needles.every((n) => b.text.includes(n)));
  assert.equal(matching.length, 1, `${path}: expected one block holding ${needles.map((n) => JSON.stringify(n)).join(', ')}, found ${matching.length}`);
  return matching[0];
}

test('The file declares the reference', () => {
  const lines = readText(repo, 'lets/types/backlog-provider.d.ts').source.split('\n');
  const start = lines.indexOf('export type Item = {');
  assert.ok(start >= 0, 'the Item type is declared');
  const end = lines.indexOf('};', start);
  const at = lines.slice(start, end).findIndex((line) => line.trim() === 'reference: string;');
  assert.ok(at > 0, 'the Item type holds reference: string;');
  // The comment lines right above the field.
  const comment: string[] = [];
  for (let i = start + at - 1; i > start && lines[i].trim().startsWith('//'); i--) comment.unshift(lines[i]);
  assert.match(comment.join('\n'), /\bunchanged\b/);
});

test('The README\'s example gives a reference', () => {
  const readme = readText(repo, 'README.md');
  const section = readme.headings.find((h) => h.text === 'Write a backlog provider plugin');
  assert.ok(section, 'the README has a Write a backlog provider plugin section');
  const next = readme.headings.find((h) => h.line > section.line && h.level <= section.level);
  const inSection = readme.code.filter((piece) => piece.line > section.line && (next === undefined || piece.line < next.line));
  const defines = inSection.filter((piece) => /^\s*(async\s+)?readItem\s*[:(]/.test(piece.text));
  assert.equal(defines.length, 1, 'the example defines readItem on one line');
  assert.match(defines[0].text, /\breference\b/);
});

const LETS_PLAN = 'skills/lets-plan/SKILL.md';

test('lets-plan reads the reference before propose', () => {
  const read = blockWith(LETS_PLAN, '`lets backlog item');
  assert.match(read.text, /`reference` field/);
  const plan = readText(repo, LETS_PLAN).headings.find((h) => h.level === 2 && h.text === 'Plan');
  assert.ok(plan, 'lets-plan has a ## Plan heading');
  assert.ok(read.line < plan.line, `the read, line ${read.line}, comes before ## Plan, line ${plan.line}`);
});

test('lets-plan takes the key from the Key line', () => {
  const where = blockWith(LETS_PLAN, '`<i>`', 'lets backlog find');
  const at = (needle: string) => {
    const index = where.text.indexOf(needle);
    assert.ok(index >= 0, `${needle} in ${where.text}`);
    return index;
  };
  assert.ok(at('`Key:`') < at('caller'), 'Key: comes before the caller');
  assert.ok(at('caller') < at('lets backlog find'), 'the caller comes before lets backlog find');
});

test('lets-plan stops on an error', () => {
  const read = blockWith(LETS_PLAN, '`lets backlog item').text;
  for (const needle of ['`error` field', '`message` field', 'stop', 'nothing is written']) {
    assert.ok(read.includes(needle), `${needle} in ${read}`);
  }
});

const SCHEMAS = ['schemas/lets-standard/schema.yaml', 'schemas/lets-minimal/schema.yaml'];

test('The schemas copy the reference unchanged', () => {
  for (const schema of SCHEMAS) {
    const opens = blockWith(schema, 'draft pull request').text;
    for (const needle of ['`reference` field', 'unchanged', 'lets backlog item']) {
      assert.ok(opens.includes(needle), `${schema}: ${needle} in ${opens}`);
    }
    assert.ok(!readText(repo, schema).source.includes('Closes #'), `${schema} holds Closes #`);
  }
});

test('The review skills keep the reference', () => {
  for (const skill of ['skills/lets-review-build/SKILL.md', 'skills/lets-review-plan/SKILL.md']) {
    assert.match(blockWith(skill, 'Keep the rest of the body').text, /work item reference/, skill);
  }
});

test('The overlay names where the reference comes from', () => {
  assert.match(blockWith('overlays/AGENTS.md', 'work item reference').text, /`lets backlog item`/);
});

test('Only lets-shape names Closes', () => {
  const under = (folder: string): string[] => readdirSync(join(repo, folder), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(repo, join(entry.parentPath, entry.name)).split(sep).join('/'));
  const holding = [...under('skills'), ...under('schemas'), 'overlays/AGENTS.md']
    .filter((path) => readFileSync(join(repo, path), 'utf8').includes('Closes #'))
    .sort();
  assert.deepEqual(holding, ['skills/lets-shape/SKILL.md']);
});

/** The one row of `references/records.md` for a brainstorm with no pull request. */
function brainstormRow(): string {
  const rows = readText(repo, 'skills/lets-go/references/records.md').source.split('\n')
    .filter((line) => line.startsWith('| `brainstorm-without-pull-request` |'));
  assert.equal(rows.length, 1, 'one table row for brainstorm-without-pull-request');
  return rows[0];
}

test('The fix for a brainstorm with no pull request', () => {
  const row = brainstormRow();
  for (const needle of ['`lets backlog item', '`reference` field', '`Stacked on #<blocker-pr>; merge that first.`', 'blocker\'s pull request']) {
    assert.ok(row.includes(needle), `${needle} in ${row}`);
  }
  assert.ok(!row.includes('Closes #'), row);
});

test('The fix for a brainstorm with no pull request says where a stacked story\'s base comes from', () => {
  const row = brainstormRow();
  for (const needle of ['Stacks on', '## Stack', 'default branch', 'by hand']) {
    assert.ok(row.includes(needle), `${needle} in ${row}`);
  }
});
