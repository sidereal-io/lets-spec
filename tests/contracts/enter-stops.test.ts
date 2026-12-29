// The stop reasons of `lets go enter` live in its code and its help. The list
// in *Enter the branch* repeats their names so an agent can act on each one;
// this test fails when the two drift, so a new or renamed stop reaches the
// skill instead of leaving an agent with no action for it.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { repo, runLets } from '../support/lets.ts';
import { readText } from './texts.ts';

const GO = 'skills/lets-go/SKILL.md';
const LEAD_IN = 'Act on what `lets go enter` prints:';

/** The stop reasons that `lets go enter --help` lists under `The stop reasons:`. */
async function helpStops(): Promise<string[]> {
  const help = await runLets(['go', 'enter', '--help'], { cwd: repo });
  assert.equal(help.code, 0, help.output);
  const lines = help.stdout.split('\n');
  const at = lines.indexOf('The stop reasons:');
  assert.notEqual(at, -1, 'lets go enter --help has a "The stop reasons:" block');
  const reasons: string[] = [];
  for (const line of lines.slice(at + 1)) {
    if (line.trim() === '') break;
    const match = /^ {2}([a-z][a-z-]*) {2,}/.exec(line);
    if (match) reasons.push(match[1]);
  }
  assert.ok(reasons.length > 0, 'the help lists at least one stop reason');
  return reasons;
}

/** The code spans in the bold label of each top-level item of the list after `LEAD_IN` in *Enter the branch*. */
function skillStops(): string[] {
  const text = readText(repo, GO);
  const at = text.headings.findIndex((heading) => heading.text === 'Enter the branch');
  assert.notEqual(at, -1, `${GO} has a section called Enter the branch`);
  const next = text.headings.find((heading, index) => index > at && heading.level <= text.headings[at].level);
  const body = text.source.split('\n').slice(text.headings[at].line, next ? next.line - 1 : undefined);

  const start = body.findIndex((line) => line.trim().endsWith(LEAD_IN));
  assert.notEqual(start, -1, `Enter the branch has a line that ends with ${LEAD_IN}`);
  const indent = /^\s*/.exec(body[start])![0].length;
  const items: string[] = [];
  for (const line of body.slice(start + 1)) {
    if (line.trim() === '') continue;
    const lineIndent = /^\s*/.exec(line)![0].length;
    if (lineIndent < indent) break;
    if (lineIndent === indent && !line.trimStart().startsWith('- ')) break;
    if (lineIndent === indent) items.push(line.trimStart());
  }
  assert.ok(items.length > 0, `a list follows ${LEAD_IN}`);
  const reasons: string[] = [];
  for (const item of items) {
    const label = /^- \*\*(.+?):\*\*/.exec(item);
    assert.ok(label, `each item of the list starts with a bold label: ${item}`);
    for (const span of label[1].matchAll(/`([^`]+)`/g)) reasons.push(span[1]);
  }
  return reasons;
}

test('the list of lets go enter results in Enter the branch names each stop reason the help lists, and no other', async () => {
  const help = await helpStops();
  const skill = skillStops();
  for (const reason of help) {
    assert.ok(skill.includes(reason), `Enter the branch names the stop \`${reason}\` in its list of lets go enter results`);
  }
  for (const reason of skill) {
    assert.ok(help.includes(reason), `Enter the branch names \`${reason}\`, which lets go enter --help does not list`);
  }
});
