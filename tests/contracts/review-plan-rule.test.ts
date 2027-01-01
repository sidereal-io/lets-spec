// lets go records applies lets-review-plan's Check an earlier review in code
// (lets/src/go/plan-review.ts), and the skill's text stays the rule
// (ADR-031). This fails when the text drops a string the code depends on,
// so a reworded rule fails here instead of drifting from the code.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { repo } from '../support/lets.ts';
import { readText } from './texts.ts';

const SKILL = 'skills/lets-review-plan/SKILL.md';

// Each string the code reads or applies: the section's lines and lists,
// the fix item's form with its colon, the unnumbered rebuttal line the
// count skips, the two commands of rules 3 and 4, and the Code review
// section with the form of its fix item.
const RULE = [
  '## Plan review',
  'Reviewed: ',
  '- **Verdict:** ',
  '- **Required changes:**',
  '- **Rebuttals:**',
  'Fixed in <commit>:',
  '- Finding <n>, rebutted: ',
  'git merge-base --is-ancestor <sha> HEAD',
  'git log --oneline <sha>..HEAD -- openspec/changes/<name>/ docs/decisions/',
  "':(exclude)openspec/changes/<name>/tasks.md'",
  '## Code review',
  'CONFIRMED. Fixed in <commit>:',
];

const BUILD_SKILL = 'skills/lets-review-build/SKILL.md';

// The strings the code reads in the section lets-review-build writes: its
// heading, the line with the commit that the review covers, and the form of
// a code review fix item.
const BUILD = [
  '## Code review',
  'Reviewed: <base> <base-sha>..<head-sha>',
  'CONFIRMED. Fixed in <commit>:',
];

// Each of strings that text does not hold, with its whitespace
// collapsed, so a line wrap in the skill fails nothing.
function missing(text: string, strings: string[]): string[] {
  const flat = text.replace(/\s+/g, ' ');
  return strings.filter((want) => !flat.includes(want.replace(/\s+/g, ' ')));
}

test(`${SKILL} holds each string of Check an earlier review that lets go records depends on`, () => {
  const gone = missing(readFileSync(join(repo, SKILL), 'utf8'), RULE);
  assert.deepEqual(gone, [], `${SKILL} no longer holds: ${gone.join(' | ')}. Change lets/src/go/plan-review.ts with the rule, then this list.`);
});

test(`${BUILD_SKILL} holds each string of the Code review section that lets go records depends on`, () => {
  const gone = missing(readFileSync(join(repo, BUILD_SKILL), 'utf8'), BUILD);
  assert.deepEqual(gone, [], `${BUILD_SKILL} no longer holds: ${gone.join(' | ')}. Change lets/src/go/plan-review.ts with the form, then this list.`);
});

test('Check an earlier review of both skills names the archive commit and its exact revert, which lets go records leaves out', () => {
  for (const path of [SKILL, BUILD_SKILL]) {
    const text = readText(repo, path);
    const at = text.headings.findIndex((heading) => heading.text === 'Check an earlier review');
    assert.notEqual(at, -1, `${path} has a section called Check an earlier review`);
    const next = text.headings.find((heading, index) => index > at && heading.level <= text.headings[at].level);
    const section = text.source.split('\n').slice(text.headings[at].line, next ? next.line - 1 : undefined).join('\n');
    assert.deepEqual(missing(section, ['archive commit', 'exact revert']), [], path);
  }
});

test('the check names each missing string, and reads a string wrapped across lines', () => {
  const wrapped = RULE.join('\n').replace('git merge-base --is-ancestor', 'git merge-base\n  --is-ancestor');
  assert.deepEqual(missing(wrapped, RULE), []);
  assert.deepEqual(missing(RULE.filter((want) => want !== '- **Rebuttals:**' && want !== 'Reviewed: ').join('\n'), RULE), ['Reviewed: ', '- **Rebuttals:**']);
});
