// Text checks for lets-go requirements whose scenarios quote file text and
// that no other test reads: the overview of parts, the reference files, the
// bold pull request sections, the plain step names, the text blocks, and the
// fixed commands of the epic run, the shape step and review build.
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { repo } from '../support/lets.ts';
import { readText, skillFiles } from './texts.ts';

const GO = 'skills/lets-go/SKILL.md';
const REFERENCES = 'skills/lets-go/references';
const fold = (text: string) => text.replace(/\s+/g, ' ');

/** The lines under heading `title` in `path`, up to the next heading of the same or higher level. */
function sectionBody(path: string, title: string): string {
  const text = readText(repo, path);
  const at = text.headings.findIndex((heading) => heading.text === title);
  assert.notEqual(at, -1, `${path} has a section called ${title}`);
  const next = text.headings.find((heading, index) => index > at && heading.level <= text.headings[at].level);
  return text.source.split('\n').slice(text.headings[at].line, next ? next.line - 1 : undefined).join('\n');
}

/** Each line inside a fenced code block whose info string is `text`, in `source`. */
function textBlockLines(source: string): string[] {
  const lines: string[] = [];
  let fence: { marker: string; text: boolean } | null = null;
  for (const raw of source.split('\n')) {
    const trimmed = raw.trim();
    if (fence === null) {
      const open = /^(`{3,}|~{3,})(.*)$/.exec(trimmed);
      if (open) fence = { marker: open[1], text: open[2].trim() === 'text' };
    } else if (trimmed.startsWith(fence.marker[0].repeat(fence.marker.length)) && trimmed.replace(/[`~]/g, '') === '') {
      fence = null;
    } else if (fence.text) {
      lines.push(trimmed);
    }
  }
  return lines;
}

const PARTS: [string, string][] = [
  ['Read the settings', '#read-the-settings'],
  ['Read the request', '#read-the-request'],
  ['Start from an idea', '#start-from-an-idea'],
  ['Check the issue', '#check-the-issue'],
  ['Run the shape step', '#run-the-shape-step'],
  ['Run the epic', 'references/epic-run.md#run-the-epic'],
  ['Route', '#route'],
  ['Enter the branch', '#enter-the-branch'],
  ['Set the question mode', '#set-the-question-mode'],
  ['Give out the work', '#give-out-the-work'],
  ['End of the run', '#end-of-the-run'],
];

test('lets-go opens with an overview of its eleven parts, in run order, each a heading', () => {
  const text = readText(repo, GO);
  const placeholders = text.headings.find((heading) => heading.level === 2 && heading.text === 'Placeholders');
  assert.ok(placeholders !== undefined, `${GO} has ## Placeholders`);
  const before = text.source.split('\n').slice(0, placeholders.line - 1);
  const cells = before.map((line) => /^\| \[([^\]]+)\]\(([^)]+)\) \|/.exec(line)).filter((match) => match !== null).map((match) => [match[1], match[2]]);
  assert.deepEqual(cells, PARTS);
  const level2 = text.headings.filter((heading) => heading.level === 2).map((heading) => heading.text);
  const parts = PARTS.map(([part]) => part).filter((part) => part !== 'Run the epic');
  assert.deepEqual(level2.filter((heading) => parts.includes(heading)), parts);
  assert.ok(!level2.includes('Start') && !level2.includes('Run the epic'), level2.join(', '));
  assert.ok(readText(repo, `${REFERENCES}/epic-run.md`).headings.some((heading) => heading.level === 2 && heading.text === 'Run the epic'));
});

test('lets-go keeps its seven reference files, each opening with a title and when to read it', () => {
  const files = readdirSync(join(repo, REFERENCES)).sort();
  assert.deepEqual(files, ['epic-run.md', 'glossary-handoff.md', 'records.md', 'shape.md', 'story-run.md', 'subagent.md', 'terms.md']);
  const skill = new Set(readText(repo, GO).headings.map((heading) => heading.text));
  for (const file of files) {
    const text = readText(repo, `${REFERENCES}/${file}`);
    const [title, , first] = text.source.split('\n');
    assert.match(title, /^# \S/, `${file} opens with a # title`);
    assert.match(first, /^Read this file /, `${file} says when a run reads it`);
    for (const heading of text.headings.filter((h) => h.level >= 2)) {
      if (heading.text === 'Start from an idea' || heading.text === 'Run the shape step') continue;
      assert.ok(!skill.has(heading.text), `${GO} still holds ${file}'s heading ${heading.text}`);
    }
  }
});

test('lets-go names a pull request section in bold, not in code font', () => {
  assert.ok(sectionBody(`${REFERENCES}/records.md`, 'Records that disagree').includes('**Code review**'));
  for (const path of skillFiles(repo, 'skills/lets-go')) {
    const spans = readText(repo, path).spans.map((span) => span.text);
    for (const section of ['Code review', 'Plan review']) assert.ok(!spans.includes(section), `${path} names ${section} in code font`);
  }
});

test('lets-go names a step in plain words in prose, and keeps the --for names in the <step> row', () => {
  for (const path of skillFiles(repo, 'skills/lets-go')) {
    const text = fold(readText(repo, path).source);
    for (const gone of ['Run the `shape` step', 'When `review-build` reports', 'after `shape`, go on']) assert.ok(!text.includes(gone), `${path} says ${gone}`);
  }
  const row = sectionBody(GO, 'Placeholders').split('\n').find((line) => line.startsWith('| `<step>` |')) ?? '';
  for (const step of ['shape', 'plan', 'review-plan', 'build-contracts', 'test', 'build', 'review-build']) assert.ok(row.includes(`\`${step}\``), `the <step> row names ${step}`);
});

test('lets-go gives each whole printed line in a text block', () => {
  assert.ok(textBlockLines(sectionBody(GO, 'Read the request')).includes('Picked #<i>: <title>, the next ready issue.'));
  const lines = textBlockLines(sectionBody(GO, 'The step lines'));
  for (const line of ['Failed review build: <reason>', 'Failed shape: <reason>']) assert.ok(lines.includes(line), `${line} in a text block`);
  assert.ok(textBlockLines(sectionBody(GO, 'Run a step')).includes('Assigning <assignment> to <session>: role <for>; models <models>.'));
});

test('a resumed story reads its pull request and moves a merged base to the default branch', () => {
  const text = fold(readText(repo, `${REFERENCES}/epic-run.md`).source);
  for (const command of ['gh pr list --head <name> --state all', 'gh pr edit <story-pr> --base <default>']) assert.ok(text.includes(command), command);
});

test('with no child session, the epic run prints its line and gives out the story\'s work itself', () => {
  const body = sectionBody(`${REFERENCES}/epic-run.md`, 'Wait for the wave');
  assert.ok(textBlockLines(body).includes('No child session could start for #<i>, so this session walks its steps.'));
  assert.ok(body.includes('../SKILL.md#give-out-the-work'));
});

test('the discovery map is checked with git status and committed on the story\'s branch', () => {
  const text = fold(readText(repo, `${REFERENCES}/shape.md`).source);
  for (const fixed of ['git status --porcelain -uall -- openspec/discovery.md openspec/discovery', 'docs: the discovery map from #<parent>']) assert.ok(text.includes(fixed), fixed);
});

test('review build says only the flow\'s schema decides the code review', () => {
  const start = fold(sectionBody('skills/lets-review-build/SKILL.md', 'Start'));
  assert.ok(start.includes("Only the flow's schema decides the code review."), start);
  assert.ok(start.includes("Neither the change's schema nor the route line in a `lets-go` step prompt does"), start);
});
