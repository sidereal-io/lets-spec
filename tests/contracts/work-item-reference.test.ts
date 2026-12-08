// The work item reference is the line a pull request's description holds to
// name its work item, as the backlog provider writes it. These checks keep
// the texts that write or keep that line from naming GitHub's own line, and
// keep them reading it from lets backlog item. Each check looks inside the
// one block that holds the instruction: the source lines between blank
// lines, so a word elsewhere in the file cannot make it pass.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { repo } from '../support/lets.ts';
import { readText } from './texts.ts';

/** A run of lines between blank lines, with the number of its first line, from 1. */
interface Block {
  line: number;
  text: string;
}

/** The blocks of `source`: each run of lines that are not blank. */
function blocks(source: string): Block[] {
  const found: Block[] = [];
  let lines: string[] = [];
  let start = 0;
  source.split('\n').forEach((line, index) => {
    if (line.trim() === '') {
      if (lines.length > 0) found.push({ line: start, text: lines.join('\n') });
      lines = [];
      return;
    }
    if (lines.length === 0) start = index + 1;
    lines.push(line);
  });
  if (lines.length > 0) found.push({ line: start, text: lines.join('\n') });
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
